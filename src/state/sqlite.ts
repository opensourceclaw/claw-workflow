/**
 * SqliteWorkflowPersistencePort —— F2 持久化实现（SQLite 落盘）
 *
 * 这是 WorkflowPersistencePort 的一个实现，不是替代：内存实现
 * （src/state/memory.ts）仍然是端口语义的回归基线，原样保留。
 *
 * ── 建模决策：另建 run/event/command 三张表，而不是把 run 建模成图 ──
 *
 *   1. 命令是带状态机（PENDING→IN_FLIGHT→终态）与幂等键的行，
 *      事件的追加时序是 (run, seq) 日志——两者都不是图语义。
 *   2. claw-graph 是通用 nodes/edges 存储，没有 run/event/command 表，
 *      不提供持久执行语义；硬套图建模会在图 API 之上重造 CAS、
 *      事务原子性与状态转移，两头不像。
 *   3. 端口的 GP-1（状态+事件+待命令单事务）在一张 sqlite 文件上的
 *      一个 BEGIN IMMEDIATE 事务里直接成立，无需中间层。
 *
 * ── 与 claw-graph/src/sqlite_store.ts 一致的工程约束 ──
 *
 *   - better-sqlite3 是可选 peer：懒加载（构造时），缺包时抛语义错误。
 *     本仓库保持零依赖，测试通过 loader seam 从兄弟仓库解析该包。
 *   - user_version 守门：更新的库被旧代码打开时 fail closed，不静默迁移。
 *   - WAL + synchronous=NORMAL：进程崩溃安全（本 spike 的证明范围）；
 *      断电持久性需要 synchronous=FULL，不在本 spike 范围（见回执）。
 *
 * ── 两个已标记的端口模糊点（未改端口，实现选择 + 待 Jarvis 裁定）──
 *
 *   1. 命令状态更新路径：端口没有「更新命令状态」的方法，
 *      commitTransition(pendingCommands) 是唯一写入路径。在
 *      PENDING→IN_FLIGHT 的 claim 协议下，本实现按 command_id upsert
 *      （命令行 = 当前状态指针，历史在 events）。内存实现是纯追加
 *      （重复 commandId 会产生重复行，现有测试从未覆盖该路径）。
 *   2. 重试协议：UNIQUE(run_id, idempotency_key) 阻止「新 commandId +
 *      已有 key」的提交（这是 S5 的存储层防线）。合法重试必须复用
 *      同一 commandId（upsert 重新排队），key 保持稳定——本实现强制
 *      key 稳定性。重试如何表达需端口层面明确。
 */

import { createRequire } from 'node:module';

import {
  RevisionConflictError,
  RunNotFoundError,
  type ActivityAttemptOutcome,
  type CommitResult,
  type CommitTransitionInput,
  type WorkflowCommand,
  type WorkflowPersistencePort,
  type WorkflowRunSnapshot,
  type WorkflowRunState,
} from './types.ts';

// ─────────────────────────────────────────────────────────────
// 原生模块的可选 peer 加载（照 claw-graph 的写法，ESM 版）
// ─────────────────────────────────────────────────────────────

/**
 * 本地 duck-typed 接口：不 import better-sqlite3 的类型
 * （本仓库零依赖，类型检查也不该依赖兄弟仓库的包）。
 * 运行时结构兼容即可。
 */
export interface SqliteStatementLike {
  run(...params: unknown[]): { changes: number | bigint };
  get(...params: unknown[]): unknown;
  all(...params: unknown[]): unknown[];
}

export interface SqliteDatabaseLike {
  prepare(sql: string): SqliteStatementLike;
  exec(sql: string): void;
  pragma(source: string, options?: { simple?: boolean }): unknown;
  close(): void;
}

export type SqliteDatabaseConstructor = (path: string) => SqliteDatabaseLike;

const MODULE_MISSING_HINT =
  "SqliteWorkflowPersistencePort requires the optional peer 'better-sqlite3' — run: npm i better-sqlite3@^12";

const nodeRequire = createRequire(import.meta.url);

/** 懒加载原生模块；缺包时给语义错误（constraint 3）。 */
export function loadBetterSqlite3(): SqliteDatabaseConstructor {
  try {
    return nodeRequire('better-sqlite3') as SqliteDatabaseConstructor;
  } catch {
    throw new Error(MODULE_MISSING_HINT);
  }
}

// ─────────────────────────────────────────────────────────────
// Schema
// ─────────────────────────────────────────────────────────────

