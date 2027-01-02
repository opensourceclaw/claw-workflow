/**
 * F1 类型定义 — 定义层（What）
 *
 * 对应计划 §2.2 第 1 层：WorkflowSpec / WorkflowProfile / EffectiveWorkflowPlan
 */

/** 活动的执行方式。用于能力判定，不用于"是否 LLM"判定（E6 重设）。 */
export type ExecutorKind = 'llm_agent' | 'deterministic';

/** 活动声明的效果性质。K-3/E6c 用它判断声明与能力是否矛盾。 */
export type EffectKind =
  | 'pure_computation'
  | 'workspace_write'
  | 'external_side_effect';

/**
 * 活动的实际能力。E6a/E6c 的判据。
 *
 * 关键：这些字段必须显式声明（Karen CT-5 —— 省略 capability 块
 * 会让 E6a/E6c 静默失效，所以 ActivitySpec.capabilities 对
 * external_side_effect 是必填的）。
 */
export interface ActivityCapabilities {
  canWriteFilesystem: boolean;
  canAccessNetwork: boolean;
  canInvokeExternalTools: boolean;
  canModifyRepo: boolean;
  canDeploy: boolean;
}

export interface ActivitySpec {
  id: string;
  executor: ExecutorKind;
  effectKind: EffectKind;
  /** external_side_effect 必填；其余可选（见 validate/rules E6a）。 */
  capabilities?: ActivityCapabilities;
  /**
   * 核对配置（E35）：外部副作用必须声明如何核对。
   * 静态可校验的部分；运行时的 reconciliationInstance 不在此。
   */
  reconciliationConfig?: ReconciliationConfig;
  /**
   * 该活动产出的、下游可引用的输出名（复验 P0-1 反例 A 的类型载体）。
   *
   * 只要声明了任何输出，该活动就**不可能**被证明为语义透明 ——
   * 删掉它会让下游失去输入。所以有 outputs 的活动一律不可自动缝合。
   *
   * ⚠️ 注意：反向不成立。「没声明 outputs」**不等于**「没有输出」。
   * 所以省缺 outputs 只是必要条件的必要条件，不是允许缝合的充分条件，
   * 真正的信任锚是 `bypassContract` 的注册表验证（见下）。
   */
  outputs?: string[];
  /**
   * 宿主侧执行实现引用（可选）。
   *
   * F1 的执行对象就是 ActivitySpec 本身，所以通常不需要；
   * 当宿主把执行逻辑放在独立 handler 里时，用它把注册绑定到具体实现版本。
   * 与注册记录的 `handlerRef` 不一致 → 视为过期注册。
   */
  handlerRef?: string;
  /**
   * 透明 No-op 验证契约（复验 P0-1 的最小修复）。
   *
   * 关键设计：**这些不是作者声明即可信的自我认证**。
   * 契约只携带一个 `registrationRef`，编译期必须用注入的
   * `BypassRegistry` 把它解析成一条已核验的注册记录，
   * 并重新检查该记录里的三张空表（消费输出/状态效果/Guard 依赖）。
   * 解析不到 → Fail Closed，不允许缝合。
   */
  bypassContract?: BypassContract;
}

/**
 * 透明 No-op 的声明（不含任何「空数组即透明」的可伪造断言）。
 * 空表事实由注册表持有并在编译期复核。
 */
export interface BypassContract {
  kind: 'transparent_noop';
  /** 必须能被 BypassRegistry 解析为一条已核验注册记录。 */
  registrationRef: string;
}

/**
 * 注册表里的一条已核验 No-op 记录。
 *
 * 三张表必须为空，且编译期会再查一遍 —— 不信任注册表的自报。
 *
 * ── 版本与信任绑定（最终复验 §4.2/§4.3 要求）──
 *
 * 复验反例：Activity X 最初是 `noop-handler@1.0`（无输出），注册后
 * 实现被换成 `compute-risk-score@2.0`（产出 riskScore），**但 id 没变**。
 * 只按 activityId 匹配就会拿旧记录批准新实现。
 *
 * ⇒ 因此记录必须绑定到「被审核的那个具体定义」与「有权发布它的主体」：
 *   `specDigest` 钉住活动定义；`issuerRef` 钉住发布主体；
 *   `rewriteRuleId/Version` 钉住这条注册授权的是哪一种变换；
 *   `verificationEvidenceRef` 指向审核证据。
 *
 * ⚠️ F1 的能力边界：这些是**结构性绑定**，不是密码学证明。
 * kernel 能保证「记录与当前输入一致」，不能保证「记录本身是真的」——
 * 后者依赖宿主只注入自己控制的注册表（见 BypassAuthority）。
 */
export interface VerifiedNoOpRegistration {
  registrationRef: string;
  /** 必须与被裁活动 id 一致（防止把 A 的注册借给 B 用）。 */
  activityId: string;
  kind: 'transparent_noop';
  /** 该活动读了下游哪些输出 —— 必须为空。 */
  consumedOutputRefs: readonly string[];
  /** 该活动产生了哪些状态效果 —— 必须为空。 */
  requiredStateEffects: readonly string[];
  /** 该活动的判定被哪些 Guard 依赖 —— 必须为空。 */
  guardDependencies: readonly string[];

