/**
 * 编译器 —— spec + profile → EffectiveWorkflowPlan
 *
 * 职责边界：
 *   - 应用 profile 的处置（裁剪）
 *   - 合成四源义务（K-1 的数据准备）
 *   - 计算每个活动承载的义务 id
 *   - 产出 content（进 Hash）+ 审计字段（不进 Hash）
 *
 * 不做：K-2 路径覆盖（在 validate/k2.ts）、K-3 安全检查（validate/k3.ts）
 */

import { hashContent } from './canonical.ts';
import {
  declaresOutputs,
  findGuardedIncidentEdge,
  verifyBypass,
} from './bypass.ts';
import type { BypassAuthority, BypassRejectionCode } from './bypass.ts';
import type {
  CompositeObligations,
  CompiledActivity,
  CompiledTransition,
  EffectivePlanContent,
  EffectiveWorkflowPlan,
  OmissionRecord,
} from '../types/plan.ts';
import type { WorkflowProfile } from '../types/profile.ts';
import type { Obligation, WorkflowSpec } from '../types/spec.ts';

export const COMPILER_VERSION = '42';

export interface CompileInput {
  spec: WorkflowSpec;
  profile: WorkflowProfile;
  /** 宿主提供的义务（Gov/宿主政策的义务）。 */
  hostObligations?: Obligation[];
  /** 监管义务。 */
  regulatoryObligations?: Obligation[];
  /**
   * 透明 No-op 的**可信授权**（复验 P0-1 的信任锚）。
   *
   * ⚠️ 不传 = **任何被裁节点都不会被缝合**（Fail Closed）。
   * 这是刻意的默认值：宁可拒绝一个合法优化，也不放行未经证明的路径。
   *
   * ⚠️ 注意这里不是裸 registry：必须同时声明 trustedIssuers。
   * 一个任意传入的注册表不能仅因为实现了同样的 TS 接口就被视为可信。
   */
  bypassAuthority?: BypassAuthority;
  /** 审计用；不进 Hash。 */
  compiledBy?: string;
  /** 审计用；不进 Hash。不传则用固定值，保证测试确定性。 */
  now?: string;
}

export interface CompileResult {
  plan: EffectiveWorkflowPlan;
  /** 编译期发现的问题（裁剪合法性在 K-3 里判）。 */
  warnings: string[];
  /**
   * 无法安全缝合的被裁节点。
   * 这些裁剪没有产生任何替代边，必须由 K-3 报违规 —— 否则会静默通过。
   */
  stitchFailures: StitchFailure[];
  /**
   * 每条缝合产生的新边的来源记录（复验 Q2.2：可追溯 ≠ 已授权）。
   *
   * 审计用，不进 Hash。
   */
  transitionRewrites: TransitionRewriteEvidence[];
}

/**
 * 合成四源义务。
 *
 * K-1 依据：composite = spec ∪ host ∪ regulatory ∪ profileAdditional。
 * 按 id 去重；同 id 不同内容 → 由 K-1 校验报错（见 validate/k1.ts）。
 */
export function composeObligations(
  specObligations: Obligation[],
  hostObligations: Obligation[],
  regulatoryObligations: Obligation[],
  profileAdditional: Obligation[],
): CompositeObligations {
  const all = [
    ...specObligations,
    ...hostObligations,
    ...regulatoryObligations,
    ...profileAdditional,
  ];
  const seen = new Map<string, Obligation>();
  for (const o of all) {
    if (!seen.has(o.id)) seen.set(o.id, o);
  }

  return {
    bySource: {
      spec: specObligations,
      host: hostObligations,
      regulatory: regulatoryObligations,
      profileAdditional,
    },
    composite: [...seen.values()],
  };
}