const SCHEMA_VERSION = 1;

const DDL = `
CREATE TABLE IF NOT EXISTS workflow_run (
  run_id              TEXT PRIMARY KEY,
  revision            INTEGER NOT NULL,
  state               TEXT NOT NULL CHECK (state IN (
    'CREATED','VALIDATED','READY','RUNNING','WAITING_INPUT','WAITING_APPROVAL',
    'WAITING_RECONCILIATION','RETRY_PENDING','SUCCEEDED','FAILED','CANCELLED','REJECTED'
  )),
  effective_plan_hash TEXT NOT NULL,
  updated_at          TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS workflow_event (
  run_id    TEXT NOT NULL REFERENCES workflow_run(run_id),
  seq       INTEGER NOT NULL,
  event_id  TEXT NOT NULL,
  kind      TEXT NOT NULL,
  at        TEXT NOT NULL,
  payload   TEXT NOT NULL,             -- JSON
  PRIMARY KEY (run_id, event_id)
);

CREATE INDEX IF NOT EXISTS idx_event_run_seq ON workflow_event(run_id, seq);

CREATE TABLE IF NOT EXISTS workflow_command (
  command_id         TEXT PRIMARY KEY,
  run_id             TEXT NOT NULL REFERENCES workflow_run(run_id),
  activity_id        TEXT NOT NULL,
  idempotency_key    TEXT NOT NULL,
  status             TEXT NOT NULL CHECK (status IN (
    'PENDING','IN_FLIGHT','SUCCEEDED','FAILED_CONFIRMED','UNKNOWN_OUTCOME','ABANDONED'
  )),
  obligation_ids     TEXT NOT NULL,    -- JSON array
  created_at         TEXT NOT NULL,
  reconciliation_ref TEXT,
  UNIQUE (run_id, idempotency_key)     -- S5 存储层防线：同 run 内 key 不可复用给不同命令
);

CREATE INDEX IF NOT EXISTS idx_command_run ON workflow_command(run_id);

CREATE TABLE IF NOT EXISTS workflow_attempt (
  run_id      TEXT NOT NULL REFERENCES workflow_run(run_id),
  attempt_id  TEXT NOT NULL,
  outcome     TEXT NOT NULL,           -- JSON ActivityAttemptOutcome
  recorded_at TEXT NOT NULL,
  PRIMARY KEY (run_id, attempt_id)
);
`;

interface RowRun {
  run_id: string;
  revision: number;
  state: string;
  effective_plan_hash: string;
  updated_at: string;
}

interface RowEvent {
  seq: number;
  event_id: string;
  kind: string;
  at: string;
  payload: string;
}

interface RowCommand {
  command_id: string;
  run_id: string;
  activity_id: string;
  idempotency_key: string;
  status: string;
  obligation_ids: string;
  created_at: string;
  reconciliation_ref: string | null;
}

interface RowAttempt {
  attempt_id: string;
  outcome: string;
}

// ─────────────────────────────────────────────────────────────
// 存储层错误（新增错误类放实现文件，不改端口契约 types.ts）
// ─────────────────────────────────────────────────────────────

/**
 * 同一 run 内，两个不同命令不得使用同一 idempotencyKey。
 * 这是 S5「重复投递 → 外部效果只有一次」的存储层防线：
 * 重复投递在提交入口即被拒绝，不可能被派发。
 */
export class DuplicateIdempotencyError extends Error {
  readonly runId: string;
  readonly idempotencyKey: string;
  readonly existingCommandId: string;

  constructor(runId: string, idempotencyKey: string, existingCommandId: string) {
    super(
      `duplicate idempotencyKey "${idempotencyKey}" in run ${runId} (already bound to command ${existingCommandId})`,
    );
    this.name = 'DuplicateIdempotencyError';
    this.runId = runId;
    this.idempotencyKey = idempotencyKey;
    this.existingCommandId = existingCommandId;
  }
}

/** 同一命令的 idempotencyKey 必须稳定（claim 只推进状态，不改身份）。 */
export class UnstableIdempotencyKeyError extends Error {
  readonly commandId: string;

  constructor(commandId: string) {
    super(
      `idempotencyKey of command ${commandId} must remain stable across commits (claim/queue updates may change status only)`,
    );
    this.name = 'UnstableIdempotencyKeyError';
    this.commandId = commandId;
  }
}

