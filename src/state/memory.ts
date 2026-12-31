/**
 * 内存实现 —— 用于测试 Port 契约本身
 *
 * 目的：在接真实 claw-graph 之前，先证明契约正确。
 * 特别要证明：CAS、单事务原子性、恢复分类三件事的语义。
 */

import {
  RevisionConflictError,
  RunNotFoundError,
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
  attempts: Array<{ attemptId: string; outcome: Record<string, unknown> }>;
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
    outcome: Record<string, unknown>;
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
  attemptsOf(runId: string): Array<{ attemptId: string; outcome: Record<string, unknown> }> {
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
  | { kind: 'DISPATCH'; command: WorkflowCommand; requiresAuthorizationCheck: true }
  | { kind: 'RECONCILE'; command: WorkflowCommand; reason: string }
  | { kind: 'DO_NOT_REEXECUTE'; command: WorkflowCommand; reason: string }
  | { kind: 'RETRY_PER_POLICY'; command: WorkflowCommand }
  | { kind: 'ESCALATE'; command: WorkflowCommand; reason: string };

/**
 * 恢复时对每条待命令决定下一步。
 *
 * 这是 ChatGPT 对我 GP-3 的纠正：我原来写"先重放全部待命令"，
 * 那会造成重复副作用。正确做法是按状态分类：
 *
 *   PENDING          → 派发前必须重新检查授权（时间可能已过）
 *   IN_FLIGHT        → 核对，不能凭超时认定失败
 *   SUCCEEDED        → 不重新执行
 *   FAILED_CONFIRMED → 按批准的重试政策
 *   UNKNOWN_OUTCOME  → 不自动重试，升级
 */
export function recoverPlan(commands: WorkflowCommand[]): RecoveryAction[] {
  return commands.map((command): RecoveryAction => {
    switch (command.status) {
      case 'PENDING':
        // 关键：即使状态是 PENDING，派发前也要重新授权。
        // 授权可能已过期、权限可能已收紧、资源可能已变。
        return {
          kind: 'DISPATCH',
          command,
          requiresAuthorizationCheck: true,
        };

      case 'IN_FLIGHT':
        return {
          kind: 'RECONCILE',
          command,
          reason: '命令已发出但结果未知 —— 必须核对外部事实，不得凭超时认定失败',
        };

      case 'SUCCEEDED':
        return {
          kind: 'DO_NOT_REEXECUTE',
          command,
          reason: '已确认成功 —— 重新执行会造成重复副作用',
        };

      case 'FAILED_CONFIRMED':
        return {
          kind: 'RETRY_PER_POLICY',
          command,
        };

      case 'UNKNOWN_OUTCOME':
        return {
          kind: 'ESCALATE',
          command,
          reason: '结果未知 —— 禁止自动重试，必须升级责任人',
        };

      case 'ABANDONED':
        return {
          kind: 'DO_NOT_REEXECUTE',
          command,
          reason: '已行政放弃 —— 不再执行',
        };
    }
  });
}
