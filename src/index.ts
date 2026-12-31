/**
 * claw-workflow — 模块入口
 *
 * 导出 F1 的公共 API：编译、校验、规范化哈希、持久化端口。
 *
 * 本仓库当前选择「TypeScript 直消费」：Node 24 原生剥离类型，
 * 不产出构建产物（tsconfig 的 noEmit: true）。这与 claw-obs、claw-eva
 * 和 claw-rl 的消费方式一致。
 *
 * 若将来需要编译产物（例如发布为 npm 包），加一个 build step 是正常变更 ——
 * 这个限制来自当前选择，不是反向的。
 */

export const PROJECT = 'claw-workflow';
export const VERSION = '0.1.0';

/** 交付形态仍是开放的：库 / CLI / 服务 / 插件都可能。 */
export const DELIVERY_SHAPE = 'undecided';

// ── 定义层 ───────────────────────────────────────────────────
export type {
  ActivityCapabilities,
  ActivitySpec,
  BypassContract,
  EffectKind,
  EnforcementPoint,
  EvidenceKind,
  EvidenceRequirement,
  ExecutorKind,
  FulfillmentAlternative,
  Obligation,
  ObligationKind,
  ObligationSource,
  PredicateRef,
  ReconciliationConfig,
  TransitionSpec,
  VerifiedNoOpRegistration,
  WorkflowLimits,
  WorkflowSpec,
} from './types/spec.ts';

export type {
  ActivityDisposition,
  ProfileSelector,
  WorkflowProfile,
} from './types/profile.ts';

export type {
  CompiledActivity,
  CompiledTransition,
  CompositeObligations,
  EffectivePlanContent,
  EffectiveWorkflowPlan,
  OmissionRecord,
  RuleId,
  ValidationResult,
  Violation,
} from './types/plan.ts';

// ── 编译器 ───────────────────────────────────────────────────
export { compile, composeObligations, COMPILER_VERSION } from './compile/compile.ts';
export type {
  CompileInput,
  CompileResult,
  StitchFailure,
  StitchFailureCode,
  StitchOptions,
  StitchVerdict,
  TransitionRewriteEvidence,
} from './compile/compile.ts';
export { canStitchTransparently } from './compile/compile.ts';

// 透明 No-op 注册表（复验 P0-1 的信任锚）
export {
  InMemoryBypassRegistry,
  BYPASS_REWRITE_RULE_ID,
  BYPASS_REWRITE_RULE_VERSION,
  activitySpecDigest,
  declaresOutputs,
  findGuardedIncidentEdge,
  verifyBypass,
} from './compile/bypass.ts';
export type {
  BypassAcceptance,
  BypassAuthority,
  BypassRejection,
  BypassRejectionCode,
  BypassRegistry,
  BypassVerdict,
} from './compile/bypass.ts';

export { enumeratePaths, enumeratePathsDetailed, reachableActivities } from './compile/paths.ts';
export type { PathEnumeration } from './compile/paths.ts';

export { canonicalize, hashContent, CANONICAL_SPEC } from './compile/canonical.ts';

// ── 校验器 ───────────────────────────────────────────────────
export { validateAndCompile } from './validate/index.ts';
export type { ValidateAndCompileResult } from './validate/index.ts';

export { checkK1 } from './validate/k1.ts';
export { checkK2 } from './validate/k2.ts';
export { checkK3 } from './validate/k3.ts';
export type { K3Input } from './validate/k3.ts';

export { checkE1, checkCapabilities, checkSelector } from './validate/rules.ts';

// ── 持久化端口 ───────────────────────────────────────────────
export { MemoryPersistencePort, recoverPlan } from './state/memory.ts';
export type { MemoryPortOptions, RecoveryAction } from './state/memory.ts';

export type {
  ActivityAttempt,
  ActivityAttemptOutcome,
  CommandStatus,
  CommitResult,
  CommitTransitionInput,
  WorkflowCommand,
  WorkflowDomainEvent,
  WorkflowPersistencePort,
  WorkflowEvaluationRequest,
  WorkflowRunSnapshot,
  WorkflowRunState,
} from './state/types.ts';

export { RevisionConflictError, RunNotFoundError } from './state/types.ts';

/**
 * 自述。返回真实状态，不夸大。
 *
 * 「capabilities」列出的是**已实现**的部分；F2 的 SQLite 后端、F3 的
 * Shadow、F4 的第二领域消费都还没有，所以不出现在这里。
 */
export function describe(): {
  project: string;
  version: string;
  deliveryShape: string;
  stage: string;
  capabilities: string[];
  notYetClaimed: string[];
} {
  return {
    project: PROJECT,
    version: VERSION,
    deliveryShape: DELIVERY_SHAPE,
    stage: 'F1 kernel MVP implemented; formal acceptance deferred',
    capabilities: [
      'spec + profile compilation; trim stitching only for registered transparent no-ops',
      'K-1 obligation preservation',
      'K-2 fulfillment coverage (path-based)',
      'K-3 safe profile transformation',
      'deterministic content hashing (versioned internal canonicalization)',
      'structure rules E1 / E6a / E6c / E21 / E22 / E35',
      'persistence port with CAS and recovery classification (in-memory)',
    ],
    notYetClaimed: [
      'dataflow analysis — cannot prove an activity output is unused by downstream',
      'SQLite backend and crash-recovery evidence',
      'real claw-gov integration against host PEP',
      'shadow execution with zero side-effect proof',
      'classification constraints E16-E18',
      'runtime rules E24 / E29 / E30-E36',
      'predicate registry beyond a one-schema stub',
    ],
  };
}
