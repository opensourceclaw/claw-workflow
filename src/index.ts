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
/**
 * 运行时版本 —— 必须与 package.json 一致。
 *
 * ⚠️ 2027-01-02：此处曾长期停在 '0.1.0'，而 package.json 已到
 * '1.0.0-beta.1'。两个版本号各自演进、无人比对 —— 正是这个家族反复
 * 吃亏的「两处独立声明」形态。现在由 tests/describe-drift-lock.test.ts
 * 锁定（读 package.json 比对），再漂移即红。
 */
export const VERSION = '1.0.0-beta.1';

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

// B-10：规则登记表（唯一事实来源；条数机器复现由 tests/rule-registry.test.ts 锁定）
export { RULE_TABLE } from './validate/rule-registry.ts';
export type { RuleEntry, RuleLevel, RuleEnforcementPoint } from './validate/rule-registry.ts';

// describe() 需要本地绑定：`export { X } from` 只再导出，不引入标识符。
import { RULE_TABLE } from './validate/rule-registry.ts';

// B-5：kernel 入口契约错误（区别于校验违规 Violation——那是返回，这是抛出）
export { KernelError } from './types/errors.ts';

// ── 持久化端口 ───────────────────────────────────────────────
export { MemoryPersistencePort, recoverPlan } from './state/memory.ts';
export type { MemoryPortOptions, RecoveryAction } from './state/memory.ts';

export type {
  ActivityAttempt,
  ActivityAttemptOutcome,
  CommandStatus,
  CommitResult,
  CommitTransitionInput,
  EvidenceRef,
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
    stage: 'Beta.1: contract shapes and graph integrity closed; compilation, validation and persistence ports implemented; no execution engine',
    capabilities: [
      'spec + profile compilation; trim stitching only for registered transparent no-ops',
      'K-1 obligation preservation',
      'K-2 fulfillment coverage (path-based)',
      'K-3 safe profile transformation',
      'deterministic content hashing (versioned internal canonicalization)',
      // 规则清单从 RULE_TABLE 派生 —— 单一事实来源。
      // （code-review C-2 的 TODO 已兑现：此前硬编码，RULE_TABLE 变了这里不会变，
      //   无任何测试能抓到。现在派生 + drift lock 双重保证。）
      `structure and graph rules ${RULE_TABLE.map((r) => r.id).join(' / ')}`,
      'persistence port with CAS and recovery classification (in-memory)',
      'SQLite persistence port with cross-process CAS and crash recovery (optional peer better-sqlite3)',
    ],
    notYetClaimed: [
      'dataflow analysis — cannot prove an activity output is unused by downstream',
      'execution engine — no run(), no activity dispatch, no side effects',
      'real claw-gov integration against host PEP',
      'shadow execution with zero side-effect proof',
      'classification constraints E16-E18',
      'runtime rules E24 / E30-E36',
      'predicate registry beyond a one-schema stub',
    ],
  };
}
