/**
 * K-3：Safe Profile Transformation（安全剖面变换）
 *
 * 语义（ChatGPT 裁定）：
 *   裁剪或改变某活动，只有在不破坏必需授权、验收、独立验证、
 *   证据及风险升级规则时才合法。无法证明等价或无法处理例外时 Fail Closed。
 *
 * 这取代了我原来的"任何携带义务的活动不得裁剪"—— 那条过严：
 * 若活动 A 被裁但其义务由等价活动 B 履行，我的旧规则会错误拒绝。
 *
 * 实现要点：
 *   K3-a  被裁剪的活动不得是某条义务的唯一履行承载者
 *         （即：裁掉它之后，K-2 必须仍能覆盖所有路径）
 *   K3-b  REQUIRED 活动不得被裁（E11 的扩展：含 NOT_APPLICABLE）
 *   K3-c  无法判定的情况一律拒绝（fail closed）
 */

import type { ValidationResult, Violation } from '../types/plan.ts';
import type { WorkflowProfile } from '../types/profile.ts';
import type { Obligation, WorkflowSpec } from '../types/spec.ts';

export interface K3Input {
  spec: WorkflowSpec;
  profile: WorkflowProfile;
  /** 编译后的计划里实际保留的活动 id */
  keptActivityIds: Set<string>;
  obligations: Obligation[];
  /**
   * 裁剪后的义务覆盖是否仍然成立（由 K-2 在裁剪后的图上计算）。
   * K-3 用它判断"裁剪是否破坏了义务"。
   */
  postTrimCoverageOk: boolean;
  /** 裁剪后 K-2 的具体违规，用于归因。 */
  postTrimViolations: Array<{ obligationId?: string; code: string }>;
}

export function checkK3(input: K3Input): ValidationResult {
  const violations: Violation[] = [];
  const { spec, profile, keptActivityIds } = input;

  const disposition = new Map(
    profile.disposition.map((d) => [d.activityId, d] as const),
  );

  // ── K3-b：REQUIRED 活动不得被裁（含 NOT_APPLICABLE —— E11 的漏洞）
  for (const activity of spec.activities) {
    const d = disposition.get(activity.id);
    if (d === undefined) continue;

    const trimmed = d.kind === 'NOT_APPLICABLE' || d.kind === 'OMITTED_BY_PROFILE';
    if (!trimmed) continue;

    // 若 spec 里显式声明该活动为 REQUIRED，则任何裁剪都不合法
    // F1 的 REQUIRED 语义由 profile 的 disposition 声明；这里检查的是
    // "profile 声称 REQUIRED 却又裁剪"的自相矛盾
    const declaredRequired = profile.disposition.some(
      (x) => x.activityId === activity.id && x.kind === 'REQUIRED',
    );
    if (declaredRequired) {
      violations.push({
        rule: 'K-3',
        code: 'REQUIRED_ACTIVITY_TRIMMED',
        message: `活动 ${activity.id} 被声明为 REQUIRED 却出现在裁剪记录中`,
        activityId: activity.id,
      });
    }
  }

  // ── K3-a：裁剪不得破坏义务覆盖
  if (!input.postTrimCoverageOk) {
    // 归因：哪条义务在裁剪后不再被覆盖
    const broken = new Set<string>();
    for (const v of input.postTrimViolations) {
      if (v.obligationId !== undefined) broken.add(v.obligationId);
    }

    // 判断"被裁的活动是否曾是该义务的承载者"
    for (const omission of profile.disposition) {
      if (omission.kind !== 'NOT_APPLICABLE' && omission.kind !== 'OMITTED_BY_PROFILE') {
        continue;
      }
      if (keptActivityIds.has(omission.activityId)) continue;

      for (const obligation of input.obligations) {
        if (!broken.has(obligation.id)) continue;

        const mentionsTrimmed = obligation.anyOf.some((alt) =>
          alt.allOfActivities.includes(omission.activityId),
        );
        if (mentionsTrimmed) {
          violations.push({
            rule: 'K-3',
            code: 'TRIM_BREAKS_OBLIGATION',
            message:
              `裁剪活动 ${omission.activityId} 破坏了义务 ${obligation.id} ` +
              `（该活动是其履行方案的一部分，且裁剪后无等价替代）`,
            activityId: omission.activityId,
            obligationId: obligation.id,
          });
        }
      }
    }

    // 若无法归因到具体裁剪，仍要报（fail closed）
    if (violations.length === 0) {
      violations.push({
        rule: 'K-3',
        code: 'TRIM_BREAKS_UNATTRIBUTED_COVERAGE',
        message:
          '裁剪后义务覆盖不成立，但无法归因到具体被裁活动 —— fail closed 拒绝',
      });
    }
  }

  return { ok: violations.length === 0, violations };
}
