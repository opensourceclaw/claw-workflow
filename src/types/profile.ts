/**
 * F1 类型定义 — Profile 层
 *
 * 关键约束（第三轮 C1）：Profile 的选择条件必须领域无关。
 * DevClaw 的 taskShape / riskLevel / coverage 属于宿主 schema，不写死在 Core。
 */

import type { Obligation } from './spec.ts';

export interface ProfileSelector {
  /** 宿主命名空间，如 'devclaw' / 'workclaw'。不得为 'core'（E22）。 */
  namespace: string;
  /** 宿主提供的属性 schema 引用。 */
  schemaRef: string;
  /** 属性袋，按 schemaRef 校验（E21）。 */
  attributes: Record<string, unknown>;
}

/** 活动的处置（设计时，不是运行时状态）。 */
export type ActivityDisposition =
  | { activityId: string; kind: 'REQUIRED' }
  | { activityId: string; kind: 'OPTIONAL' }
  | {
      activityId: string;
      kind: 'NOT_APPLICABLE';
      rationaleRef: string;
      approvedBy: string;
    }
  | {
      activityId: string;
      kind: 'OMITTED_BY_PROFILE';
      rationaleRef: string;
      approvedBy: string;
    };

export interface WorkflowProfile {
  schemaVersion: '0.1.0';
  id: string;
  version: string;
  specRef: { id: string; version: string };
  selector: ProfileSelector;
  disposition: ActivityDisposition[];
  /**
   * Profile 可追加的义务。K-1：只能增加，不能删除或降低。
   * 注意（第四轮指出的类型错误）：这里是结构化义务，不是 string[]。
   */
  additionalObligations: Obligation[];
  approvedBy: string;
  approvedAt: string;
  rationaleRef: string;
}
