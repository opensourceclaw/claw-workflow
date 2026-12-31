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
import { verifyBypass } from '../compile/bypass.ts';
import type { BypassAuthority } from '../compile/bypass.ts';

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
  /**
   * 可信 No-op 授权 —— K3-c 独立复核用。
   *
   * ⚠️ 关键：K-3 **不采信**编译器的结论（`stitchFailures` 或它产出的边）。
   * 它用**原始 spec** + 这份授权重新跑一遍 `verifyBypass`。
   *
   * 理由（最终复验 §5.1）：「按前驱×后继重算出一条边」只能证明
   * 「这条边在图上可被解释」，**不能**证明「这条边获得了变换许可」。
   * 两个问题不同。
   */
  bypassAuthority?: BypassAuthority;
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
  // 这是"控制流扩展"检查。缝合合法时会新增边（p→s）。
  //
  // ⚠️ 最终复验 §5.1 的裁定：**「能被图结构解释」不等于「已获授权」。**
  //
  // 旧实现只做了前者（按前驱×后继重算一条边，能推出就放行）。那是错的：
  // 若 X 根本没资格被删，START→RELEASE 依然"可由绕过 X 得到"，
  // 但它不合法。真正要问的是：X 是否有与当前 spec 版本匹配的可信 No-op 注册？
  //
  // ⇒ 现在对每条新增边，K-3 **独立**做三件事：
  //   ① 找出能解释这条边的被裁节点
  //   ② 用**原始 spec** + 可信授权重新跑 verifyBypass（不看编译器的结论）
  //   ③ 只有 verifyBypass 通过，才认为这条边获准
  const originalEdges = new Set(
    spec.transitions.map((t: TransitionSpec) => `${t.from}→${t.to}`),
  );

  // 每个被裁节点「能解释」哪些新边（纯图结构，仅用于定位候选）
  const explainable = new Map<string, string[]>();
  for (const omission of omissions) {
    const preds = spec.transitions
      .filter((t) => t.to === omission.activityId && input.keptActivityIds.has(t.from))
      .map((t) => t.from);
    const succs = spec.transitions
      .filter((t) => t.from === omission.activityId && input.keptActivityIds.has(t.to))
      .map((t) => t.to);
    for (const p of preds) {
      for (const s of succs) {
        const key = `${p}→${s}`;
        const list = explainable.get(key);
        if (list === undefined) explainable.set(key, [omission.activityId]);
        else list.push(omission.activityId);
      }
    }
  }

  for (const t of compiledTransitions) {
    const key = `${t.from}→${t.to}`;
    if (originalEdges.has(key)) continue;

    const candidates = explainable.get(key);

    // ① 没有任何被裁节点能解释这条边 → 凭空生成
    if (candidates === undefined) {
      violations.push({
        rule: 'K-3',
        code: 'UNAUTHORIZED_CONTROL_FLOW_EDGE',
        message:
          `变换引入了原始 spec 中不存在、也无法由任何裁剪解释的边：${key}`,
      });
      continue;
    }

    // ② 对每个候选被裁节点，独立复核它是否真的获准被删
    //    任一候选通过即可（多条裁剪路径可能合成同一条边）
    let authorised = false;
    const rejectionReasons: string[] = [];

    for (const activityId of candidates) {
      const activity = spec.activities.find((a) => a.id === activityId);
      if (activity === undefined) {
        rejectionReasons.push(`${activityId}: activity not found in original spec`);
        continue;
      }

      // 复用 kernel 的纯验证逻辑 —— 但输入是**原始 spec** 与宿主授权，
      // 不是编译器算出来的任何标志。
      const verdict = verifyBypass(activity, input.bypassAuthority);
      if (verdict.ok) {
        authorised = true;
        break;
      }
      rejectionReasons.push(`${activityId}: [${verdict.code}] ${verdict.reason}`);
    }

    // ③ 图结构可解释，但没有任何一条注册能授权它
    if (!authorised) {
      violations.push({
        rule: 'K-3',
        code: 'UNAUTHORIZED_TRANSFORMATION',
        message:
          `边 ${key} 在图上可由裁剪解释，但没有任何被裁节点持有有效的 ` +
          `No-op 授权 —— 图结构解释不等于语义授权。拒绝理由：` +
          rejectionReasons.join('；'),
      });
    }
  }

  return { ok: violations.length === 0, violations };
}
