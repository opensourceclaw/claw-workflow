/**
 * 结构性规则（E 系列）
 *
 * F1 实现的结构规则：
 *   E1   结构完整性（唯一 id / 引用存在 / 可达 / 循环上界已定义）
 *   E6a  无能力不得声明 external_side_effect
 *   E6c  声明 pure_computation 不得有任何写能力
 *   E21  selector.attributes 必须能过 schemaRef（F1 用桩 schema 校验）
 *   E22  selector.namespace 不得为保留值 'core'
 *   E29  图完整性细化（2027-01-02 实现，task-friday-e29-p1-p2）：
 *        P-1  死路/无效路径（v ∈ Reach(entry) ∧ v ∉ CoReach(Exit)）
 *        P-2a 声明出口却有出边（出口必须是终端节点/sink）
 *        P-2b 存在未声明的可达 sink（ERROR，Vision Q1 裁定：exit 必须穷尽）
 *        ⚠️ P-1 是 E1 EXIT_UNREACHABLE 的**反向对偶**（E1 正向查出口可达，
 *        P-1 反向查节点能否到出口）——语义上本该在 E1，按 Vision 2027-01-02
 *        时机关切暂挂 E29（beta.1 冻结前不扩大合并冲突面）。
 *   E35  external_side_effect 必须有 reconciliationConfig
 *
 * 排除（不做）：E16-E18（classification）、E30-E36（运行时规则）。
 * 这些进 F3 或后续。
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

// ─────────────────────────────────────────────────────────────
// E29：图完整性细化（2027-01-02，task-friday-e29-p1-p2）
//
// 定义来源：Karen docs/analysis/e29-invalid-path-illegal-exit-definition-20270102.md
// （Jarvis 验收 ACCEPTED）；语义裁定：Vision receipt-vision-e29-semantics Q1/Q2/Q3。
//
//   P-1  死路/无效路径：v ∈ Reach(entry) ∧ v ∉ CoReach(Exit)
//   P-2a 声明出口却有出边：x ∈ Exit ∧ outdegree(x) > 0 ∧ x ∈ Reach(entry)
//   P-2b 未声明 sink：v 是 sink ∧ v ∈ Reach(entry) ∧ v ∉ Exit（ERROR）
// ─────────────────────────────────────────────────────────────

/** 反向可达集 CoReach(Exit)：能到达任一声明出口的节点（含出口自身，距离 0）。 */
function coReachableActivities(spec: WorkflowSpec): Set<string> {
  // 反向图：target → sources
  const reverseAdj = new Map<string, string[]>();
  for (const t of spec.transitions) {
    const list = reverseAdj.get(t.to);
    if (list === undefined) reverseAdj.set(t.to, [t.from]);
    else list.push(t.from);
  }
  // 多源 BFS，种子 = 全部声明出口（自反可达：exit 节点本身在 CoReach 中，
  // 因此 P-1 不会误报 exit 节点——任务书 §1 工作 2 的边界注记）。
  const coReach = new Set<string>(spec.exit);
  const queue = [...spec.exit];
  while (queue.length > 0) {
    const node = queue.shift() as string;
    for (const prev of reverseAdj.get(node) ?? []) {
      if (!coReach.has(prev)) {
        coReach.add(prev);
        queue.push(prev);
      }
    }
  }
  return coReach;
}

/** 每个节点的出度（transitions 中 from === v 的条数）。 */
function outdegrees(spec: WorkflowSpec): Map<string, number> {
  const m = new Map<string, number>();
  for (const t of spec.transitions) {
    m.set(t.from, (m.get(t.from) ?? 0) + 1);
  }
  return m;
}

export function checkE29(spec: WorkflowSpec): ValidationResult {
  const violations: Violation[] = [];
  const reach = reachableActivities(spec);
  const coReach = coReachableActivities(spec);
  const outdeg = outdegrees(spec);

  // P-1：死路/无效路径 —— 可达但到不了任何出口。
  //
  // ⚠️ sink 跳过是**有意的**（不是漏报）：P-2b ⊂ P-1（未声明 sink 必然到不了
  // 出口），两者都报会让同一节点拿到两条违规。选 P-2b 承载 sink 的理由：
  // 它更具体、消息更可操作（「加入 exit 或确认死锁」）；单事实单违规的
  // 反双报先例见 k3.ts 头注释（K-3 不重复报 K-2 已覆盖的问题）。
  // **不要把这里的 continue「修掉」**——那会恢复双报。
  for (const v of reach) {
    if ((outdeg.get(v) ?? 0) === 0) continue; // sink → P-2b 的领地
    if (!coReach.has(v)) {
      violations.push({
        rule: 'E29',
        code: 'TRAP_STATE_UNREACHABLE_EXIT',
        message: `节点 ${v} 从入口可达但到不了任何出口 —— 运行进入后无法完成`,
        activityId: v,
      });
    }
  }

  // P-2a：声明出口必须是终端节点（sink）。只查可达出口——
  // 不可达出口已由 E1 的 EXIT_UNREACHABLE 报过，不重复。
  for (const exitId of spec.exit) {
    if (reach.has(exitId) && (outdeg.get(exitId) ?? 0) > 0) {
      violations.push({
        rule: 'E29',
        code: 'EXIT_NOT_TERMINAL',
        message: `出口 ${exitId} 有出边 —— 出口必须是终端节点（sink）`,
        activityId: exitId,
      });
    }
  }

  // P-2b：可达 sink 未在 exit 声明 → ERROR（Vision Q1 裁定：exit 必须穷尽；
  // 消息格式按裁定原文，code 前缀由 violations 的 code 字段承载）。
  for (const v of reach) {
    if ((outdeg.get(v) ?? 0) === 0 && !spec.exit.includes(v)) {
      violations.push({
        rule: 'E29',
        code: 'UNLISTED_TERMINAL_STATE',
        message:
          `${v} 是一个可达且无出边的节点，但未在 exit 中声明。` +
          `请将其加入 exit 或确认其为死锁。`,
        activityId: v,
      });
    }
  }

  return { ok: violations.length === 0, violations };
}
