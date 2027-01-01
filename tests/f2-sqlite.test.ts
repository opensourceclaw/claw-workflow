/**
 * F2 SQLite spike 测试 —— S1–S6（任务书 task-friday-f2-sqlite-spike-20261231.md）
 *
 * 证明目标：「持久」不是「能存」。
 *   S1  真实 CAS：两个独立进程对同一 db 文件并发提交，恰一个成功一个冲突
 *   S2  状态+事件+Outbox 同事务：真实异常 / 真实 SIGKILL 下无半截状态
 *   S3  持久 Claim 先于外部调用：崩溃后 IN_FLIGHT 可见，走核对不走重放
 *   S4  两个崩溃窗口走不同恢复路径（① PENDING→派发 ② IN_FLIGHT→核对）
 *   S5  重复投递幂等 / UNKNOWN 核对 / FAILED 评估 / ABANDONED 阻断
 *   S6  恢复派发必须重新过 PEP（授权不是一次性发放、缓存的）
 *
 * ⚠️ 桩声明（任务书 §4）：StubPep / StubExternalTool / StubReconciliation
 * （tests/helpers/executor-sim.ts）全部是测试桩，不是真实 claw-gov / 外部工具。
 * 崩溃窗口用的是真进程 SIGKILL 与真异常（禁止事项 2），不是 mock。
 *
 * db 文件全部在 os.tmpdir()，测试后清理（约束 7）。
 * better-sqlite3 经 loader seam 从兄弟仓库解析（约束 3/6：本仓库保持零依赖）。
 */

import { strict as assert } from 'node:assert';
import { fork, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { resolveLocalBetterSqlite3 } from './helpers/resolve-better-sqlite3.ts';
import {
  DuplicateIdempotencyError,
  SqliteWorkflowPersistencePort,
  UnstableIdempotencyKeyError,
  loadBetterSqlite3,
  type SqlitePortOptions,
} from '../src/state/sqlite.ts';
import {
  RevisionConflictError,
  RunNotFoundError,
  type WorkflowCommand,
  type WorkflowDomainEvent,
} from '../src/state/types.ts';
import { recoverPlan } from '../src/state/memory.ts';
import {
  recoverAndExecute,
  StubExternalTool,
  StubPep,
  StubReconciliation,
  type ExecutorStubs,
} from './helpers/executor-sim.ts';

const FIXED_AT = '2026-12-31T00:00:00Z';

// ─────────────────────────────────────────────────────────────
// 测试基础设施
// ─────────────────────────────────────────────────────────────

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) rmSync(dir, { recursive: true, force: true });
  }
});

function makeTempDb(name: string): { dir: string; dbPath: string } {
  const dir = mkdtempSync(join(tmpdir(), `clawwf-f2-${name}-`));
  tempDirs.push(dir);
  return { dir, dbPath: join(dir, 'state.db') };
}

function newSqlitePort(dbPath: string, extra: Partial<SqlitePortOptions> = {}): SqliteWorkflowPersistencePort {
  return new SqliteWorkflowPersistencePort({
    path: dbPath,
    loader: resolveLocalBetterSqlite3,
    now: () => FIXED_AT,
    ...extra,
  });
}

function cmd(over: Partial<WorkflowCommand> = {}): WorkflowCommand {
  return {
    commandId: 'c1',
    runId: 'r1',
    activityId: 'A1',
    idempotencyKey: 'idem-1',
    status: 'PENDING',
    obligationIds: [],
    createdAt: FIXED_AT,
    ...over,
  };
}

function ev(eventId: string, over: Partial<WorkflowDomainEvent> = {}): WorkflowDomainEvent {
  return {
    eventId,
    runId: 'r1',
    kind: 'test.event',
    at: FIXED_AT,
    payload: {},
    ...over,
  };
}

interface SpawnedChild {
  child: ChildProcess;
  nextMessage: () => Promise<unknown>;
  exited: Promise<{ code: number | null; signal: NodeJS.Signals | null }>;
}

function spawnChild(scriptRelPath: string, args: string[]): SpawnedChild {
  const scriptPath = fileURLToPath(new URL(scriptRelPath, import.meta.url));
  const child = fork(scriptPath, args);
  const queue: unknown[] = [];
  const waiters: Array<(m: unknown) => void> = [];
  child.on('message', (m: unknown) => {
    const w = waiters.shift();
    if (w !== undefined) w(m);
    else queue.push(m);
  });
  const nextMessage = (): Promise<unknown> => {
    if (queue.length > 0) return Promise.resolve(queue.shift());
    return new Promise((resolve) => waiters.push(resolve));
  };
  const exited = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve) => {
    child.on('exit', (code, signal) => resolve({ code, signal }));
  });
  return { child, nextMessage, exited };
}

function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race([
    p,
    new Promise<never>((_, reject) => {
      const t = setTimeout(() => reject(new Error(`timeout waiting for ${label}`)), ms);
      t.unref();
    }),
  ]);
}

function makeStubs(): ExecutorStubs {
  return { pep: new StubPep(), external: new StubExternalTool(), reconciliation: new StubReconciliation() };
}