  /**
   * 被审核的 ActivitySpec 的内容指纹（`hashContent(activitySpec)`）。
   *
   * 活动定义一改（outputs、capabilities、effectKind…），摘要就变，
   * 旧注册立刻失效 —— 这就是「过期注册」的拦截点。
   */
  specDigest: string;
  /**
   * 宿主侧执行实现引用（当宿主有独立 handler 代码时才需要）。
   * F1 的执行对象就是 ActivitySpec 本身，所以此项可选；
   * 一旦提供，必须与编译输入里活动声明的 `handlerRef` 一致。
   */
  handlerRef?: string;
  /** 该注册授权的变换规则（必须与编译器的规则一致）。 */
  rewriteRuleId: string;
  rewriteRuleVersion: string;
  /** 指向可信审核记录/测试证据。不得为空。 */
  verificationEvidenceRef: string;
  /**
   * 发布该注册的主体。必须落在宿主声明的 trustedIssuers 里。
   * 不是自由填写的身份字符串 —— 见 BypassAuthority。
   */
  issuerRef: string;

  contractVersion: string;
  verifiedAt: string;
  verifiedBy: string;
}

export interface ReconciliationConfig {
  requiresReconciliation: boolean;
  reconciliationStrategyRef: string;
  maxObservationWindow: string;
  escalationPolicyRef: string;
}

export interface TransitionSpec {
  from: string;
  to: string;
  /**
   * 条件边的判定谓词（复验 P0-1 反例 B 的类型载体）。
   *
   * 缺省 = 无条件边。
   *
   * 原实现没有这个字段，于是「1:1 节点但出边带条件」这种结构
   * **在类型系统里根本表达不出来**，也就无从校验 —— 这正是 P0-1 的根因之一。
   * 带 Guard 的入边或出边一旦被缝合，条件语义会丢失（变成无条件边），
   * 所以只要任一端带 Guard，该活动一律不可自动缝合。
   */
  guardRef?: PredicateRef;
}

export interface WorkflowLimits {
  /** 循环上界。路径枚举的深度剪枝依据（F0 发现：这是它的唯一用途）。 */
  maxTransitions: number;
}

export interface WorkflowSpec {
  schemaVersion: '0.1.0';
  id: string;
  version: string;
  activities: ActivitySpec[];
  transitions: TransitionSpec[];
  entry: string;
  exit: string[];
  limits: WorkflowLimits;
  /**
   * spec 级强制义务（K-1 的 spec 源）。
   * 第四轮指出我漏了这一源：composite 必须是四源并集。
   */
  obligations?: Obligation[];
  /**
   * 无 decision advice 时使用（FT-5：由 spec 显式声明，不由 kernel 猜"最保守"
   * —— 该词无全序定义）。
   *
   * **必填**（B-5，Vision 裁定 2027-01-02：「计划正确，代码错误」）：
   * kernel 入口（validateAndCompile）对缺失/空值抛 KernelError('NO_DEFAULT_PROFILE')。
   * 此举不改变任何运行态分支逻辑（F1 不消费本字段），只收紧契约：
   * spec 必须显式声明默认剖面。
   */
  defaultProfileId: string;
}

// ─────────────────────────────────────────────────────────────
// 义务（K-1/K-2/K-3 的载体）
// ─────────────────────────────────────────────────────────────

export type ObligationKind =
  | 'authorization_required'
  | 'minimum_acceptance'
  | 'evidence_continuity'
  | 'independent_verification';

export type ObligationSource = 'spec' | 'host' | 'regulatory' | 'profile_additional';

/**
 * 谓词引用。ChatGPT Q1 的裁定：F1 不造通用 Predicate DSL，
 * 用具名、版本固定、可注册的引用。
 *
 * phase='runtime' 的谓词在编译期不可判定 —— 必须转为运行时强制，
 * 且不得视为"已满足"（fail closed）。
 */
export interface PredicateRef {
  id: string;
  version: string;
  phase: 'compile' | 'runtime';
}

/** 义务必须在何时已被履行（ChatGPT 补充的概念，我原先没有）。 */
export type EnforcementPoint =
  | { kind: 'before_activity'; activityId: string }
  | { kind: 'before_run_success' };

export type EvidenceKind = 'artifact' | 'trace' | 'approval' | 'metric';

export interface EvidenceRequirement {
  kind: EvidenceKind;
  /** 证据校验器引用；不可解析即校验失败（L-2 同类）。 */
  validatorRef: string;
}

/**
 * 一条获准的履行方案。
 *
 * Q1 裁定：同一义务的多个方案之间是 OR；方案内 allOfActivities 之间是 AND。
 */
export interface FulfillmentAlternative {
  id: string;
  /** 该方案要求必须出现的活动（AND）。空数组 = 零活动履行，见下方说明。 */
  allOfActivities: string[];
  orderConstraints?: Array<{ before: string; after: string }>;
  /** 该方案成立的前置条件。compile 相位可判；runtime 相位转运行时强制。 */
  guardRef?: PredicateRef;
  evidenceRequirements: EvidenceRequirement[];
  /**
   * 方案注册引用（Q1 裁定：取消"是否原始"决定获批的设计，
   * 原始与替代都需版本化注册记录）。
   */
  registrationRef: string;
}

export interface Obligation {
  id: string;
  kind: ObligationKind;
  source: ObligationSource;
  basisRef: string;
  /** 义务对哪些活动适用。缺省 = 全部可达活动。 */
  applicabilityRef?: PredicateRef;
  enforcementPoint: EnforcementPoint;
  /** OR：任一方案满足即可。 */
  anyOf: FulfillmentAlternative[];
}
