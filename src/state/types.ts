/**
 * WorkflowPersistencePort —— 持久化端口的契约
 *
 * 来源：ChatGPT v2 评审的建议（§5.3），我原方案完全没有这一层。
 *
 * 核心边界（必须记住）：
 *   图存储提供「持久保存数据」，不自动提供「持久执行语义」。
 *   必须处理两个崩溃窗口：
 *     ① 提交状态后、执行前崩溃  → 命令已记录但未派发
 *     ② 执行后、回写前崩溃      → 副作用已发生但状态未更新
 *
 * 因此 commitTransition 必须：
 *   - 单事务写 状态 + 事件 + 待命令（GP-1）
 *   - CAS 冲突即拒绝（GP-2）
 *   - 恢复时先分类再决定，不能无脑重放（GP-3，ChatGPT 纠正我的版本）
 */

/** Run 的生命周期状态（F1 已定义 12 个，F2 沿用）。 */
export type WorkflowRunState =
  | 'CREATED'
  | 'VALIDATED'
  | 'READY'
  | 'RUNNING'
  | 'WAITING_INPUT'
  | 'WAITING_APPROVAL'
  | 'WAITING_RECONCILIATION'
  | 'RETRY_PENDING'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'CANCELLED'
  | 'REJECTED';

/**
 * 待派发命令的状态 —— 这是 GP-3 的核心。
 *
 * ChatGPT 的纠正：不能"先重放"，必须先分类：
 *   PENDING 且能证明未派发 → 检查授权后派发
 *   IN_FLIGHT 且结果可能已产生 → 核对，不能凭超时认定失败
 *   SUCCEEDED → 不重新执行
 *   FAILED_CONFIRMED → 按批准的重试政策
 *   UNKNOWN_OUTCOME → 不自动重试，进 Reconciliation
 */
export type CommandStatus =
  | 'PENDING'
  | 'IN_FLIGHT'
  | 'SUCCEEDED'
  | 'FAILED_CONFIRMED'
  | 'UNKNOWN_OUTCOME'
  | 'ABANDONED';

export interface WorkflowCommand {
  commandId: string;
  runId: string;
  activityId: string;
  /** 派发幂等键 —— 外部系统用它去重。 */
  idempotencyKey: string;
  status: CommandStatus;
  /** 该命令依赖的义务（供执行前授权检查）。 */
  obligationIds: string[];
  createdAt: string;
  /**
   * 若为 IN_FLIGHT 或 UNKNOWN_OUTCOME，核对时的引用。
   * 没有它就无法判断副作用是否已发生。
   */
  reconciliationRef?: string;
}

export interface WorkflowDomainEvent {
  eventId: string;
  runId: string;
  kind: string;
  at: string;
  payload: Record<string, unknown>;
}

export interface WorkflowRunSnapshot {
  runId: string;
  /** CAS 版本号。每次成功的 commitTransition 递增。 */
  revision: number;
  state: WorkflowRunState;
  /** 冻结的有效计划指纹。 */
  effectivePlanHash: string;
  commands: WorkflowCommand[];
  events: WorkflowDomainEvent[];
  updatedAt: string;
}

export interface CommitTransitionInput {
  runId: string;
  /** CAS：必须等于当前 revision，否则拒绝（GP-2）。 */
  expectedRevision: number;
  nextState: WorkflowRunState;
  events: WorkflowDomainEvent[];
  pendingCommands: WorkflowCommand[];
}

export interface CommitResult {
  revision: number;
}

/**
 * CAS 冲突 —— 并发写入被拒绝。
 *
 * 注意：Node 的 strip-only 模式不支持 TS 参数属性（constructor(readonly x)），
 * 所以这里显式声明字段并赋值。这是 Node 24 原生跑 TS 的一个真实限制。
 */
export class RevisionConflictError extends Error {
  readonly runId: string;
  readonly expected: number;
  readonly actual: number;

  constructor(runId: string, expected: number, actual: number) {
    super(
      `revision conflict on run ${runId}: expected ${expected}, actual ${actual}`,
    );
    this.name = 'RevisionConflictError';
    this.runId = runId;
    this.expected = expected;
    this.actual = actual;
  }
}

export class RunNotFoundError extends Error {
  readonly runId: string;

  constructor(runId: string) {
    super(`run not found: ${runId}`);
    this.name = 'RunNotFoundError';
    this.runId = runId;
  }
}

export interface WorkflowPersistencePort {
  loadRun(runId: string): Promise<WorkflowRunSnapshot>;
  commitTransition(input: CommitTransitionInput): Promise<CommitResult>;
  listPendingCommands(runId: string): Promise<WorkflowCommand[]>;
  recordAttemptResult(result: {
    runId: string;
    attemptId: string;
    outcome: ActivityAttemptOutcome;
  }): Promise<void>;
  /** F2 新增：从持久化层恢复一个 run 的完整快照（崩溃恢复用）。 */
  recover(runId: string): Promise<WorkflowRunSnapshot | undefined>;
}