interface RaceMessage {
  result: string;
  revision?: number;
  expected?: number;
  actual?: number;
  message?: string;
}

// ─────────────────────────────────────────────────────────────
// S1 真实 CAS / 两写入者冲突
// ─────────────────────────────────────────────────────────────

describe('S1 真实 CAS / 两写入者冲突', () => {
  it('两个独立进程并发提交同一 revision：恰一个成功、一个 RevisionConflictError，败者无部分写入', async () => {
    const { dbPath } = makeTempDb('s1-race');
    const preparer = newSqlitePort(dbPath);
    await preparer.createRun('r1', 'sha256:plan-1');
    preparer.close();

    // 两个子进程 = 两个独立连接 = 两个进程语义
    const a = spawnChild('./helpers/cas-race-child.ts', [dbPath, 'r1', '0', 'RUNNING', 'ev-a', 'cmd-a']);
    const b = spawnChild('./helpers/cas-race-child.ts', [dbPath, 'r1', '0', 'FAILED', 'ev-b', 'cmd-b']);

    // 屏障：两个连接都 ready 后才放行，制造真实并发竞态
    assert.equal(await withTimeout(a.nextMessage(), 10_000, 'child a ready'), 'ready');
    assert.equal(await withTimeout(b.nextMessage(), 10_000, 'child b ready'), 'ready');
    a.child.send('go');
    b.child.send('go');

    const [ra, rb] = (await Promise.all([
      withTimeout(a.nextMessage(), 10_000, 'child a result'),
      withTimeout(b.nextMessage(), 10_000, 'child b result'),
    ])) as [RaceMessage, RaceMessage];
    const [ea, eb] = (await Promise.all([
      withTimeout(a.exited, 10_000, 'child a exit'),
      withTimeout(b.exited, 10_000, 'child b exit'),
    ]));
    assert.equal(ea.code, 0, `child a exited abnormally: ${JSON.stringify(ra)}`);
    assert.equal(eb.code, 0, `child b exited abnormally: ${JSON.stringify(rb)}`);

    const results = [ra, rb];
    const committed = results.filter((r) => r.result === 'committed');
    const conflicts = results.filter((r) => r.result === 'conflict');
    const errors = results.filter((r) => r.result === 'error');
    assert.deepEqual(errors, [], `no writer should error unexpectedly: ${JSON.stringify(errors)}`);
    assert.equal(committed.length, 1, `exactly one writer succeeds, got: ${JSON.stringify(results)}`);
    assert.equal(conflicts.length, 1, `exactly one writer conflicts, got: ${JSON.stringify(results)}`);

    // 败者的冲突对象携带正确的 expected/actual
    const conflict = conflicts[0];
    assert.equal(conflict?.expected, 0);
    assert.equal(conflict?.actual, 1);
    assert.equal(committed[0]?.revision, 1);

    // 重开验证：败者没有留下任何部分写入（三张表只反映胜者）
    const verify = newSqlitePort(dbPath);
    const snap = await verify.loadRun('r1');
    assert.equal(snap.revision, 1);
    assert.equal(snap.events.length, 1, 'loser left no event');
    assert.equal(snap.commands.length, 1, 'loser left no command');
    const winnerEventId = snap.events[0]?.eventId;
    assert.ok(winnerEventId === 'ev-a' || winnerEventId === 'ev-b', `unexpected winner: ${winnerEventId}`);
    // 胜者的 state / event / command 三者一致（同事务写入的自证）
    assert.equal(snap.state, winnerEventId === 'ev-a' ? 'RUNNING' : 'FAILED');
    assert.equal(snap.commands[0]?.commandId, winnerEventId === 'ev-a' ? 'cmd-a' : 'cmd-b');
    // 败者的标记明确缺席
    const loserMarker = winnerEventId === 'ev-a' ? 'ev-b' : 'ev-a';
    assert.equal(
      snap.events.some((e) => e.eventId === loserMarker),
      false,
    );
    verify.close();
  });

  it('S1 补充：同进程两个独立连接，过期 revision 的提交被拒', async () => {
    const { dbPath } = makeTempDb('s1-two-conn');
    const connA = newSqlitePort(dbPath);
    await connA.createRun('r1', 'sha256:plan-1');
    // 独立连接（不是同一对象的两次调用）
    const connB = new SqliteWorkflowPersistencePort({
      path: dbPath,
      loader: resolveLocalBetterSqlite3,
      now: () => FIXED_AT,
    });

    await connA.commitTransition({
      runId: 'r1',
      expectedRevision: 0,
      nextState: 'RUNNING',
      events: [ev('ev-a')],
      pendingCommands: [],
    });

    await assert.rejects(
      () =>
        connB.commitTransition({
          runId: 'r1',
          expectedRevision: 0,
          nextState: 'FAILED',
          events: [ev('ev-b')],
          pendingCommands: [cmd({ commandId: 'cmd-b' })],
        }),
      (e: unknown) => e instanceof RevisionConflictError,
    );

    // 连接 B 读到了新 revision（连接级可见性）
    const snapB = await connB.loadRun('r1');
    assert.equal(snapB.revision, 1);
    connA.close();
    connB.close();
  });
});

