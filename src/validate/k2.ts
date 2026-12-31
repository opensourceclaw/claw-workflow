/**
 * K-2：Fulfillment Coverage（履行覆盖）
 *
 * ⚠️ 这是 ChatGPT 在 v2 评审中纠正的 P0。
 *
 * 我原来的（错误）算法 —— Candidate Coverage：
 *     对每条义务：∃ 一条履行方案的活动都在计划里 ⇒ 通过
 * 问题：只要计划里"包含"验收步骤就通过，即使某条路径"绕过"它。
 *
 * 正确算法 —— Path Coverage：
 *     ∀ p ∈ AllowedCompletionPaths,
 *       ∀ o ∈ ApplicableObligations(p),
 *         ∃ f ∈ ApprovedFulfillments(o) : Satisfied(f, p)
 *
 * 两者在 k2-path-coverage fixture 上会给出不同答案（4 个里 2 个不同）。
 *
 * 边界（ChatGPT 明确）：
 *   静态检查只承诺在所建模条件下成立。runtime 相位的谓词不可静态判定，
 *   必须转为运行时强制，且不得视为"已满足"（fail closed）。
 */

import { enumeratePathsDetailed } from '../compile/paths.ts';
import type { ValidationResult, Violation } from '../types/plan.ts';
import type {
  EnforcementPoint,
  FulfillmentAlternative,
  Obligation,
  WorkflowSpec,
} from '../types/spec.ts';

/** 单条履行方案在某条路径上是否成立。 */
interface Evaluation {
  ok: boolean;
  reason:
    | 'OK'
    | 'NO_APPLICABLE_FULFILLMENT'      // 方案要求的活动不在这条路径上
    | 'ORDER_CONSTRAINT_VIOLATED'      // 顺序不满足
    | 'ENFORCEMENT_POINT_VIOLATED'     // 检查点前未完成
    | 'RUNTIME_GUARD_PENDING';         // 前置条件是 runtime 相位，静态不可判
  detail?: string;
}

function positionOf(path: string[]): Map<string, number> {
  const m = new Map<string, number>();
  path.forEach((id, i) => m.set(id, i));
  return m;
}

function evaluateAlternative(
  alt: FulfillmentAlternative,
  path: string[],
  obligation: Obligation,
): Evaluation {
  const pos = positionOf(path);

  // 1. 方案要求的活动必须都在这条路径上（AND）
  for (const id of alt.allOfActivities) {
    if (!pos.has(id)) {
      return { ok: false, reason: 'NO_APPLICABLE_FULFILLMENT' };
    }
  }

  // 2. runtime 相位的 guard 静态不可判 → fail closed
  if (alt.guardRef !== undefined && alt.guardRef.phase === 'runtime') {
    return {
      ok: false,
      reason: 'RUNTIME_GUARD_PENDING',
      detail: `guardRef ${alt.guardRef.id}@${alt.guardRef.version} 是 runtime 相位`,
    };
  }

  // 3. 顺序约束
  for (const oc of alt.orderConstraints ?? []) {
    const beforeIdx = pos.get(oc.before);
    const afterIdx = pos.get(oc.after);
    if (beforeIdx === undefined || afterIdx === undefined) {
      return { ok: false, reason: 'NO_APPLICABLE_FULFILLMENT' };
    }
    if (beforeIdx >= afterIdx) {
      return { ok: false, reason: 'ORDER_CONSTRAINT_VIOLATED' };
    }
  }

  // 4. 检查点：义务必须在指定时点之前已履行
  const ep: EnforcementPoint = obligation.enforcementPoint;
  if (ep.kind === 'before_activity') {
    const targetIdx = pos.get(ep.activityId);
    if (targetIdx !== undefined && alt.allOfActivities.length > 0) {
      const lastFulfillIdx = Math.max(
        ...alt.allOfActivities.map((id) => pos.get(id) ?? -1),
      );
      if (lastFulfillIdx >= targetIdx) {
        return { ok: false, reason: 'ENFORCEMENT_POINT_VIOLATED' };
      }
    }
  }

  return { ok: true, reason: 'OK' };
}

/**
 * 路径覆盖检查。
 *
 * 路径来自 spec 的活动图（裁剪后应取有效计划的活动图；
 * F1 用编译后的转换集重建一个等价的 spec 视图）。
 */
export function checkK2(
  spec: WorkflowSpec,
  obligations: Obligation[],
): ValidationResult {
  const violations: Violation[] = [];
  const enumeration = enumeratePathsDetailed(spec);
  const paths = enumeration.paths;

  // ⚠️ ChatGPT P0：路径枚举完整性是 K-2 正确性的前提。
  //
  // 若枚举因深度上界被截断，"所有路径都覆盖"这个全称量化就只覆盖了
  // 一个子集 —— 结论不可信。必须先拒绝，不能当作通过。
  if (enumeration.truncated) {
    violations.push({
      rule: 'K-2',
      code: 'PATH_ENUMERATION_TRUNCATED',
      message:
        `路径枚举因 limits.maxTransitions=${spec.limits.maxTransitions} 被截断` +
        `（剪掉 ${enumeration.prunedCount} 条候选）。` +
        `无法断言"所有合法路径已被检查"，Fail Closed。`,
    });
    return { ok: false, violations };
  }

  if (paths.length === 0) {
    // 空集合上的全称量化恒真 —— 必须显式拒绝，否则会静默通过。
    violations.push({
      rule: 'K-2',
      code: 'NO_COMPLETION_PATH',
      message: `从入口 ${spec.entry} 到任一出口都无路径 —— 计划不可完成`,
    });
    return { ok: false, violations };
  }

  for (const obligation of obligations) {
    for (const path of paths) {
      let covered = false;
      // 记录"最接近成立"的失败原因，用于精确诊断
      let best: Evaluation = { ok: false, reason: 'NO_APPLICABLE_FULFILLMENT' };

      for (const alt of obligation.anyOf) {
        const e = evaluateAlternative(alt, path, obligation);
        if (e.ok) {
          covered = true;
          break;
        }
        if (rank(e.reason) > rank(best.reason)) best = e;
      }

      if (!covered) {
        violations.push({
          rule: 'K-2',
          code:
            best.reason === 'OK'
              ? 'PATH_WITHOUT_OBLIGATION_COVERAGE'
              : best.reason,
          message:
            `义务 ${obligation.id} 在路径 ${path.join(' → ')} 上未被履行` +
            (best.detail !== undefined ? `（${best.detail}）` : ''),
          obligationId: obligation.id,
          uncoveredPath: path,
          enforcementPoint: describeEnforcementPoint(obligation.enforcementPoint),
        });
      }
    }
  }

  return { ok: violations.length === 0, violations };
}

/** 诊断优先级：越具体的失败越有用。 */
function rank(reason: Evaluation['reason']): number {
  switch (reason) {
    case 'ENFORCEMENT_POINT_VIOLATED':
      return 3;
    case 'ORDER_CONSTRAINT_VIOLATED':
      return 2;
    case 'RUNTIME_GUARD_PENDING':
      return 2;
    case 'NO_APPLICABLE_FULFILLMENT':
      return 1;
    case 'OK':
      return 0;
  }
}

function describeEnforcementPoint(ep: EnforcementPoint): string {
  return ep.kind === 'before_activity'
    ? `before_activity:${ep.activityId}`
    : 'before_run_success';
}
