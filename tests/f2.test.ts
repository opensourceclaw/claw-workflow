/**
 * F2 测试 —— WorkflowPersistencePort 契约
 *
 * 重点验证三件事（都是 ChatGPT 指出的）：
 *   GP-2  CAS：并发写入必须被拒绝
 *   GP-1  原子性：失败的提交不得留下部分写入
 *   GP-3  恢复分类：不同 status 必须走不同动作，绝不能"无脑重放"
 */

import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';

import {
  MemoryPersistencePort,
  recoverPlan,
} from '../src/state/memory.ts';
import {
  RevisionConflictError,
  type WorkflowCommand,
} from '../src/state/types.ts';

function cmd(over: Partial<WorkflowCommand> = {}): WorkflowCommand {
  return {
    commandId: 'c1',
    runId: 'r1',
    activityId: 'A1',
    idempotencyKey: 'idem-1',
    status: 'PENDING',
    obligationIds: [],
    createdAt: '2026-12-31T00:00:00Z',
    ...over,
  };
}

async function newPort(): Promise<MemoryPersistencePort> {
  const port = new MemoryPersistencePort({ now: () => '2026-12-31T00:00:00Z' });
  await port.createRun('r1', 'sha256:plan-1');
  return port;
}

describe('GP-2 CAS', () => {
  it('正确的 expectedRevision 提交成功，revision 递增', async () => {
    const port = await newPort();
    const r = await port.commitTransition({
      runId: 'r1',
      expectedRevision: 0,
      nextState: 'RUNNING',
      events: [],
      pendingCommands: [cmd()],
    });
    assert.equal(r.revision, 1);
    const snap = await port.loadRun('r1');
    assert.equal(snap.state, 'RUNNING');
    assert.equal(snap.revision, 1);
  });

  it('过期的 expectedRevision → 抛 RevisionConflictError', async () => {
    const port = await newPort();
    await port.commitTransition({
      runId: 'r1', expectedRevision: 0, nextState: 'RUNNING', events: [], pendingCommands: [],
    });

    await assert.rejects(
      () =>
        port.commitTransition({
          runId: 'r1', expectedRevision: 0, nextState: 'FAILED', events: [], pendingCommands: [],
        }),
      (e: unknown) => e instanceof RevisionConflictError,
    );
  });

  it('CAS 失败不留下部分写入', async () => {
    const port = await newPort();
    await port.commitTransition({
      runId: 'r1', expectedRevision: 0, nextState: 'RUNNING', events: [], pendingCommands: [],
    });

    const before = await port.loadRun('r1');
    await assert.rejects(() =>
      port.commitTransition({
        runId: 'r1',
        expectedRevision: 0,
        nextState: 'FAILED',
        events: [{ eventId: 'e9', runId: 'r1', kind: 'should-not-land', at: 'x', payload: {} }],
        pendingCommands: [cmd({ commandId: 'should-not-land' })],
      }),
    );

    const after = await port.loadRun('r1');
    assert.equal(after.state, before.state);
    assert.equal(after.events.length, before.events.length);
    assert.equal(after.commands.length, before.commands.length);
  });
});

describe('GP-1 原子写入', () => {
  it('状态、事件、命令在同一次提交里全部写入', async () => {
    const port = await newPort();
    await port.commitTransition({
      runId: 'r1',
      expectedRevision: 0,
      nextState: 'RUNNING',
      events: [{ eventId: 'e1', runId: 'r1', kind: 'run.started', at: 'x', payload: {} }],
      pendingCommands: [cmd({ commandId: 'c1' }), cmd({ commandId: 'c2' })],
    });
    const snap = await port.loadRun('r1');
    assert.equal(snap.state, 'RUNNING');
    assert.equal(snap.events.length, 1);
    assert.equal(snap.commands.length, 2);
  });
});

describe('GP-3 恢复分类', () => {
  it('PENDING → 派发，且必须重新检查授权', async () => {
    const [a] = recoverPlan([cmd({ status: 'PENDING' })]);
    assert.equal(a?.kind, 'DISPATCH');
    if (a?.kind === 'DISPATCH') {
      assert.equal(a.requiresAuthorizationCheck, true);
    }
  });

  it('IN_FLIGHT → 核对，不凭超时认定失败', async () => {
    const [a] = recoverPlan([cmd({ status: 'IN_FLIGHT' })]);
    assert.equal(a?.kind, 'RECONCILE');
  });

  it('SUCCEEDED → 绝不重新执行', async () => {
    const [a] = recoverPlan([cmd({ status: 'SUCCEEDED' })]);
    assert.equal(a?.kind, 'DO_NOT_REEXECUTE');
  });

  it('UNKNOWN_OUTCOME → 升级，禁止自动重试', async () => {
    const [a] = recoverPlan([cmd({ status: 'UNKNOWN_OUTCOME' })]);
    assert.equal(a?.kind, 'ESCALATE');
    // 明确断言：不是 DISPATCH，不是 RETRY
    assert.notEqual(a?.kind, 'DISPATCH');
    assert.notEqual(a?.kind, 'RETRY_PER_POLICY');
  });

  it('FAILED_CONFIRMED → 按策略重试', async () => {
    const [a] = recoverPlan([cmd({ status: 'FAILED_CONFIRMED' })]);
    assert.equal(a?.kind, 'RETRY_PER_POLICY');
  });

  it('混合状态：每条命令得到不同动作（证明不是无脑重放）', async () => {
    const actions = recoverPlan([
      cmd({ commandId: 'a', status: 'PENDING' }),
      cmd({ commandId: 'b', status: 'IN_FLIGHT' }),
      cmd({ commandId: 'c', status: 'UNKNOWN_OUTCOME' }),
      cmd({ commandId: 'd', status: 'SUCCEEDED' }),
    ]);
    const kinds = actions.map((x) => x.kind);
    assert.deepEqual(kinds, ['DISPATCH', 'RECONCILE', 'ESCALATE', 'DO_NOT_REEXECUTE']);
    // 关键：4 条命令里只有 1 条会被派发
    assert.equal(kinds.filter((k) => k === 'DISPATCH').length, 1);
  });
});

describe('listPendingCommands 只返回需关注的命令', () => {
  it('排除 SUCCEEDED 与 ABANDONED', async () => {
    const port = await newPort();
    await port.commitTransition({
      runId: 'r1',
      expectedRevision: 0,
      nextState: 'RUNNING',
      events: [],
      pendingCommands: [
        cmd({ commandId: 'p', status: 'PENDING' }),
        cmd({ commandId: 'f', status: 'IN_FLIGHT' }),
        cmd({ commandId: 'u', status: 'UNKNOWN_OUTCOME' }),
        cmd({ commandId: 's', status: 'SUCCEEDED' }),
        cmd({ commandId: 'x', status: 'ABANDONED' }),
      ],
    });
    const pending = await port.listPendingCommands('r1');
    assert.deepEqual(pending.map((c) => c.commandId).sort(), ['f', 'p', 'u']);
  });
});