// ─────────────────────────────────────────────────────────────
// S2 状态 + 事件 + Outbox 同事务提交
// ─────────────────────────────────────────────────────────────

describe('S2 状态+事件+Outbox 同事务提交', () => {
  it('一次 commitTransition 三样全写，关闭后新连接全部可读（真实持久）', async () => {
    const { dbPath } = makeTempDb('s2-atomic');
    const p = newSqlitePort(dbPath);
    await p.createRun('r1', 'sha256:plan-1');
    const r = await p.commitTransition({
      runId: 'r1',
      expectedRevision: 0,
      nextState: 'RUNNING',
      events: [ev('e1'), ev('e2')],
      pendingCommands: [cmd({ commandId: 'c1' }), cmd({ commandId: 'c2', idempotencyKey: 'idem-2' })],
    });
    assert.equal(r.revision, 1);
    p.close();

    // 重开 = 新进程语义：数据必须还在
    const p2 = newSqlitePort(dbPath);
    const snap = await p2.loadRun('r1');
    assert.equal(snap.state, 'RUNNING');
    assert.equal(snap.revision, 1);
    assert.equal(snap.events.length, 2);
    assert.equal(snap.commands.length, 2);
    p2.close();
  });

  it('事务中途注入真实异常（事件已写、命令未写）→ 回滚，重开后无部分写入', async () => {
    const { dbPath } = makeTempDb('s2-fault');
    const p = newSqlitePort(dbPath, {
      faultInjector: {
        afterEventsInserted: () => {
          throw new Error('injected-fault');
        },
      },
    });
    await p.createRun('r1', 'sha256:plan-1');

    await assert.rejects(
      () =>
        p.commitTransition({
          runId: 'r1',
          expectedRevision: 0,
          nextState: 'RUNNING',
          events: [ev('e1')],
          pendingCommands: [cmd({ commandId: 'c1' })],
        }),
      /injected-fault/,
    );
    p.close();

    const p2 = newSqlitePort(dbPath);
    const snap = await p2.loadRun('r1');
    assert.equal(snap.revision, 0, 'state not written');
    assert.equal(snap.state, 'CREATED');
    assert.equal(snap.events.length, 0, 'event rolled back');
    assert.equal(snap.commands.length, 0, 'command never written');
    p2.close();
  });

  it('真实进程 SIGKILL 于事务中途 → 重开后三张表互不矛盾（未提交写入被丢弃）', async () => {
    const { dbPath } = makeTempDb('s2-kill');
    const preparer = newSqlitePort(dbPath);
    await preparer.createRun('r1', 'sha256:plan-1');
    preparer.close();

    // 子进程用裸 SQL 构造半截事务：写了 state+event、没写 command、没 COMMIT
    const c = spawnChild('./helpers/crash-child.ts', ['uncommitted-write', dbPath, 'r1']);
    assert.equal(await withTimeout(c.nextMessage(), 10_000, 'partial-written'), 'partial-written');
    c.child.kill('SIGKILL');
    const exit = await withTimeout(c.exited, 10_000, 'child exit');
    assert.equal(exit.signal, 'SIGKILL', 'must be a real process kill, not a normal exit');

    // sqlite 的进程死亡恢复丢弃未提交事务 ⇒ 三张表停留在崩溃前状态
    const p2 = newSqlitePort(dbPath);
    const snap = await p2.loadRun('r1');
    assert.equal(snap.revision, 0);
    assert.equal(snap.state, 'CREATED', 'half-written state discarded');
    assert.equal(snap.events.length, 0, 'half-written event discarded');
    assert.equal(snap.commands.length, 0);
    p2.close();
  });
});

// ─────────────────────────────────────────────────────────────
// S3 持久 Claim 必须先于外部调用建立
// ─────────────────────────────────────────────────────────────

