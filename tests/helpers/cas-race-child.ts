/**
 * S1 子进程 —— 两个独立进程对同一 db 文件、同一 expectedRevision 并发提交。
 *
 * 用法：node cas-race-child.ts <dbPath> <runId> <expectedRevision> <nextState> <eventMarker> <commandMarker>
 *
 * IPC 协议：
 *   child → parent: 'ready'（连接已打开）
 *   parent → child: 'go'（父进程已集齐两个 ready，放行竞态）
 *   child → parent: { result: 'committed', revision } | { result: 'conflict', expected, actual } | { result: 'error', message }
 *
 * 竞态由 sqlite 的写锁串行化：胜者提交，败者等待后读到新 revision，
 * 得到干净的 RevisionConflictError（busy_timeout 保证不是 SQLITE_BUSY）。
 */

import { resolveLocalBetterSqlite3 } from './resolve-better-sqlite3.ts';
import { SqliteWorkflowPersistencePort } from '../../src/state/sqlite.ts';
import { RevisionConflictError, type WorkflowRunState } from '../../src/state/types.ts';

// 注意：slice(2) 已去掉 node 与脚本路径，不要再跳位。
const [dbPath, runId, expectedRevisionStr, nextState, eventMarker, commandMarker] =
  process.argv.slice(2);

if (
  dbPath === undefined ||
  runId === undefined ||
  expectedRevisionStr === undefined ||
  nextState === undefined ||
  eventMarker === undefined ||
  commandMarker === undefined
) {
  console.error('usage: cas-race-child.ts <dbPath> <runId> <expectedRevision> <nextState> <eventMarker> <commandMarker>');
  process.exit(2);
}

const port = new SqliteWorkflowPersistencePort({
  path: dbPath,
  loader: resolveLocalBetterSqlite3,
  now: () => '2026-12-31T00:00:00Z',
});

process.send?.('ready');

// 保持进程存活直到收到 'go' 并完成提交（message 监听器本身会持有事件循环；
// keep-alive 是双保险，防止 IPC 通道过早空闲）。
const keepAlive = setInterval(() => {}, 1000);

/**
 * 发送最终结果并显式退出。
 *
 * 为什么必须显式退出：Node 的 fork IPC 通道在子进程**接收过消息后**
 * 会保活其事件循环（实测：只 send 不收的子进程会自然退出，
 * 收过 'go' 的不会）。不能依赖事件循环排空。
 * 25ms unref 定时器：消息有机会刷出后再退出；若事件循环本就能排空，
 * unref 定时器不会拖慢退出路径。
 */
function finish(result: Record<string, unknown>, code: number): void {
  process.send?.(result);
  const t = setTimeout(() => process.exit(code), 25);
  t.unref();
}

process.on('message', (msg: unknown) => {
  if (msg !== 'go') return;
  void (async () => {
    try {
      const r = await port.commitTransition({
        runId,
        expectedRevision: Number(expectedRevisionStr),
        nextState: nextState as WorkflowRunState,
        events: [
          {
            eventId: eventMarker,
            runId,
            kind: 'race.marker',
            at: '2026-12-31T00:00:00Z',
            payload: { by: eventMarker },
          },
        ],
        pendingCommands: [
          {
            commandId: commandMarker,
            runId,
            activityId: 'A1',
            idempotencyKey: `idem-${commandMarker}`,
            status: 'PENDING',
            obligationIds: [],
            createdAt: '2026-12-31T00:00:00Z',
          },
        ],
      });
      finish({ result: 'committed', revision: r.revision }, 0);
    } catch (err) {
      clearInterval(keepAlive);
      port.close();
      if (err instanceof RevisionConflictError) {
        finish({ result: 'conflict', expected: err.expected, actual: err.actual }, 0);
      } else {
        finish({ result: 'error', message: err instanceof Error ? err.message : String(err) }, 1);
      }
    }
  })();
});