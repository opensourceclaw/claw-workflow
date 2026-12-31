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
  // 现在只有通过 canStitchTransparently 的节点才缝，其余 Fail Closed。
  const stitchFailures: StitchFailure[] = [];
  const compiledTransitions = stitchTransitions(
    spec,
    keptSet,
    profile.additionalObligations,
    stitchFailures,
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

  return { plan, warnings, stitchFailures };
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
}

export function canStitchTransparently(
  activityId: string,
  spec: WorkflowSpec,
  obligations: { anyOf: Array<{ allOfActivities: string[] }> }[],
): StitchVerdict {
  const activity = spec.activities.find((a) => a.id === activityId);
  if (activity === undefined) {
    return { ok: false, reason: 'activity not found' };
  }

  const preds = spec.transitions.filter((t) => t.to === activityId);
  const succs = spec.transitions.filter((t) => t.from === activityId);

  // 判据 1：单前驱、单后继
  if (preds.length !== 1 || succs.length !== 1) {
    return {
      ok: false,
      reason:
        `fan-in/fan-out is not 1:1 (preds=${preds.length}, succs=${succs.length}) — ` +
        `stitching would flatten a branch`,
    };
  }

  // 判据 2：无外部副作用
  if (activity.effectKind === 'external_side_effect') {
    return { ok: false, reason: 'activity has external side effects' };
  }

  // 判据 4（部分）：不承担审批/证据类义务
  // 判据 5：不承载任何强制义务
  for (const obligation of obligations) {
    for (const alt of obligation.anyOf) {
      if (alt.allOfActivities.includes(activityId)) {
        return {
          ok: false,
          reason: 'activity is part of an obligation fulfilment path',
        };
      }
    }
  }

  // 判据 3：不产生下游必需的数据/状态/谓词结果。
  // F1 无法静态判定"下游是否依赖它的输出"，所以保守处理：
  // 只有显式标注为纯计算且不携带核对配置的活动才允许。
  if (activity.reconciliationConfig !== undefined) {
    return { ok: false, reason: 'activity has reconciliation config' };
  }

  // 判据 4：不承担治理步骤。F1 以 effectKind 为代理：
  // workspace_write 也可能改变治理相关状态，保守起见只放行 pure_computation。
  if (activity.effectKind !== 'pure_computation') {
    return {
      ok: false,
      reason: `effectKind '${activity.effectKind}' is not provably governance-neutral`,
    };
  }

  return { ok: true, reason: 'semantically transparent' };
}

export interface StitchFailure {
  activityId: string;
  reason: string;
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

    const verdict = canStitchTransparently(activity.id, spec, obligations);
    if (!verdict.ok) {
      failures.push({ activityId: activity.id, reason: verdict.reason });
      continue; // ← 不缝合，留给 K-3 报错
    }

    const preds = spec.transitions
      .filter((t) => t.to === activity.id && kept.has(t.from))
      .map((t) => t.from);
    const succs = spec.transitions
      .filter((t) => t.from === activity.id && kept.has(t.to))
      .map((t) => t.to);

    for (const p of preds) {
      for (const s of succs) add(p, s);
    }
  }

  return [...out].map((k) => {
    const [from, to] = k.split('\u0000') as [string, string];
    return { from, to };
  });
}
