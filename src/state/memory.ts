/**
 * 内存实现 —— 用于测试 Port 契约本身
 *
 * 目的：在接真实 claw-graph 之前，先证明契约正确。
 * 特别要证明：CAS、单事务原子性、恢复分类三件事的语义。
 */

import {
  RevisionConflictError,
  RunNotFoundError,
  type ActivityAttemptOutcome,
  type CommitResult,
  type CommitTransitionInput,
  type WorkflowCommand,
  type WorkflowDomainEvent,
  type WorkflowPersistencePort,
  type WorkflowRunSnapshot,
  type WorkflowRunState,
} from './types.ts';

interface StoredRun {
  runId: string;
  revision: number;
  state: WorkflowRunState;
  effectivePlanHash: string;
  commands: WorkflowCommand[];
  events: WorkflowDomainEvent[];
  updatedAt: string;
  attempts: Array<{ attemptId: string; outcome: ActivityAttemptOutcome }>;
}

export interface MemoryPortOptions {
  /** 注入时钟，保证测试确定性（E-4 要求 mapper 纯函数，这里同理）。 */
  now?: () => string;
}

export class MemoryPersistencePort implements WorkflowPersistencePort {
  private readonly runs = new Map<string, StoredRun>();
  private readonly now: () => string;

  constructor(opts: MemoryPortOptions = {}) {
    this.now = opts.now ?? (() => new Date().toISOString());
  }

  /** 测试辅助：创建一个初始 run。 */
  async createRun(
    runId: string,
    effectivePlanHash: string,
    state: WorkflowRunState = 'CREATED',
  ): Promise<void> {
    if (this.runs.has(runId)) {
      throw new Error(`run already exists: ${runId}`);
    }
    this.runs.set(runId, {
      runId,
      revision: 0,
      state,
      effectivePlanHash,
      commands: [],
      events: [],
      updatedAt: this.now(),
      attempts: [],
    });
  }

  async loadRun(runId: string): Promise<WorkflowRunSnapshot> {
    return this.snapshot(runId);
  }

  /**
   * GP-1 + GP-2：单事务写状态/事件/命令，CAS 冲突即拒绝。
   *
   * 内存实现里"单事务"体现为：先做全部校验，再一次性写入。
   * 任何校验失败都不留下部分写入。
   */
  async commitTransition(input: CommitTransitionInput): Promise<CommitResult> {
    const run = this.runs.get(input.runId);
    if (run === undefined) throw new RunNotFoundError(input.runId);

    // GP-2：CAS
    if (run.revision !== input.expectedRevision) {
      throw new RevisionConflictError(
        input.runId,
        input.expectedRevision,
        run.revision,
      );
    }

    // 先构造新值（全部成功才写入 —— 模拟事务原子性）
    const nextRevision = run.revision + 1;
    const nextCommands = [...run.commands, ...input.pendingCommands];
    const nextEvents = [...run.events, ...input.events];

    // 写入
    run.revision = nextRevision;
    run.state = input.nextState;
    run.commands = nextCommands;
    run.events = nextEvents;
    run.updatedAt = this.now();

    return { revision: nextRevision };
  }

  /**
   * GP-3：列出待命令。
   *
   * ⚠️ 注意：这里返回的是"需要分类"的命令，不是"可以直接重放"的命令。
   * 调用方必须按 status 分类（见 recoverPlan）。
   */
  async listPendingCommands(runId: string): Promise<WorkflowCommand[]> {
    const run = this.runs.get(runId);
    if (run === undefined) throw new RunNotFoundError(runId);
    return run.commands.filter(
      (c) => c.status === 'PENDING' || c.status === 'IN_FLIGHT' || c.status === 'UNKNOWN_OUTCOME',
    );
  }

  async recordAttemptResult(result: {
    runId: string;
    attemptId: string;
    outcome: ActivityAttemptOutcome;
  }): Promise<void> {
    const run = this.runs.get(result.runId);
    if (run === undefined) throw new RunNotFoundError(result.runId);
    run.attempts.push({ attemptId: result.attemptId, outcome: result.outcome });
  }

  async recover(runId: string): Promise<WorkflowRunSnapshot | undefined> {
    const run = this.runs.get(runId);
    if (run === undefined) return undefined;
    return this.snapshot(runId);
  }