describe('S3 持久 Claim 先于外部调用', () => {
  it('子进程：claim 已提交 → 外部效果落盘 → SIGKILL → 重开见 IN_FLIGHT，走核对不走重放', async () => {
    const { dir, dbPath } = makeTempDb('s3-claim');
    const effectPath = join(dir, 'effect-marker.json');
    const preparer = newSqlitePort(dbPath);
    await preparer.createRun('r1', 'sha256:plan-1');
    preparer.close();

    const c = spawnChild('./helpers/crash-child.ts', ['claim-execute-kill', dbPath, 'r1', effectPath]);
    assert.equal(await withTimeout(c.nextMessage(), 10_000, 'executed'), 'executed');
    c.child.kill('SIGKILL');
    const exit = await withTimeout(c.exited, 10_000, 'child exit');
    assert.equal(exit.signal, 'SIGKILL');

    // ⚠️ 桩：外部效果标记文件存在 = 副作用确实发生过
    assert.ok(existsSync(effectPath), 'external effect marker must exist (side effect happened)');

    const p2 = newSqlitePort(dbPath);
    const snap = await p2.recover('r1');
    assert.ok(snap !== undefined);
    assert.equal(snap.commands.length, 1);
    assert.equal(snap.commands[0]?.status, 'IN_FLIGHT', 'claim is durable across the crash');
    assert.equal(snap.commands[0]?.reconciliationRef, 'recon:c1');

    // 恢复分类：核对，不是重放
    const [action] = recoverPlan(snap.commands);
    assert.equal(action?.kind, 'RECONCILE');

    const stubs = makeStubs();
    const out = await recoverAndExecute(p2, 'r1', stubs);
    assert.deepEqual(out.reconciled, ['c1']);
    assert.deepEqual(out.dispatched, [], 'must NOT re-dispatch an IN_FLIGHT command');
    assert.equal(stubs.external.calls, 0, 'no new side effect after crash');
    assert.equal(stubs.pep.calls, 0, 'reconciliation does not go through dispatch path');
    p2.close();
  });

  it('claim 在外部调用之前已提交 —— 调用瞬间第二连接即可读到 IN_FLIGHT', async () => {
    const { dbPath } = makeTempDb('s3-order');
    const p = newSqlitePort(dbPath);
    await p.createRun('r1', 'sha256:plan-1');
    await p.commitTransition({
      runId: 'r1',
      expectedRevision: 0,
      nextState: 'RUNNING',
      events: [ev('ev-q')],
      pendingCommands: [cmd({ commandId: 'c1', idempotencyKey: 'idem-c1', reconciliationRef: 'recon:c1' })],
    });

    // 观察方：完全独立的第二个连接
    const observer = newSqlitePort(dbPath);
    const stubs = makeStubs();
    let observedDuringInvoke = false;
    stubs.external.onInvoke = async () => {
      // 外部调用发生的瞬间，经第二连接读库：claim 必须已提交且可见
      const s = await observer.loadRun('r1');
      const c1 = s.commands.find((x) => x.commandId === 'c1');
      assert.equal(c1?.status, 'IN_FLIGHT', 'claim must be committed BEFORE the external call');
      observedDuringInvoke = true;
    };

    const out = await recoverAndExecute(p, 'r1', stubs);
    assert.equal(observedDuringInvoke, true, 'observation hook must have run');
    assert.deepEqual(out.dispatched, ['c1']);
    assert.equal(stubs.external.effectsByKey.get('idem-c1'), 1);

    const final = await p.loadRun('r1');
    assert.equal(final.commands.find((x) => x.commandId === 'c1')?.status, 'SUCCEEDED');
    observer.close();
    p.close();
  });
});

// ─────────────────────────────────────────────────────────────
// S4 两个崩溃窗口
// ─────────────────────────────────────────────────────────────

describe('S4 两个崩溃窗口', () => {
  it('窗口①：提交 PENDING 后、执行前崩溃 → 恢复走 DISPATCH_AFTER_AUTH（检查授权后派发）', async () => {
    const { dbPath } = makeTempDb('s4-window1');
    const preparer = newSqlitePort(dbPath);
    await preparer.createRun('r1', 'sha256:plan-1');
    preparer.close();

    const c = spawnChild('./helpers/crash-child.ts', ['pending-then-kill', dbPath, 'r1']);
    assert.equal(await withTimeout(c.nextMessage(), 10_000, 'committed'), 'committed');
    c.child.kill('SIGKILL');
    const exit = await withTimeout(c.exited, 10_000, 'child exit');
    assert.equal(exit.signal, 'SIGKILL');

    const p2 = newSqlitePort(dbPath);
    const snap = await p2.recover('r1');
    assert.ok(snap !== undefined);
    assert.equal(snap.commands[0]?.status, 'PENDING', 'window ①: side effect never happened');

    const [action] = recoverPlan(snap.commands);
    assert.equal(action?.kind, 'DISPATCH_AFTER_AUTH');
    if (action?.kind === 'DISPATCH_AFTER_AUTH') {
      assert.equal(action.requiresHostPepCheck, true, 'must re-check authorization before dispatch');
    }

    // 执行器按窗口①路径派发（PEP 允许 → 外部效果恰好一次）
    const stubs = makeStubs();
    const out = await recoverAndExecute(p2, 'r1', stubs);
    assert.deepEqual(out.dispatched, ['c1']);
    assert.equal(stubs.external.effectsByKey.get('idem-c1'), 1);
    p2.close();
  });

  it('窗口②：执行后、回写前崩溃 → 恢复走 RECONCILE，不凭超时认定失败；与窗口①路径不同', async () => {
    const { dir, dbPath } = makeTempDb('s4-window2');
    const effectPath = join(dir, 'effect-marker.json');
    const preparer = newSqlitePort(dbPath);
    await preparer.createRun('r1', 'sha256:plan-1');
    preparer.close();

    const c = spawnChild('./helpers/crash-child.ts', ['claim-execute-kill', dbPath, 'r1', effectPath]);
    assert.equal(await withTimeout(c.nextMessage(), 10_000, 'executed'), 'executed');
    c.child.kill('SIGKILL');
    const exit = await withTimeout(c.exited, 10_000, 'child exit');
    assert.equal(exit.signal, 'SIGKILL');

    const p2 = newSqlitePort(dbPath);
    const snap = await p2.recover('r1');
    assert.ok(snap !== undefined);
    assert.equal(snap.commands[0]?.status, 'IN_FLIGHT', 'window ②: side effect may have happened');
    assert.ok(existsSync(effectPath), 'effect marker exists — recovery must target a real side effect');

    const [action] = recoverPlan(snap.commands);
    assert.equal(action?.kind, 'RECONCILE');
    // 关键：不是失败、不是重试评估、不是重发 —— 超时/崩溃本身不得把未知变成结论
    assert.notEqual(action?.kind, 'DISPATCH_AFTER_AUTH');
    assert.notEqual(action?.kind, 'EVALUATE_RETRY_POLICY');

    const stubs = makeStubs();
    const out = await recoverAndExecute(p2, 'r1', stubs);
    assert.deepEqual(out.reconciled, ['c1']);
    assert.deepEqual(out.dispatched, []);
    assert.equal(stubs.external.calls, 0, 'no replay of a possibly-executed side effect');

    // 两个窗口走不同恢复路径的显式对照（窗口①是 DISPATCH_AFTER_AUTH，见上一测试）
    const window1Kind = 'DISPATCH_AFTER_AUTH' as const;
    assert.notEqual(action?.kind, window1Kind, 'the two windows must take different recovery paths');
    p2.close();
  });
});