export function compile(input: CompileInput): CompileResult {
  const { spec, profile } = input;
  const warnings: string[] = [];

  // ── 1. 应用处置：决定哪些活动进入有效计划
  const disposition = new Map(
    profile.disposition.map((d) => [d.activityId, d] as const),
  );

  const omissions: OmissionRecord[] = [];
  const keptActivityIds: string[] = [];

  for (const activity of spec.activities) {
    const d = disposition.get(activity.id);
    if (d === undefined) {
      // 未声明处置 → 默认保留（保守）
      keptActivityIds.push(activity.id);
      continue;
    }
    if (d.kind === 'REQUIRED' || d.kind === 'OPTIONAL') {
      keptActivityIds.push(activity.id);
      continue;
    }
    // NOT_APPLICABLE / OMITTED_BY_PROFILE → 裁剪，留证
    omissions.push({
      activityId: d.activityId,
      disposition: d.kind,
      rationaleRef: d.rationaleRef,
      approvedBy: d.approvedBy,
    });
  }

  // ── 2. 合成义务
  const obligations = composeObligations(
    spec.obligations ?? [],
    input.hostObligations ?? [],
    input.regulatoryObligations ?? [],
    profile.additionalObligations,
  );

  // ── 3. 计算每个活动承载的义务 id
  // 归属规则（F1 最小语义）：义务若声明了 applicabilityRef 且有
  // before_activity 检查点，则归到该检查点前必须完成的活动上；
  // 否则不绑定到具体活动，由 K-2 在路径级判定。
  const keptSet = new Set(keptActivityIds);

  const compiledActivities: CompiledActivity[] = [];
  for (const activity of spec.activities) {
    if (!keptSet.has(activity.id)) continue;
    compiledActivities.push({
      activityId: activity.id,
      executor: activity.executor,
      effectKind: activity.effectKind,
      ...(activity.capabilities !== undefined
        ? { capabilities: activity.capabilities }
        : {}),
      obligationIds: [],
    });
  }

  // ── 4. 编译转换：裁剪必须"缝合"图，但只有语义透明的节点才可以缝
  //
  // F1 第一版我无条件缝合，被评审指出 P0：那会凭空造出未授权路径。
  // 第二版仍然不够（复验 P0-1）：`pure_computation` 不能证明"删掉行为不变"。
  // 现在还要过注册表这一关；没有注册表就一个都不缝。
  const stitchFailures: StitchFailure[] = [];
  const transitionRewrites: TransitionRewriteEvidence[] = [];
  const trimmedIds = new Set(
    spec.activities.map((a) => a.id).filter((id) => !keptSet.has(id)),
  );
  const compiledTransitions = stitchTransitions(
    spec,
    keptSet,
    profile.additionalObligations,
    stitchFailures,
    transitionRewrites,
    { ...(input.bypassAuthority !== undefined ? { bypassAuthority: input.bypassAuthority } : {}), trimmedIds },
  );

  // ── 5. 组装 content
  const content: EffectivePlanContent = {
    schemaVersion: '0.1.0',
    specRef: { id: spec.id, version: spec.version },
    profileRef: {
      id: profile.id,
      version: profile.version,
      selectorSchemaRef: profile.selector.schemaRef,
    },
    activities: compiledActivities,
    transitions: compiledTransitions,
    entry: spec.entry,
    exit: spec.exit,
    obligations,
    omissions,
    compilerVersion: COMPILER_VERSION,
  };

  const plan: EffectiveWorkflowPlan = {
    content,
    contentHash: hashContent(content),
    createdAt: input.now ?? '1970-01-01T00:00:00.000Z',
    compiledBy: input.compiledBy ?? 'claw-workflow',
  };

  return { plan, warnings, stitchFailures, transitionRewrites };
}

/**
 * 裁剪后重建转换集：把被裁节点"缝掉"。
 *
 * 对每个被裁节点 t：
 *   对每个前驱 p（p → t 且 p 存活）
 *     对每个后继 s（t → s 且 s 存活）
 *       加边 p → s
 *
 * 若 t 是入口，则其存活后继成为新入口（由调用方决定，F1 不做）。
 * 若 t 是出口且不可绕过，调用方应通过 K-3 拒绝这种裁剪。
 */
/**
 * 语义透明性判定 —— 决定一个被裁节点能否被自动"缝掉"。
 *
 * ⚠️ 这是 ChatGPT v2 评审指出的 P0。我原来的 stitchTransitions 无条件把
 * 每个存活前驱连到每个存活后继，那会造出未经授权的路径：
 *
 *   CHECK → X
 *            ├─ [approved] → DEPLOY
 *            └─ [denied]   → STOP
 *
 * 删掉 X 后自动连成 CHECK → DEPLOY，就凭空多了一条部署路径。
 * 复制边标签也没有用——原来在 X 处产生的谓词结果已经不存在了。
 *
 * ⇒ 只有能被证明为"语义透明"的活动才允许自动缝合。五条判据（ChatGPT 给的）：
 *   1. 单前驱、单后继
 *   2. 无外部副作用
 *   3. 不产生下游必需的数据/状态/谓词结果
 *   4. 不承担治理/审批/验证/证据步骤
 *   5. 不承载任何强制义务
 *
 * 不满足任一条 → 不允许缝合 → Fail Closed（报 K-3 违规）。
 */