  /** 测试辅助：直接读 attempts。 */
  attemptsOf(runId: string): Array<{ attemptId: string; outcome: ActivityAttemptOutcome }> {
    return this.runs.get(runId)?.attempts ?? [];
  }

  private snapshot(runId: string): WorkflowRunSnapshot {
    const run = this.runs.get(runId);
    if (run === undefined) throw new RunNotFoundError(runId);
    return {
      runId: run.runId,
      revision: run.revision,
      state: run.state,
      effectivePlanHash: run.effectivePlanHash,
      commands: [...run.commands],
      events: [...run.events],
      updatedAt: run.updatedAt,
    };
  }
}

// ─────────────────────────────────────────────────────────────
// 恢复决策 —— GP-3 的核心，ChatGPT 纠正我这部分
// ─────────────────────────────────────────────────────────────

export type RecoveryAction =
  | {
      kind: 'DISPATCH_AFTER_AUTH';
      command: WorkflowCommand;
      /** 派发前必须在宿主工具边界重新校验主体/资源/工具/参数。 */
      requiresHostPepCheck: true;
    }
  | { kind: 'RECONCILE'; command: WorkflowCommand; reason: string }
  | {
      kind: 'EVALUATE_RETRY_POLICY';
      command: WorkflowCommand;
      reason: string;
      /** 重试前必须评估的项目，缺一项都不得重试。 */
      requiredChecks: Array<'idempotency' | 'retryBudget' | 'backoff' | 'liveAuthorization'>;
    }
  | { kind: 'WAIT'; command: WorkflowCommand; reason: string }
  | { kind: 'BLOCK'; command: WorkflowCommand; reason: string }
  | { kind: 'ESCALATE'; command: WorkflowCommand; reason: string }
  | { kind: 'DO_NOT_REEXECUTE'; command: WorkflowCommand; reason: string };

export function recoverPlan(commands: WorkflowCommand[]): RecoveryAction[] {
  return commands.map((command): RecoveryAction => {
    switch (command.status) {
      case 'PENDING':
        // 即使确定未派发，派发前也必须在宿主工具边界重新授权。
        // 理由：授权可能已过期、权限可能已收紧、资源可能已变。
        // 注意："PENDING" 只有在"先标记再执行"的协议下才可信；
        // 若实现允许先调工具再标记，PENDING 不等于未执行。
        return {
          kind: 'DISPATCH_AFTER_AUTH',
          command,
          requiresHostPepCheck: true,
        };

      case 'IN_FLIGHT':
        // 已发出但结果未知 —— 必须核对，不得凭超时认定失败。
        return {
          kind: 'RECONCILE',
          command,
          reason: '命令已发出但结果未知，必须核对外部事实',
        };

      case 'SUCCEEDED':
        return {
          kind: 'DO_NOT_REEXECUTE',
          command,
          reason: '已确认成功，重新执行会造成重复副作用',
        };

      case 'FAILED_CONFIRMED':
        // ⚠️ 评审纠正：确认失败不等于允许直接重试。
        // 必须先评估幂等性、重试预算、退避策略与实时权限。
        return {
          kind: 'EVALUATE_RETRY_POLICY',
          command,
          reason: '事实已确认失败 —— 是否再试取决于策略，不是默认重试',
          requiredChecks: ['idempotency', 'retryBudget', 'backoff', 'liveAuthorization'],
        };

      case 'UNKNOWN_OUTCOME':
        // ⚠️ 评审纠正：应优先核对，而不是直接升级。
        // 只有核对无法确认、或策略超限时才升级。
        return {
          kind: 'RECONCILE',
          command,
          reason:
            '结果未知 —— 若外部系统提供可靠查询能力应优先核对；' +
            '无法确认或策略超限时再升级人工。禁止自动重试。',
        };

      case 'ABANDONED':
        // ⚠️ 评审纠正：ABANDONED 是业务处置状态，不是外部操作事实。
        // 不得从"放弃处理"推断"操作从未执行"。
        return {
          kind: 'BLOCK',
          command,
          reason:
            '已行政放弃 —— 这是处置状态而非操作事实，' +
            '不能据此推断副作用未发生；需人工确认外部状态',
        };
    }
  });
}
