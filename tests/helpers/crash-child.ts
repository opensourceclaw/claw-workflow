/**
 * S2/S3/S4 子进程 —— 真实进程崩溃窗口测试（禁止事项 2：崩溃窗口必须用真进程或真异常）。
 *
 * 用法：node crash-child.ts <mode> <dbPath> <runId> [effectPath]
 *
 * 三种模式（run 均由父进程预先 createRun）：
 *
 *   uncommitted-write  （S2）
 *     用裸 SQL 开一个 BEGIN IMMEDIATE 事务，写入 state + event（故意不写 command、
 *     不 COMMIT），发 'partial-written' 后保持存活。父进程 SIGKILL。
 *     验证：sqlite 的进程死亡恢复会丢弃未提交事务 ⇒ 重开后三张表互不矛盾。
 *
 *   pending-then-kill  （S4 窗口①）
 *     经端口提交一个 PENDING 命令（state+event+command 全提交），发 'committed'，
 *     保持存活、永不执行。父进程 SIGKILL。
 *     验证：崩溃在「提交后、执行前」⇒ 恢复后命令是 PENDING ⇒ DISPATCH_AFTER_AUTH。
 *
 *   claim-execute-kill （S3 + S4 窗口②）
 *     经端口提交 PENDING 命令 → 再提交 claim（同 commandId，IN_FLIGHT）
 *     → 写外部效果标记文件（⚠️ 桩：模拟外部副作用已发生）→ 发 'executed'
 *     → 保持存活、永不回写。父进程 SIGKILL。
 *     验证：崩溃在「执行后、回写前」⇒ 恢复后命令是 IN_FLIGHT ⇒ RECONCILE，
 *     且效果标记存在（副作用确实发生过）。
 *
 * IPC：child → parent 发模式阶段标记（'partial-written' | 'committed' | 'executed'）。
 */

import { writeFileSync } from 'node:fs';

import { resolveLocalBetterSqlite3 } from './resolve-better-sqlite3.ts';
import { SqliteWorkflowPersistencePort } from '../../src/state/sqlite.ts';

const FIXED_AT = '2026-12-31T00:00:00Z';

// 注意：slice(2) 已去掉 node 与脚本路径，不要再跳位。
const [mode, dbPath, runId, effectPath] = process.argv.slice(2);

if (mode === undefined || dbPath === undefined || runId === undefined) {
  console.error('usage: crash-child.ts <mode> <dbPath> <runId> [effectPath]');
  process.exit(2);
}

function keepAliveUntilKilled(): void {
  // 不 unref：进程必须活到被 SIGKILL 为止。
  setInterval(() => {}, 1000);
}

if (mode === 'uncommitted-write') {
  // 裸 SQL：构造一个「写了 state+event、没写 command、没 COMMIT」的半截事务。
  const Database = resolveLocalBetterSqlite3();
  const db = Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.exec('BEGIN IMMEDIATE');
  db.prepare('UPDATE workflow_run SET state = ?, revision = 99 WHERE run_id = ?').run(
    'RUNNING',
    runId,
  );
  db.prepare(
    'INSERT INTO workflow_event (run_id, seq, event_id, kind, at, payload) VALUES (?, 1, ?, ?, ?, ?)',
  ).run(runId, 'ev-partial', 'crash.partial', FIXED_AT, JSON.stringify({ mode }));
  // 故意：不写 command，不 COMMIT。
  process.send?.('partial-written');
  keepAliveUntilKilled();
} else if (mode === 'pending-then-kill' || mode === 'claim-execute-kill') {
  const port = new SqliteWorkflowPersistencePort({
    path: dbPath,
    loader: resolveLocalBetterSqlite3,
    now: () => FIXED_AT,
  });

  const pendingCommand = {
    commandId: 'c1',
    runId,
    activityId: 'A1',
    idempotencyKey: 'idem-c1',
    status: 'PENDING' as const,
    obligationIds: ['obl-1'],
    createdAt: FIXED_AT,
    reconciliationRef: 'recon:c1',
  };

  void (async () => {
    // 第一步：提交 PENDING 命令（state+event+command 原子落盘）。
    await port.commitTransition({
      runId,
      expectedRevision: 0,
      nextState: 'RUNNING',
      events: [
        { eventId: 'ev-pending-c1', runId, kind: 'command.queued', at: FIXED_AT, payload: {} },
      ],
      pendingCommands: [pendingCommand],
    });

    if (mode === 'pending-then-kill') {
      // 窗口①：提交后、执行前 —— 到这里就停，等死。
      process.send?.('committed');
      keepAliveUntilKilled();
      return;
    }

    // 窗口②前置：claim —— 同 commandId 提交为 IN_FLIGHT（外部调用前的持久化声明）。
    await port.commitTransition({
      runId,
      expectedRevision: 1,
      nextState: 'RUNNING',
      events: [
        { eventId: 'ev-claim-c1', runId, kind: 'command.claimed', at: FIXED_AT, payload: {} },
      ],
      pendingCommands: [{ ...pendingCommand, status: 'IN_FLIGHT' as const }],
    });

    // ⚠️ 桩：模拟外部副作用已经发生（写效果标记文件）。
    // 真实系统里这一步是外部工具调用本身；这里用文件标记等价表达
    // 「调用已发出且效果可能已产生」。
    if (effectPath !== undefined) {
      writeFileSync(effectPath, JSON.stringify({ commandId: 'c1', key: 'idem-c1', at: FIXED_AT }));
    }

    // 到此为止：回写（SUCCEEDED/FAILED）永远不做 —— 父进程会在这一窗口 SIGKILL。
    process.send?.('executed');
    keepAliveUntilKilled();
  })();
} else {
  process.send?.({ result: 'error', message: `unknown mode: ${mode}` });
  process.exitCode = 1;
}