export interface StitchVerdict {
  ok: boolean;
  reason: string;
  /** 拒绝时的分类码（复验要求：不同失败模式不同码）。 */
  code?: StitchFailureCode;
}

/**
 * 缝合失败分类（复验 Q1/Q2 要求把失败模式分开，不要一条错误码糊住）。
 */
export type StitchFailureCode =
  | 'UNSAFE_TRIM_UNTILIABLE'
  | 'PRODUCES_REQUIRED_OUTPUT'
  | 'GUARDED_EDGE_FLATTENING'
  | 'UNSUPPORTED_MULTI_STEP_REWRITE'
  | 'NO_BYPASS_AUTHORITY'
  | 'NO_BYPASS_CONTRACT'
  | 'BYPASS_UNVERIFIED'
  | 'BYPASS_NOT_NOOP'
  | 'BYPASS_STALE_REGISTRATION'
  | 'BYPASS_UNTRUSTED_ISSUER'
  | 'BYPASS_RULE_MISMATCH';

/**
 * 缝合来源记录（复验 Q2.2）。
 */
export interface TransitionRewriteEvidence {
  newTransition: { from: string; to: string };
  /** 原始边：前驱 → 被裁节点、被裁节点 → 后继。 */
  sourceTransitions: Array<{ from: string; to: string }>;
  omittedActivityIds: string[];
  rewriteRuleId: string;
  rewriteRuleVersion: string;
  /** 依据哪条已核验注册放行。 */
  bypassRegistrationRef: string;
}

export interface StitchOptions {
  bypassAuthority?: BypassAuthority;
  /** 本次被裁的全部活动 id —— 用来识别多阶（跨多个被裁节点）缝合。 */
  trimmedIds?: ReadonlySet<string>;
}

export function canStitchTransparently(
  activityId: string,
  spec: WorkflowSpec,
  obligations: { anyOf: Array<{ allOfActivities: string[] }> }[],
  options: StitchOptions = {},
): StitchVerdict {
  const activity = spec.activities.find((a) => a.id === activityId);
  if (activity === undefined) {
    return { ok: false, code: 'UNSAFE_TRIM_UNTILIABLE', reason: 'activity not found' };
  }

  const preds = spec.transitions.filter((t) => t.to === activityId);
  const succs = spec.transitions.filter((t) => t.from === activityId);

  // ── 判据 1：单前驱、单后继（必要但不充分）
  if (preds.length !== 1 || succs.length !== 1) {
    return {
      ok: false,
      code: 'UNSAFE_TRIM_UNTILIABLE',
      reason:
        `fan-in/fan-out is not 1:1 (preds=${preds.length}, succs=${succs.length}) — ` +
        `stitching would flatten a branch`,
    };
  }

  // ── 判据 2：无外部副作用
  if (activity.effectKind === 'external_side_effect') {
    return {
      ok: false,
      code: 'UNSAFE_TRIM_UNTILIABLE',
      reason: 'activity has external side effects',
    };
  }

  // ── 判据 3：不承载任何强制义务
  for (const obligation of obligations) {
    for (const alt of obligation.anyOf) {
      if (alt.allOfActivities.includes(activityId)) {
        return {
          ok: false,
          code: 'UNSAFE_TRIM_UNTILIABLE',
          reason: 'activity is part of an obligation fulfilment path',
        };
      }
    }
  }

  // ── 判据 4：不产生下游必需的数据（复验反例 A）
  // 声明了 outputs 就必然有下游依赖的可能性 → 不可证明透明。
  // 反向不成立（没声明 ≠ 没有），所以下面还有注册表这一关。
  if (declaresOutputs(activity)) {
    return {
      ok: false,
      code: 'PRODUCES_REQUIRED_OUTPUT',
      reason:
        `activity declares outputs [${(activity.outputs ?? []).join(', ')}] — ` +
        `removing it would leave downstream consumers without input`,
    };
  }

  // ── 判据 5：入/出边不得带 Guard（复验反例 B）
  // 缝合会把条件边压成无条件边，治理语义直接丢失。
  const guarded = findGuardedIncidentEdge(activityId, spec);
  if (guarded !== undefined) {
    return {
      ok: false,
      code: 'GUARDED_EDGE_FLATTENING',
      reason:
        `incident edge ${guarded.from}→${guarded.to} carries guard ${guarded.guardId} — ` +
        `stitching would flatten a conditional edge into an unconditional one`,
    };
  }

  // ── 判据 6：不携带核对配置
  if (activity.reconciliationConfig !== undefined) {
    return {
      ok: false,
      code: 'UNSAFE_TRIM_UNTILIABLE',
      reason: 'activity has reconciliation config',
    };
  }

  // ── 判据 7：effectKind 必须是 pure_computation，且不得有任何能力
  if (activity.effectKind !== 'pure_computation') {
    return {
      ok: false,
      code: 'UNSAFE_TRIM_UNTILIABLE',
      reason: `effectKind '${activity.effectKind}' is not provably governance-neutral`,
    };
  }

  const caps = activity.capabilities;
  if (caps !== undefined) {
    const anyCapability = Object.values(caps).some((v) => v === true);
    if (anyCapability) {
      return {
        ok: false,
        code: 'UNSAFE_TRIM_UNTILIABLE',
        reason:
          'activity declares capabilities — a pure_computation with capabilities ' +
          'cannot be assumed to leave no trace (E6c)',
      };
    }
  }

  // ── 判据 8：多阶缝合拒绝（复验 Q2.1）
  // 相邻的两个被裁节点分别可删，不自动意味着组合可删。
  const trimmed = options.trimmedIds;
  if (trimmed !== undefined) {
    const adjacentTrimmed = [...preds, ...succs].some((t) =>
      trimmed.has(t.from === activityId ? t.to : t.from),
    );
    if (adjacentTrimmed) {
      return {
        ok: false,
        code: 'UNSUPPORTED_MULTI_STEP_REWRITE',
        reason:
          'an adjacent node is also being trimmed — combining trims is not ' +
          'equivalent to composing two individually-safe trims (F1 supports ' +
          'single-step rewriting only)',
      };
    }
  }

  // ── 判据 9：No-op 注册表验证（信任锚；复验 P0-1 的核心要求）
  // 「不满足任一条 → Fail Closed」里最硬的一条：没有注册表就没有证明。
  const bypass = verifyBypass(activity, options.bypassAuthority);
  if (!bypass.ok) {
    return {
      ok: false,
      code: bypass.code as BypassRejectionCode,
      reason: bypass.reason,
    };
  }

  return {
    ok: true,
    reason: `semantically transparent (registration ${bypass.registration.registrationRef})`,
  };
}