// ─────────────────────────────────────────────────────────────
// 实现
// ─────────────────────────────────────────────────────────────

export interface SqlitePortOptions {
  /** 打开（或创建）db 文件。 */
  path?: string;
  /** 共享已有连接（例如与同文件的其它存储共置）。 */
  db?: SqliteDatabaseLike;
  /** 注入时钟，保证测试确定性（与内存实现同款）。 */
  now?: () => string;
  /** @internal test seam —— 覆盖原生加载器（clean-environment 路径，同 claw-graph）。 */
  loader?: () => SqliteDatabaseConstructor;
  /**
   * @internal test seam —— S2 崩溃窗口测试：commitTransition 事务内的钩子。
   * 在事件已写入、命令未写入的时点调用。抛错 ⇒ ROLLBACK（真实异常路径）；
   * 阻塞（如 Atomics.wait）⇒ 模拟进程在事务中途卡死（配合父进程 SIGKILL）。
   */
  faultInjector?: {
    afterEventsInserted?: () => void;
  };
}

export class SqliteWorkflowPersistencePort implements WorkflowPersistencePort {
  private readonly db: SqliteDatabaseLike;
  private readonly ownsDb: boolean;
  private readonly now: () => string;
  private readonly faultInjector: SqlitePortOptions['faultInjector'];
  private txActive = false;

  constructor(opts: SqlitePortOptions) {
    if (opts.db !== undefined) {
      this.db = opts.db;
      this.ownsDb = false;
    } else if (opts.path !== undefined) {
      let Ctor: SqliteDatabaseConstructor;
      try {
        Ctor = (opts.loader ?? loadBetterSqlite3)();
      } catch {
        // 与 claw-graph 同款：加载失败一律给语义错误（指向安装命令），
        // 而不是让原生错误裸奔。
        throw new Error(MODULE_MISSING_HINT);
      }
      this.db = Ctor(opts.path);
      this.ownsDb = true;
    } else {
      throw new Error('SqliteWorkflowPersistencePort requires either { path } or { db }');
    }

    this.now = opts.now ?? (() => new Date().toISOString());
    this.faultInjector = opts.faultInjector;

    this.db.pragma('journal_mode = WAL');
    this.db.pragma('synchronous = NORMAL');
    this.db.pragma('foreign_keys = ON');
    // CAS 竞态的干净语义：竞争者等待胜者的事务完成后再做 revision 检查，
    // 得到 RevisionConflictError 而不是 SQLITE_BUSY。
    this.db.pragma('busy_timeout = 5000');

    this.initSchema();
  }

  /** 测试辅助（与内存实现同名同语义）：创建初始 run。 */
  async createRun(
    runId: string,
    effectivePlanHash: string,
    state: WorkflowRunState = 'CREATED',
  ): Promise<void> {
    const existing = this.db
      .prepare('SELECT run_id FROM workflow_run WHERE run_id = ?')
      .get(runId);
    if (existing !== undefined) {
      throw new Error(`run already exists: ${runId}`);
    }
    this.db
      .prepare(
        'INSERT INTO workflow_run (run_id, revision, state, effective_plan_hash, updated_at) VALUES (?, 0, ?, ?, ?)',
      )
      .run(runId, state, effectivePlanHash, this.now());
  }

  async loadRun(runId: string): Promise<WorkflowRunSnapshot> {
    const run = this.getRunRow(runId);
    if (run === undefined) throw new RunNotFoundError(runId);
    return this.buildSnapshot(run);
  }

