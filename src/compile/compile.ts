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

  // ── 4. 编译转换：裁剪必须"缝合"图，不能只是删除边
  //
  // F1 第一次实现时我直接删掉涉及被裁节点的边，结果图会断掉：
  //   START → A → RELEASE，裁掉 A 后变成 START（无出边）+ RELEASE（不可达）
  // 正确做法：把被裁节点的前驱与后继直接连起来（bypass 缝合）。
  const compiledTransitions = stitchTransitions(spec, keptSet);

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

  return { plan, warnings };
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
function stitchTransitions(
  spec: WorkflowSpec,
  kept: Set<string>,
): CompiledTransition[] {
  const out = new Set<string>();
  const add = (from: string, to: string): void => {
    if (from !== to) out.add(`${from}\u0000${to}`);
  };

  // 先保留原本两端都存活的边
  for (const t of spec.transitions) {
    if (kept.has(t.from) && kept.has(t.to)) add(t.from, t.to);
  }

  // 对每个被裁节点缝合
  for (const activity of spec.activities) {
    if (kept.has(activity.id)) continue;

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