export interface StitchFailure {
  activityId: string;
  reason: string;
  /** 分类码（K-3 用它决定报哪个违规码）。 */
  code: StitchFailureCode;
}

/**
 * 裁剪后重建转换集。
 *
 * ⚠️ 与最初的实现不同：不是无条件缝合。
 * 对每个被裁节点，先判语义透明性；不透明则**不缝**，并把失败上报。
 * 上报后由 K-3 报违规，最终 Fail Closed。
 */
function stitchTransitions(
  spec: WorkflowSpec,
  kept: Set<string>,
  obligations: Obligation[],
  failures: StitchFailure[],
  rewrites: TransitionRewriteEvidence[],
  options: StitchOptions,
): CompiledTransition[] {
  const out = new Set<string>();
  const add = (from: string, to: string): void => {
    if (from !== to) out.add(`${from}\u0000${to}`);
  };

  // 原本两端都存活的边直接保留
  for (const t of spec.transitions) {
    if (kept.has(t.from) && kept.has(t.to)) add(t.from, t.to);
  }

  // 对被裁节点：先判透明性，再决定是否缝合
  for (const activity of spec.activities) {
    if (kept.has(activity.id)) continue;

    const verdict = canStitchTransparently(activity.id, spec, obligations, options);
    if (!verdict.ok) {
      failures.push({
        activityId: activity.id,
        reason: verdict.reason,
        code: verdict.code ?? 'UNSAFE_TRIM_UNTILIABLE',
      });
      continue; // ← 不缝合，留给 K-3 报错
    }

    const preds = spec.transitions
      .filter((t) => t.to === activity.id && kept.has(t.from))
      .map((t) => t.from);
    const succs = spec.transitions
      .filter((t) => t.from === activity.id && kept.has(t.to))
      .map((t) => t.to);

    for (const p of preds) {
      for (const s of succs) {
        add(p, s);
        rewrites.push({
          newTransition: { from: p, to: s },
          sourceTransitions: [
            { from: p, to: activity.id },
            { from: activity.id, to: s },
          ],
          omittedActivityIds: [activity.id],
          rewriteRuleId: 'transparent-noop-bypass',
          rewriteRuleVersion: '1.0.0',
          bypassRegistrationRef:
            activity.bypassContract?.registrationRef ?? '',
        });
      }
    }
  }

  return [...out].map((k) => {
    const [from, to] = k.split('\u0000') as [string, string];
    return { from, to };
  });
}