  /**
   * GP-1 + GP-2：单事务写 状态+事件+命令，CAS 冲突即拒绝。
   *
   * BEGIN IMMEDIATE ⇒ 写锁在事务开始即取得（而非首次写时升级），
   * 两个并发提交者被 sqlite 串行化；败者随后读到新 revision，
   * 得到干净的 RevisionConflictError。
   * 事务内任何异常 ⇒ ROLLBACK ⇒ 三张表互不矛盾（全写或全不写）。
   */
  async commitTransition(input: CommitTransitionInput): Promise<CommitResult> {
    this.db.exec('BEGIN IMMEDIATE');
    this.txActive = true;
    try {
      const run = this.getRunRow(input.runId);
      if (run === undefined) throw new RunNotFoundError(input.runId);

      // GP-2：CAS
      if (run.revision !== input.expectedRevision) {
        throw new RevisionConflictError(input.runId, input.expectedRevision, run.revision);
      }

      const nextRevision = run.revision + 1;
      // CAS 双保险：UPDATE 自带 revision 条件；changes ≠ 1 即按冲突处理
      // （BEGIN IMMEDIATE 下不应发生，防御性保留）。
      const upd = this.db
        .prepare('UPDATE workflow_run SET revision = ?, state = ?, updated_at = ? WHERE run_id = ? AND revision = ?')
        .run(nextRevision, input.nextState, this.now(), input.runId, input.expectedRevision);
      if (upd.changes !== 1) {
        throw new RevisionConflictError(input.runId, input.expectedRevision, run.revision);
      }

      // 事件：run 内 seq 递增（写锁保证无并发交错）。
      let seq = (
        this.db
          .prepare('SELECT COALESCE(MAX(seq), 0) AS m FROM workflow_event WHERE run_id = ?')
          .get(input.runId) as { m: number }
      ).m;
      const evStmt = this.db.prepare(
        'INSERT INTO workflow_event (run_id, seq, event_id, kind, at, payload) VALUES (?, ?, ?, ?, ?, ?)',
      );
      for (const ev of input.events) {
        seq += 1;
        evStmt.run(input.runId, seq, ev.eventId, ev.kind, ev.at, JSON.stringify(ev.payload));
      }

      // @internal —— S2 测试钩子：此刻事件已写、命令未写。
      this.faultInjector?.afterEventsInserted?.();

      // 命令：按 command_id upsert（见文件头「端口模糊点 1」）。
      const cmdStmt = this.db.prepare(`
        INSERT INTO workflow_command
          (command_id, run_id, activity_id, idempotency_key, status, obligation_ids, created_at, reconciliation_ref)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(command_id) DO UPDATE SET
          status = excluded.status,
          reconciliation_ref = excluded.reconciliation_ref
      `);
      for (const cmd of input.pendingCommands) {
        this.assertIdempotencyAvailable(input.runId, cmd);
        cmdStmt.run(
          cmd.commandId,
          input.runId,
          cmd.activityId,
          cmd.idempotencyKey,
          cmd.status,
          JSON.stringify(cmd.obligationIds),
          cmd.createdAt,
          cmd.reconciliationRef ?? null,
        );
      }

      this.db.exec('COMMIT');
      this.txActive = false;
      return { revision: nextRevision };
    } catch (err) {
      if (this.txActive) {
        try {
          this.db.exec('ROLLBACK');
        } catch {
          // 事务已结束（无事务可回滚）——与 claw-graph 的 rollbackTx 同款处理
        }
        this.txActive = false;
      }
      throw err;
    }
  }

  /**
   * GP-3：列出需要分类的命令（与内存实现同一过滤集）。
   * 注意：返回的是「需要分类」的命令，不是「可以直接重放」的命令。
   */
  async listPendingCommands(runId: string): Promise<WorkflowCommand[]> {
    this.assertRunExists(runId);
    const rows = this.db
      .prepare(
        `SELECT command_id, run_id, activity_id, idempotency_key, status, obligation_ids, created_at, reconciliation_ref
           FROM workflow_command
          WHERE run_id = ? AND status IN ('PENDING', 'IN_FLIGHT', 'UNKNOWN_OUTCOME')
          ORDER BY rowid`,
      )
      .all(runId) as RowCommand[];
    return rows.map(rowToCommand);
  }

  async recordAttemptResult(result: {
    runId: string;
    attemptId: string;
    outcome: ActivityAttemptOutcome;
  }): Promise<void> {
    this.assertRunExists(result.runId);
    const existing = this.db
      .prepare('SELECT attempt_id FROM workflow_attempt WHERE run_id = ? AND attempt_id = ?')
      .get(result.runId, result.attemptId);
    if (existing !== undefined) {
      // 与内存实现的微分歧（已记录在回执）：内存是数组 push，允许重复；
      // 审计语义下 attemptId 应当唯一，这里更严。
      throw new Error(`attempt already recorded: ${result.runId}/${result.attemptId}`);
    }
    this.db
      .prepare('INSERT INTO workflow_attempt (run_id, attempt_id, outcome, recorded_at) VALUES (?, ?, ?, ?)')
      .run(result.runId, result.attemptId, JSON.stringify(result.outcome), this.now());
  }

  async recover(runId: string): Promise<WorkflowRunSnapshot | undefined> {
    const run = this.getRunRow(runId);
    if (run === undefined) return undefined;
    return this.buildSnapshot(run);
  }

