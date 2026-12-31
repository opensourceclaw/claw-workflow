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
    outcome: Record<string, unknown>;
  }): Promise<void>;
  /** F2 新增：从持久化层恢复一个 run 的完整快照（崩溃恢复用）。 */
  recover(runId: string): Promise<WorkflowRunSnapshot | undefined>;
}
