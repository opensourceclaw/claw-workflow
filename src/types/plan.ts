/**
 * F1 类型定义 — 有效执行计划
 *
 * 第三轮 C1 要求：内容部分（进 Hash）与审计部分（不进 Hash）必须分开。
 * 第四轮要求：createdAt 等易变字段不得进内容 Hash。
 */

import type {
  ActivityCapabilities,
  EffectKind,
  ExecutorKind,
  Obligation,
  ObligationSource,
} from './spec.ts';

export interface CompiledActivity {
  activityId: string;
  executor: ExecutorKind;
  effectKind: EffectKind;
  capabilities?: ActivityCapabilities;
  /** 该活动承载的义务 id（K-2 的引用完整性依据）。 */
  obligationIds: string[];
}

export interface CompiledTransition {
  from: string;
  to: string;
}

/** 被裁剪的记录（Edith C5：必须定义，且不得含易变字段）。 */
export interface OmissionRecord {
  activityId: string;
  disposition: 'NOT_APPLICABLE' | 'OMITTED_BY_PROFILE';
  rationaleRef: string;
  approvedBy: string;
}

/**
 * 四源义务合成（第三轮 C1 / 第四轮 E19 重写）。
 * 注意：必须是四源并集，不是三源（我曾在 r7 里退回三源，被 Friday 抓到）。
 */
export interface CompositeObligations {
  bySource: {
    spec: Obligation[];
    host: Obligation[];
    regulatory: Obligation[];
    profileAdditional: Obligation[];
  };
  /** 按 id 去重后的并集。 */
  composite: Obligation[];
}

/** 内容部分 —— 只有它进 Hash。 */
export interface EffectivePlanContent {
  schemaVersion: '0.1.0';
  specRef: { id: string; version: string };
  profileRef: { id: string; version: string; selectorSchemaRef: string };
  activities: CompiledActivity[];
  transitions: CompiledTransition[];
  entry: string;
  exit: string[];
  obligations: CompositeObligations;
  omissions: OmissionRecord[];
  compilerVersion: string;
}

export interface EffectiveWorkflowPlan {
  content: EffectivePlanContent;
  /** 内容指纹。只由 content 计算，见 compile/canonical.ts。 */
  contentHash: string;
  /** 审计字段 —— 不进 Hash。 */
  createdAt: string;
  compiledBy: string;
}

// ─────────────────────────────────────────────────────────────
// 校验结果
// ─────────────────────────────────────────────────────────────

export type RuleId =
  | 'E1'    // 结构完整性
  | 'E6a'   // 无能力不得声明外部副作用
  | 'E6c'   // 声明纯计算不得有写能力
  | 'E11'   // REQUIRED 不可裁
  | 'E16'   // classification 约束（F1 暂不实现）
  | 'E21'   // selector.attributes 过 schema
  | 'E22'   // namespace 不得为 core
  | 'E29'   // 图完整性细化（co-reachability + 出口终端性，P-1/P-2a/P-2b；
            //        P-1 是 E1 EXIT_UNREACHABLE 的反向对偶——按 Vision 2027-01-02
            //        时机关切暂挂 E29，见 rule-registry.ts 的 criterion）
  | 'E35'   // 外部副作用必须有核对配置
  | 'K-1'   // 义务保持
  | 'K-2'   // 履行覆盖
  | 'K-3';  // 安全剖面变换

export interface Violation {
  rule: RuleId;
  code: string;
  message: string;
  activityId?: string;
  obligationId?: string;
  /** K-2 专用：未覆盖的路径。 */
  uncoveredPath?: string[];
  /** K-3 专用：违反的检查点。 */
  enforcementPoint?: string;
}

export interface ValidationResult {
  ok: boolean;
  violations: Violation[];
}