// ─────────────────────────────────────────────────────────────
// S5 重复投递、幂等、结果未知与 Reconciliation
// ─────────────────────────────────────────────────────────────

describe('S5 重复投递、幂等、结果未知与 Reconciliation', () => {
  it('同一 idempotencyKey 投递两次：第二次在存储层被拒，外部效果只有一次', async () => {
    const { dbPath } = makeTempDb('s5-idem');
    const p = newSqlitePort(dbPath);
    await p.createRun('r1', 'sha256:plan-1');
    await p.commitTransition({
      runId: 'r1',
      expectedRevision: 0,
      nextState: 'RUNNING',
      events: [ev('ev-q')],
      pendingCommands: [cmd({ commandId: 'c1', idempotencyKey: 'idem-K' })],
    });

    // 重复投递：新 commandId、同一 key → 存储层拒绝（不可能被派发）
    await assert.rejects(
      () =>
        p.commitTransition({
          runId: 'r1',
          expectedRevision: 1,
          nextState: 'RUNNING',
          events: [ev('ev-q2')],
          pendingCommands: [cmd({ commandId: 'c2', idempotencyKey: 'idem-K' })],
        }),
      (e: unknown) => e instanceof DuplicateIdempotencyError,
    );

    // 派发 c1 一次
    const stubs = makeStubs();
    const out = await recoverAndExecute(p, 'r1', stubs);
    assert.deepEqual(out.dispatched, ['c1']);
    assert.equal(stubs.external.effectsByKey.get('idem-K'), 1, 'external effect exactly once');

    // 成功后再次投递同一 key：仍被拒
    const cur = await p.loadRun('r1');
    await assert.rejects(
      () =>
        p.commitTransition({
          runId: 'r1',
          expectedRevision: cur.revision,
          nextState: 'RUNNING',
          events: [ev('ev-q3')],
          pendingCommands: [cmd({ commandId: 'c3', idempotencyKey: 'idem-K' })],
        }),
      (e: unknown) => e instanceof DuplicateIdempotencyError,
    );

    // 协议层幂等：第二次恢复循环不再派发（SUCCEEDED → DO_NOT_REEXECUTE）
    const out2 = await recoverAndExecute(p, 'r1', stubs);
    assert.deepEqual(out2.dispatched, []);
    assert.equal(stubs.external.calls, 1, 'effect count unchanged after second recovery cycle');
    p.close();
  });

  it('同一命令换 idempotencyKey 被拒（key 必须稳定）', async () => {
    const { dbPath } = makeTempDb('s5-stable-key');
    const p = newSqlitePort(dbPath);
    await p.createRun('r1', 'sha256:plan-1');
    await p.commitTransition({
      runId: 'r1',
      expectedRevision: 0,
      nextState: 'RUNNING',
      events: [ev('ev-q')],
      pendingCommands: [cmd({ commandId: 'c1', idempotencyKey: 'idem-K' })],
    });
    await assert.rejects(
      () =>
        p.commitTransition({
          runId: 'r1',
          expectedRevision: 1,
          nextState: 'RUNNING',
          events: [ev('ev-q2')],
          pendingCommands: [cmd({ commandId: 'c1', idempotencyKey: 'idem-OTHER' })],
        }),
      (e: unknown) => e instanceof UnstableIdempotencyKeyError,
    );
    p.close();
  });

  it('UNKNOWN_OUTCOME → 进 Reconciliation，不自动重试', async () => {
    const { dbPath } = makeTempDb('s5-unknown');
    const p = newSqlitePort(dbPath);
    await p.createRun('r1', 'sha256:plan-1');
    await p.commitTransition({
      runId: 'r1',
      expectedRevision: 0,
      nextState: 'WAITING_RECONCILIATION',
      events: [ev('ev-unknown')],
      pendingCommands: [cmd({ commandId: 'c1', status: 'UNKNOWN_OUTCOME', reconciliationRef: 'recon:u1' })],
    });

    const snap = await p.loadRun('r1');
    const [action] = recoverPlan(snap.commands);
    assert.equal(action?.kind, 'RECONCILE', 'UNKNOWN goes to reconciliation first, not escalation');

    const stubs = makeStubs();
    const out = await recoverAndExecute(p, 'r1', stubs);
    assert.deepEqual(out.reconciled, ['c1']);
    assert.deepEqual(out.dispatched, [], 'no auto-retry on UNKNOWN');
    assert.equal(stubs.external.calls, 0);
    assert.deepEqual(stubs.reconciliation.queries, ['recon:u1'], 'reconciliation uses the persisted ref');
    p.close();
  });

  it('FAILED_CONFIRMED → 按政策评估重试，不直接重试', async () => {
    const { dbPath } = makeTempDb('s5-failed');
    const p = newSqlitePort(dbPath);
    await p.createRun('r1', 'sha256:plan-1');
    await p.commitTransition({
      runId: 'r1',
      expectedRevision: 0,
      nextState: 'RETRY_PENDING',
      events: [ev('ev-failed')],
      pendingCommands: [cmd({ commandId: 'c1', status: 'FAILED_CONFIRMED' })],
    });

    const snap = await p.loadRun('r1');
    const [action] = recoverPlan(snap.commands);
    assert.equal(action?.kind, 'EVALUATE_RETRY_POLICY', 'confirmed failure ≠ permission to retry');
    if (action?.kind === 'EVALUATE_RETRY_POLICY') {
      assert.deepEqual(
        [...action.requiredChecks].sort(),
        ['backoff', 'idempotency', 'liveAuthorization', 'retryBudget'],
        'all four checks required before any retry',
      );
    }

    const stubs = makeStubs();
    const out = await recoverAndExecute(p, 'r1', stubs);
    assert.deepEqual(out.dispatched, [], 'stub retry policy defaults to no-retry: nothing dispatched directly');
    assert.equal(stubs.external.calls, 0);
    p.close();
  });

  it('ABANDONED → BLOCK，不得推断「未执行」', async () => {
    const { dbPath } = makeTempDb('s5-abandoned');
    const p = newSqlitePort(dbPath);
    await p.createRun('r1', 'sha256:plan-1');
    await p.commitTransition({
      runId: 'r1',
      expectedRevision: 0,
      nextState: 'CANCELLED',
      events: [ev('ev-abandon')],
      pendingCommands: [cmd({ commandId: 'c1', status: 'ABANDONED', reconciliationRef: 'recon:a1' })],
    });

    const snap = await p.loadRun('r1');
    const [action] = recoverPlan(snap.commands);
    assert.equal(action?.kind, 'BLOCK');
    assert.notEqual(action?.kind, 'DO_NOT_REEXECUTE', 'ABANDONED is a disposition, not proof of non-execution');
    assert.notEqual(action?.kind, 'DISPATCH_AFTER_AUTH');

    const stubs = makeStubs();
    const out = await recoverAndExecute(p, 'r1', stubs);
    assert.deepEqual(out.dispatched, []);
    assert.equal(stubs.external.calls, 0);
    p.close();
  });
});

