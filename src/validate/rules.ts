/**
 * 结构性规则（E 系列）
 *
 * F1 只实现 10 条预算内的结构规则：
 *   E1   结构完整性（唯一 id / 引用存在 / 可达 / 循环上界已定义）
 *   E6a  无能力不得声明 external_side_effect
 *   E6c  声明 pure_computation 不得有任何写能力
 *   E21  selector.attributes 必须能过 schemaRef（F1 用桩 schema 校验）
 *   E22  selector.namespace 不得为保留值 'core'
 *   E35  external_side_effect 必须有 reconciliationConfig
 *
 * 排除（F1 不做）：E16-E18（classification）、E29（图完整性细化）、
 * E30-E36（运行时规则）。这些进 F3 或后续。
 */

import { reachableActivities } from '../compile/paths.ts';
import type { ValidationResult, Violation } from '../types/plan.ts';
import type { WorkflowProfile } from '../types/profile.ts';
import type { WorkflowSpec } from '../types/spec.ts';

export function checkE1(spec: WorkflowSpec): ValidationResult {
  const violations: Violation[] = [];

  // 唯一 id
  const seen = new Set<string>();
  for (const a of spec.activities) {
    if (seen.has(a.id)) {
      violations.push({
        rule: 'E1',
        code: 'DUPLICATE_ACTIVITY_ID',
        message: `活动 id 重复：${a.id}`,
        activityId: a.id,
      });
    }
    seen.add(a.id);
  }

  // 引用存在
  for (const t of spec.transitions) {
    if (!seen.has(t.from)) {
      violations.push({
        rule: 'E1',
        code: 'DANGLING_TRANSITION_SOURCE',
        message: `转换源不存在：${t.from} → ${t.to}`,
      });
    }
    if (!seen.has(t.to)) {
      violations.push({
        rule: 'E1',
        code: 'DANGLING_TRANSITION_TARGET',
        message: `转换目标不存在：${t.from} → ${t.to}`,
      });
    }
  }

  // 入口存在
  if (!seen.has(spec.entry)) {
    violations.push({
      rule: 'E1',
      code: 'ENTRY_NOT_DECLARED',
      message: `入口 ${spec.entry} 不在活动中`,
    });
  }

  // 出口存在且可达
  const reachable = reachableActivities(spec);
  for (const exitId of spec.exit) {
    if (!seen.has(exitId)) {
      violations.push({
        rule: 'E1',
        code: 'EXIT_NOT_DECLARED',
        message: `出口 ${exitId} 不在活动中`,
      });
    } else if (!reachable.has(exitId)) {
      violations.push({
        rule: 'E1',
        code: 'EXIT_UNREACHABLE',
        message: `出口 ${exitId} 从入口不可达`,
        activityId: exitId,
      });
    }
  }

  // 循环上界必须已定义（F0 发现：这是 maxTransitions 的唯一用途）
  if (!(spec.limits.maxTransitions > 0)) {
    violations.push({
      rule: 'E1',
      code: 'LOOP_BOUND_UNDEFINED',
      message: 'limits.maxTransitions 必须为正数（有环图的路径枚举依赖它）',
    });
  }

  return { ok: violations.length === 0, violations };
}

