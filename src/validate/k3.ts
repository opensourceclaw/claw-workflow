/**
 * K-3：Safe Profile Transformation（安全剖面变换）
 *
 * 职责边界（独立评审的裁定）：
 *
 *   K-1 — 强制义务是否完整保留
 *   K-2 — 编译后的所有合法完成路径是否覆盖所有适用义务，且满足执行前检查点
 *   K-3 — **Profile 变换是否合法**：补充 REQUIRED、控制流及执行效果的约束，
 *         并对违规做可追溯归因
 *
 * ⚠️ 关键：K-3 **不承担安全证明**。
 *
 * 我原来的实现让 K-3 用 "postTrimCoverageOk" 从 K-2 的结果派生违规 ——
 * 那是错的，两个问题：
 *   1. 同一个缺陷会被报两次（K-2 一次、K-3 一次），测试无法定位
 *   2. 更严重：K-3 在"解释"K-2，而不是独立检查变换本身是否合法，
 *      所以一个 K-2 通过但变换非法的情形（例如安全地裁掉了审批节点，
 *      但该节点的治理语义并非义务所能表达）会被漏掉
 *
 * 现在的 K-3 只问三个问题，全部与 K-2 无关：
 *   K3-a  被裁节点是否可安全缝合（由编译器的 transparency verdict 提供）
 *   K3-b  REQUIRED 活动是否被裁
 *   K3-c  裁剪是否引入了原始 spec 中不存在的边（控制流扩展）
 */

import type { ValidationResult, Violation } from '../types/plan.ts';
import type { WorkflowProfile } from '../types/profile.ts';
import type {
  CompiledTransition,
  OmissionRecord,
} from '../types/plan.ts';
import type { TransitionSpec, WorkflowSpec } from '../types/spec.ts';

export interface K3Input {
  spec: WorkflowSpec;
  profile: WorkflowProfile;
  /** 有效计划里实际保留的活动 id。 */
  keptActivityIds: Set<string>;
  /** 编译器产出的转换集（含缝合产生的边）。 */
  compiledTransitions: CompiledTransition[];
  /** 裁剪记录。 */
  omissions: OmissionRecord[];
  /** 编译器报告的不可安全缝合节点。 */
  stitchFailures: Array<{ activityId: string; reason: string; code?: string }>;
  /** profile 里声明为 REQUIRED 的活动 id。 */
  declaredRequiredIds: Set<string>;
}

export function checkK3(input: K3Input): ValidationResult {
  const violations: Violation[] = [];
  const { spec, compiledTransitions, omissions, stitchFailures } = input;

  // ── K3-a：不可安全缝合的裁剪 → 非法变换
  //
  // 复验 Q1/Q2 要求把失败模式分成不同错误码：一条 UNTILIABLE 糊住
  // "扇出"「有输出」「带 Guard」「多阶」会让测试与审计无法定位。
  for (const failure of stitchFailures) {
    violations.push({
      rule: 'K-3',
      code: failure.code ?? 'UNSAFE_TRIM_UNTILIABLE',
      message:
        `裁剪活动 ${failure.activityId} 无法安全缝合：${failure.reason}。` +
        `该变换会改变控制流语义，Fail Closed。`,
      activityId: failure.activityId,
    });
  }

  // ── K3-b：REQUIRED 活动不得被裁
  for (const omission of omissions) {
    if (input.declaredRequiredIds.has(omission.activityId)) {
      violations.push({
        rule: 'K-3',
        code: 'REQUIRED_ACTIVITY_TRIMMED',
        message:
          `活动 ${omission.activityId} 被声明为 REQUIRED 却被裁剪` +
          `（${omission.disposition}）`,
        activityId: omission.activityId,
      });
    }
  }

  // ── K3-c：变换不得引入原始 spec 中不存在的边
  //
  // 这是"控制流扩展"检查。缝合合法时会新增边（p→s），但那条边必须
  // 能被原始图解释为"绕过被裁节点的路径"。若一条新边既不在原图里，
  // 也不是某个被裁节点的前驱→后继组合，那就是凭空生成的。
  const originalEdges = new Set(
    spec.transitions.map((t: TransitionSpec) => `${t.from}→${t.to}`),
  );

  // 允许的缝合边：对每个被裁节点，其存活前驱 → 存活后继
  const allowedStitchEdges = new Set<string>();
  for (const omission of omissions) {
    const preds = spec.transitions
      .filter((t) => t.to === omission.activityId && input.keptActivityIds.has(t.from))
      .map((t) => t.from);
    const succs = spec.transitions
      .filter((t) => t.from === omission.activityId && input.keptActivityIds.has(t.to))
      .map((t) => t.to);
    for (const p of preds) {
      for (const s of succs) allowedStitchEdges.add(`${p}→${s}`);
    }
  }

  for (const t of compiledTransitions) {
    const key = `${t.from}→${t.to}`;
    if (originalEdges.has(key)) continue;
    if (allowedStitchEdges.has(key)) continue;
    violations.push({
      rule: 'K-3',
      code: 'UNAUTHORIZED_CONTROL_FLOW_EDGE',
      message:
        `变换引入了原始 spec 中不存在、也无法由裁剪解释的边：${key}`,
    });
  }

  return { ok: violations.length === 0, violations };
}