// ─────────────────────────────────────────────────────────────
// S6 真实工具边界重新授权
// ─────────────────────────────────────────────────────────────

describe('S6 真实工具边界重新授权', () => {
  it('恢复后的派发必须重新过 PEP —— 授权改成拒绝，派发即被拒', async () => {
    const { dbPath } = makeTempDb('s6-deny');
    const p = newSqlitePort(dbPath);
    await p.createRun('r1', 'sha256:plan-1');
    await p.commitTransition({
      runId: 'r1',
      expectedRevision: 0,
      nextState: 'RUNNING',
      events: [ev('ev-q')],
      pendingCommands: [cmd({ commandId: 'c1', idempotencyKey: 'idem-K' })],
    });

    // ⚠️ 桩：模拟宿主在崩溃后收紧了授权
    const stubs = makeStubs();
    stubs.pep.deny = true;

    const out = await recoverAndExecute(p, 'r1', stubs);
    assert.deepEqual(out.blockedByPep, ['c1'], 'recovered dispatch must be refused when PEP now denies');
    assert.deepEqual(out.dispatched, []);
    assert.equal(stubs.external.calls, 0, 'no side effect without authorization');
    assert.equal(stubs.pep.calls, 1, 'PEP was consulted (not cached from any earlier allow)');

    // 命令保持 PENDING（未 claim、无副作用），可待授权恢复后再派发
    const snap = await p.loadRun('r1');
    assert.equal(snap.commands[0]?.status, 'PENDING');
    p.close();
  });

  it('授权不是一次性发放、缓存的 —— 两次派发咨询 PEP 两次', async () => {
    const { dbPath } = makeTempDb('s6-no-cache');
    const p = newSqlitePort(dbPath);
    await p.createRun('r1', 'sha256:plan-1');
    await p.commitTransition({
      runId: 'r1',
      expectedRevision: 0,
      nextState: 'RUNNING',
      events: [ev('ev-q1')],
      pendingCommands: [cmd({ commandId: 'c1', idempotencyKey: 'idem-K1' })],
    });

    const stubs = makeStubs();
    // 第一轮：allow → 派发成功
    const out1 = await recoverAndExecute(p, 'r1', stubs);
    assert.deepEqual(out1.dispatched, ['c1']);
    assert.equal(stubs.pep.calls, 1);
    assert.equal(stubs.external.calls, 1);

    // 授权收紧
    stubs.pep.deny = true;

    // 第二轮：新命令 c2（新 key）—— 必须再次咨询 PEP，而不是复用第一轮的 allow
    const cur = await p.loadRun('r1');
    await p.commitTransition({
      runId: 'r1',
      expectedRevision: cur.revision,
      nextState: 'RUNNING',
      events: [ev('ev-q2')],
      pendingCommands: [cmd({ commandId: 'c2', idempotencyKey: 'idem-K2' })],
    });
    const out2 = await recoverAndExecute(p, 'r1', stubs);
    assert.deepEqual(out2.dispatched, [], 'second dispatch refused under deny');
    assert.deepEqual(out2.blockedByPep, ['c2']);
    assert.equal(stubs.pep.calls, 2, 'PEP consulted again for the second dispatch — allow was not cached');
    assert.equal(stubs.external.calls, 1, 'total external effects still exactly one');
    p.close();
  });
});