// ─────────────────────────────────────────────────────────────
// 活动尝试结果（复验 D-5：「EvaluationHandoff 的 constituent 类型来源」）
// ─────────────────────────────────────────────────────────────

/**
 * 一次活动尝试的结局分类。
 *
 * ⚠️ 为什么要单独定义这个 union：
 *
 * 计划 §3.4 曾经写了一个 `toEvaluationResult(attempt)` 的 mapper，形如
 * `attempt.outcome.kind === 'succeeded' ? 'pass' : …`。但代码里**从来没有**
 * 这个类型 —— `recordAttemptResult` 的 `outcome` 是 `Record<string, unknown>`。
 * 也就是说那份 mapper 是**对着不存在的类型写的伪代码**。
 * 这正是 Friday D-5 说的「EvaluationHandoff 的 constituent 类型来源」缺失。
 *
 * 现在把输入端补齐：结局是 kernel 自有的事实分类，**不含任何 verdict 语义**
 * （verdict 归 eva，见 §3.4 E-1/E-2）。
 *
 * `unknown_outcome` 是「没有信号」，不是「失败」——
 * 它必须在映射时与 `failed` 区分开，否则一次超时会被当成一次负评。
 */
export type ActivityAttemptOutcome =
  | { kind: 'succeeded'; detail?: Record<string, unknown> }
  | { kind: 'failed'; detail?: Record<string, unknown>; reasonRef?: string }
  | {
      kind: 'unknown_outcome';
      detail?: Record<string, unknown>;
      /** 为什么无法判定（超时/连接中断/宿主未回执…）。 */
      uncertaintyRef?: string;
    };

/**
 * 证据引用（B-6 / Vision Q1 GAP-1 选 A：计划 §3.5 的形状，2027-01-02 补全）。
 *
 * ⚠️ 修正一个历史事实（Vision M-1）：此接口**此前从未存在**——两个消费字段
 * 一直是扁平的 `readonly string[]`，计划 §3.5 的 L-2/L-3 约束只存在于文档层。
 * 「注释引用了一个不存在的类型」正是声明与实现脱节的形态。现在类型落地。
 *
 * 约束（计划 §3.5；运行时/宿主职责，非本类型可强制）：
 *   - L-1 kernel 不存证据本体，只存引用
 *   - L-2 `ref` 必须能被宿主解析器解析（不可解析即校验失败）
 *   - L-3 Shadow 模式使用独立命名空间前缀，不指向权威 Ledger
 *   - L-4 我们不定义 Ledger 的 API —— 它是宿主的
 */
export interface EvidenceRef {
  kind: 'artifact' | 'trace' | 'approval' | 'metric';
  /** 可解析的标识；解析器由宿主提供。 */
  ref: string;
  /** 引用内容的 sha256。 */
  hash: string;
  /** 供 claw-graph 做谱系关联。 */
  correlationId?: string;
}

/** 内核视角的一次尝试记录（输入端；输出端类型归 eva，不自造）。 */
export interface ActivityAttempt {
  attemptId: string;
  activityId: string;
  outcome: ActivityAttemptOutcome;
  /** 该尝试产生的证据引用（形状：EvidenceRef，计划 §3.5；B-6 起强类型）。 */
  evidenceRefs: readonly EvidenceRef[];
}

/**
 * 向评估方发起求值的**请求**（kernel 拥有的类型）。
 *
 * ⚠️ 这是最终复验 §7 的更正：我原先由「不能冒用 eva 的 `EvaluationResult`」
 * 错误地推出「EvaluationHandoff 不存在也不该存在」。
 *
 * 正确的边界是三分：
 *   - **结果** `EvaluationResult` —— eva 拥有，kernel 不复制、不映射、不扩展
 *   - **请求** `WorkflowEvaluationRequest`（本类型） —— kernel 拥有
 *   - 含糊的「EvaluationHandoff」 —— 这个名字不成立，它没区分请求与结果
 *
 * 即：「不能产出 eva 的结果」≠「不能向 eva 发起请求」。
 *
 * 本类型**不宣称**自己是评估结果，也不进 eva 的封闭 `source` 枚举。
 * 具体转换交给 `src/adapters/eva/`。
 */
export interface WorkflowEvaluationRequest {
  runId: string;
  /** 冻结的有效计划指纹 —— 评估必须对着同一个 plan，不能对着「最新版」。 */
  effectivePlanHash: string;
  activityAttempts: readonly ActivityAttempt[];
  /** 与 attempt 关联或独立的证据引用（形状：EvidenceRef，计划 §3.5；B-6 起强类型）。 */
  evidenceRefs: readonly EvidenceRef[];
  /**
   * 尚未确定结果的操作引用（UNKNOWN_OUTCOME 之类）。
   *
   * 显式列出它们，是为了让评估方知道「有哪些事实还不确定」，
   * 而不是让 kernel 用默认值把它们当成完成。
   */
  unresolvedOperationRefs: readonly string[];
}