  /** 测试辅助（与内存实现同名）：直接读 attempts。 */
  attemptsOf(runId: string): Array<{ attemptId: string; outcome: ActivityAttemptOutcome }> {
    const rows = this.db
      .prepare('SELECT attempt_id, outcome FROM workflow_attempt WHERE run_id = ? ORDER BY rowid')
      .all(runId) as RowAttempt[];
    return rows.map((r) => ({
      attemptId: r.attempt_id,
      outcome: JSON.parse(r.outcome) as ActivityAttemptOutcome,
    }));
  }

  close(): void {
    if (this.ownsDb) this.db.close();
  }

  // ── 内部 ────────────────────────────────────────────────────

  private initSchema(): void {
    const version = this.db.pragma('user_version', { simple: true }) as number;
    if (version > SCHEMA_VERSION) {
      if (this.ownsDb) this.db.close();
      throw new Error(
        `database schema version ${version} is newer than claw-workflow ${SCHEMA_VERSION} supports; upgrade the library before opening this file`,
      );
    }
    this.db.exec(DDL);
    if (version < SCHEMA_VERSION) {
      this.db.pragma(`user_version = ${SCHEMA_VERSION}`);
    }
  }

  private getRunRow(runId: string): RowRun | undefined {
    return this.db
      .prepare('SELECT run_id, revision, state, effective_plan_hash, updated_at FROM workflow_run WHERE run_id = ?')
      .get(runId) as RowRun | undefined;
  }

  private assertRunExists(runId: string): void {
    if (this.getRunRow(runId) === undefined) throw new RunNotFoundError(runId);
  }

  /**
   * S5 存储层防线：同 run 内，一个 idempotencyKey 只能绑定一个命令。
   * 同一 commandId 的重复提交（claim/重新排队）不算冲突；
   * 同一 commandId 换 key 被拒绝（key 必须稳定）。
   */
  private assertIdempotencyAvailable(runId: string, cmd: WorkflowCommand): void {
    const byKey = this.db
      .prepare('SELECT command_id FROM workflow_command WHERE run_id = ? AND idempotency_key = ?')
      .get(runId, cmd.idempotencyKey) as { command_id: string } | undefined;
    if (byKey !== undefined && byKey.command_id !== cmd.commandId) {
      throw new DuplicateIdempotencyError(runId, cmd.idempotencyKey, byKey.command_id);
    }
    const own = this.db
      .prepare('SELECT idempotency_key FROM workflow_command WHERE command_id = ? AND run_id = ?')
      .get(cmd.commandId, runId) as { idempotency_key: string } | undefined;
    if (own !== undefined && own.idempotency_key !== cmd.idempotencyKey) {
      throw new UnstableIdempotencyKeyError(cmd.commandId);
    }
  }

  private buildSnapshot(run: RowRun): WorkflowRunSnapshot {
    const events = (
      this.db
        .prepare('SELECT seq, event_id, kind, at, payload FROM workflow_event WHERE run_id = ? ORDER BY seq')
        .all(run.run_id) as RowEvent[]
    ).map((e) => ({
      eventId: e.event_id,
      runId: run.run_id,
      kind: e.kind,
      at: e.at,
      payload: JSON.parse(e.payload) as Record<string, unknown>,
    }));
    const commands = (
      this.db
        .prepare(
          `SELECT command_id, run_id, activity_id, idempotency_key, status, obligation_ids, created_at, reconciliation_ref
             FROM workflow_command WHERE run_id = ? ORDER BY rowid`,
        )
        .all(run.run_id) as RowCommand[]
    ).map(rowToCommand);
    return {
      runId: run.run_id,
      revision: run.revision,
      state: run.state as WorkflowRunState,
      effectivePlanHash: run.effective_plan_hash,
      commands,
      events,
      updatedAt: run.updated_at,
    };
  }
}

function rowToCommand(row: RowCommand): WorkflowCommand {
  return {
    commandId: row.command_id,
    runId: row.run_id,
    activityId: row.activity_id,
    idempotencyKey: row.idempotency_key,
    status: row.status as WorkflowCommand['status'],
    obligationIds: JSON.parse(row.obligation_ids) as string[],
    createdAt: row.created_at,
    // exactOptionalPropertyTypes：缺省时不携带该键（与内存实现的 round-trip 一致）
    ...(row.reconciliation_ref !== null ? { reconciliationRef: row.reconciliation_ref } : {}),
  };
}