// ─────────────────────────────────────────────────────────────
// 工程约束（constraint 3 / 4）
// ─────────────────────────────────────────────────────────────

describe('工程约束', () => {
  it('constraint 4：更新的库被旧代码打开 → fail closed，不静默迁移', async () => {
    const { dbPath } = makeTempDb('schema-gate');
    // 先用 v1 建库并写入数据
    const p = newSqlitePort(dbPath);
    await p.createRun('r1', 'sha256:plan-1');
    p.close();

    // 模拟「更新的代码」：把 user_version 抬到 99
    const Database = resolveLocalBetterSqlite3();
    const raw = Database(dbPath);
    raw.pragma('user_version = 99');
    raw.close();

    // 旧代码打开 → 必须拒绝（语义错误），而不是静默继续
    assert.throws(
      () => newSqlitePort(dbPath),
      /schema version 99 is newer than claw-workflow 1 supports/,
    );

    // 数据完好（fail closed ≠ 破坏）
    const raw2 = Database(dbPath);
    const rows = raw2.prepare('SELECT run_id, revision FROM workflow_run').all();
    assert.deepEqual(rows, [{ run_id: 'r1', revision: 0 }]);
    raw2.close();
  });

  it('constraint 3：缺 better-sqlite3 → 语义错误指向安装命令，而非 import 失败', () => {
    // 本模块被 import 本身不触发原生加载（懒加载）——本测试文件能运行即是证明
    assert.throws(
      () =>
        new SqliteWorkflowPersistencePort({
          path: join(tmpdir(), 'never-created.db'),
          loader: () => {
            throw new Error('Cannot find module');
          },
        }),
      /better-sqlite3/,
    );

    // 默认加载器：行为取决于本仓是否装了可选 peer。
    // 2027-01-02：原断言无条件要求抛错（假设「本仓零依赖」），
    // 但 CI / 消费方可能装了 better-sqlite3 跑 F2 测试（README 的
    // Testing Prerequisite）。两种环境都必须语义清楚：
    //   缺包 → 语义错误指向安装命令
    //   有包 → 真的能加载（返回构造器）
    // 无论哪种，都不能是裸的 "Cannot find module"。
    try {
      const Database = loadBetterSqlite3();
      assert.equal(typeof Database, 'function', '装了包就必须真的能拿到构造器');
    } catch (err) {
      assert.match(
        String(err),
        /better-sqlite3/,
        '缺包时必须是语义错误，不能是裸的模块解析失败',
      );
    }
  });
});

// ─────────────────────────────────────────────────────────────
// 端口契约 parity —— 镜像 tests/f2.test.ts 的断言到 sqlite 实现
// （禁止事项 3：不因为内存测试已通过就跳过 sqlite 上的重复验证）
// ─────────────────────────────────────────────────────────────