export function checkCapabilities(spec: WorkflowSpec): ValidationResult {
  const violations: Violation[] = [];

  for (const a of spec.activities) {
    const caps = a.capabilities;

    // E6a：无能力不得声明 external_side_effect
    // 注意 Karen CT-5：若 capabilities 缺失，E6a/E6c 会静默失效。
    // 所以 external_side_effect 必须声明 capabilities。
    if (a.effectKind === 'external_side_effect') {
      if (caps === undefined) {
        violations.push({
          rule: 'E6a',
          code: 'CAPABILITIES_REQUIRED',
          message:
            `活动 ${a.id} 声明为 external_side_effect 但未声明 capabilities —— ` +
            `这会让 E6a/E6c 静默失效`,
          activityId: a.id,
        });
      } else {
        const noCapability =
          !caps.canWriteFilesystem &&
          !caps.canAccessNetwork &&
          !caps.canInvokeExternalTools &&
          !caps.canModifyRepo &&
          !caps.canDeploy;
        if (noCapability) {
          violations.push({
            rule: 'E6a',
            code: 'SIDE_EFFECT_WITHOUT_CAPABILITY',
            message:
              `活动 ${a.id} 声明 external_side_effect 但所有能力均为 false`,
            activityId: a.id,
          });
        }
      }
    }

    // E6c：声明 pure_computation 不得有写能力
    if (a.effectKind === 'pure_computation' && caps !== undefined) {
      const hasWrite =
        caps.canWriteFilesystem ||
        caps.canAccessNetwork ||
        caps.canInvokeExternalTools ||
        caps.canModifyRepo ||
        caps.canDeploy;
      if (hasWrite) {
        violations.push({
          rule: 'E6c',
          code: 'PURE_COMPUTATION_WITH_CAPABILITY',
          message:
            `活动 ${a.id} 声明 pure_computation 但具备外部能力 —— ` +
            `声明与能力矛盾`,
          activityId: a.id,
        });
      }
    }

    // E35：外部副作用必须有核对配置
    if (a.effectKind === 'external_side_effect') {
      const rc = a.reconciliationConfig;
      if (rc === undefined || !rc.requiresReconciliation) {
        violations.push({
          rule: 'E35',
          code: 'SIDE_EFFECT_WITHOUT_RECONCILIATION',
          message: `活动 ${a.id} 声明外部副作用但无核对配置`,
          activityId: a.id,
        });
      } else if (
        rc.reconciliationStrategyRef.trim() === '' ||
        rc.escalationPolicyRef.trim() === ''
      ) {
        violations.push({
          rule: 'E35',
          code: 'RECONCILIATION_INCOMPLETE',
          message: `活动 ${a.id} 的核对配置缺少 strategyRef 或 escalationPolicyRef`,
          activityId: a.id,
        });
      }
    }
  }

  return { ok: violations.length === 0, violations };
}

/**
 * E21 / E22 —— selector 校验。
 *
 * F1 用桩 schema 注册表：只认 'x-fixture-schema' 一个已知 schema，
 * 其要求 attributes 含 'tier' 字段。
 * 真实 schema 解析器推 F3（需要宿主的 schema registry）。
 */
const KNOWN_SCHEMAS: Record<string, { required: string[] }> = {
  'fixture/tier-schema@1': { required: ['tier'] },
};

export function checkSelector(profile: WorkflowProfile): ValidationResult {
  const violations: Violation[] = [];

  // E22：namespace 不得为保留值
  if (profile.selector.namespace === 'core') {
    violations.push({
      rule: 'E22',
      code: 'RESERVED_NAMESPACE',
      message: "selector.namespace 不得为保留值 'core'",
    });
  }
  if (profile.selector.namespace.trim() === '') {
    violations.push({
      rule: 'E22',
      code: 'EMPTY_NAMESPACE',
      message: 'selector.namespace 不得为空',
    });
  }

  // E21：attributes 必须能过 schemaRef
  const schema = KNOWN_SCHEMAS[profile.selector.schemaRef];
  if (schema === undefined) {
    violations.push({
      rule: 'E21',
      code: 'SCHEMA_UNRESOLVABLE',
      message:
        `selector.schemaRef '${profile.selector.schemaRef}' 不可解析 —— ` +
        `F1 只注册了：${Object.keys(KNOWN_SCHEMAS).join(', ')}`,
    });
  } else {
    for (const key of schema.required) {
      if (!(key in profile.selector.attributes)) {
        violations.push({
          rule: 'E21',
          code: 'SCHEMA_REQUIRED_ATTRIBUTE_MISSING',
          message: `selector.attributes 缺少 schema 要求的字段：${key}`,
        });
      }
    }
  }

  return { ok: violations.length === 0, violations };
}