describe('端口契约 parity（f2.test.ts 断言镜像到 sqlite）', () => {
  it('CAS：正确 revision 提交成功，revision 递增', async () => {
    const { dbPath } = makeTempDb('parity-cas-ok');
    const p = newSqlitePort(dbPath);
    await p.createRun('r1', 'sha256:plan-1');
    const r = await p.commitTransition({
      runId: 'r1',
      expectedRevision: 0,
      nextState: 'RUNNING',
      events: [],
      pendingCommands: [cmd()],
    });
    assert.equal(r.revision, 1);
    const snap = await p.loadRun('r1');
    assert.equal(snap.state, 'RUNNING');
    assert.equal(snap.revision, 1);
    p.close();
  });

  it('CAS：过期 expectedRevision → RevisionConflictError', async () => {
    const { dbPath } = makeTempDb('parity-cas-stale');
    const p = newSqlitePort(dbPath);
    await p.createRun('r1', 'sha256:plan-1');
    await p.commitTransition({ runId: 'r1', expectedRevision: 0, nextState: 'RUNNING', events: [], pendingCommands: [] });
    await assert.rejects(
      () => p.commitTransition({ runId: 'r1', expectedRevision: 0, nextState: 'FAILED', events: [], pendingCommands: [] }),
      (e: unknown) => e instanceof RevisionConflictError,
    );
    p.close();
  });

  it('CAS 失败不留下部分写入（镜像 f2.test.ts 同名断言）', async () => {
    const { dbPath } = makeTempDb('parity-cas-partial');
    const p = newSqlitePort(dbPath);
    await p.createRun('r1', 'sha256:plan-1');
    await p.commitTransition({ runId: 'r1', expectedRevision: 0, nextState: 'RUNNING', events: [], pendingCommands: [] });

    const before = await p.loadRun('r1');
    await assert.rejects(() =>
      p.commitTransition({
        runId: 'r1',
        expectedRevision: 0,
        nextState: 'FAILED',
        events: [{ eventId: 'e9', runId: 'r1', kind: 'should-not-land', at: 'x', payload: {} }],
        pendingCommands: [cmd({ commandId: 'should-not-land' })],
      }),
    );

    const after = await p.loadRun('r1');
    assert.equal(after.state, before.state);
    assert.equal(after.events.length, before.events.length);
    assert.equal(after.commands.length, before.commands.length);
    p.close();
  });

  it('listPendingCommands 只返回 PENDING / IN_FLIGHT / UNKNOWN_OUTCOME', async () => {
    const { dbPath } = makeTempDb('parity-pending');
    const p = newSqlitePort(dbPath);
    await p.createRun('r1', 'sha256:plan-1');
    await p.commitTransition({
      runId: 'r1',
      expectedRevision: 0,
      nextState: 'RUNNING',
      events: [],
      pendingCommands: [
        cmd({ commandId: 'p', idempotencyKey: 'k-p', status: 'PENDING' }),
        cmd({ commandId: 'f', idempotencyKey: 'k-f', status: 'IN_FLIGHT' }),
        cmd({ commandId: 'u', idempotencyKey: 'k-u', status: 'UNKNOWN_OUTCOME' }),
        cmd({ commandId: 's', idempotencyKey: 'k-s', status: 'SUCCEEDED' }),
        cmd({ commandId: 'x', idempotencyKey: 'k-x', status: 'ABANDONED' }),
      ],
    });
    const pending = await p.listPendingCommands('r1');
    assert.deepEqual(
      pending.map((c) => c.commandId).sort(),
      ['f', 'p', 'u'],
    );
    p.close();
  });

  it('recordAttemptResult：三种结局无损保留，unknown_outcome ≠ failed', async () => {
    const { dbPath } = makeTempDb('parity-attempts');
    const p = newSqlitePort(dbPath);
    await p.createRun('r1', 'sha256:plan-1');
    await p.commitTransition({ runId: 'r1', expectedRevision: 0, nextState: 'RUNNING', events: [], pendingCommands: [] });

    await p.recordAttemptResult({ runId: 'r1', attemptId: 'a1', outcome: { kind: 'succeeded', detail: { value: 1 } } });
    await p.recordAttemptResult({ runId: 'r1', attemptId: 'a2', outcome: { kind: 'failed', reasonRef: 'reason:timeout@1' } });
    await p.recordAttemptResult({ runId: 'r1', attemptId: 'a3', outcome: { kind: 'unknown_outcome', uncertaintyRef: 'unc:no-receipt@1' } });

    const attempts = p.attemptsOf('r1');
    assert.equal(attempts.length, 3);
    assert.equal(attempts[0]?.outcome.kind, 'succeeded');
    assert.equal(attempts[1]?.outcome.kind, 'failed');
    assert.equal(attempts[2]?.outcome.kind, 'unknown_outcome');
    assert.notEqual(attempts[2]?.outcome.kind, 'failed', '「没有信号」不等于「负结果」');
    p.close();
  });

  it('不存在的 run：loadRun 抛 RunNotFoundError，recover 返回 undefined', async () => {
    const { dbPath } = makeTempDb('parity-missing');
    const p = newSqlitePort(dbPath);
    await assert.rejects(() => p.loadRun('nope'), (e: unknown) => e instanceof RunNotFoundError);
    assert.equal(await p.recover('nope'), undefined);
    await assert.rejects(
      () => p.commitTransition({ runId: 'nope', expectedRevision: 0, nextState: 'RUNNING', events: [], pendingCommands: [] }),
      (e: unknown) => e instanceof RunNotFoundError,
    );
    p.close();
  });
});