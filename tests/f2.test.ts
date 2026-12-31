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
  it('PENDING → 派发，且必须在宿主 PEP 重新校验', async () => {
    const [a] = recoverPlan([cmd({ status: 'PENDING' })]);
    assert.equal(a?.kind, 'DISPATCH_AFTER_AUTH');
    if (a?.kind === 'DISPATCH_AFTER_AUTH') {
      assert.equal(a.requiresHostPepCheck, true);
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

  it('UNKNOWN_OUTCOME → 优先核对（不是直接升级）', async () => {
    const [a] = recoverPlan([cmd({ status: 'UNKNOWN_OUTCOME' })]);
    // 评审纠正：应优先 Reconciliation，无法确认才升级。
    assert.equal(a?.kind, 'RECONCILE');
    assert.notEqual(a?.kind, 'DISPATCH_AFTER_AUTH');
    assert.notEqual(a?.kind, 'EVALUATE_RETRY_POLICY');
  });

  it('FAILED_CONFIRMED → 评估重试策略（不是直接重试）', async () => {
    const [a] = recoverPlan([cmd({ status: 'FAILED_CONFIRMED' })]);
    assert.equal(a?.kind, 'EVALUATE_RETRY_POLICY');
    if (a?.kind === 'EVALUATE_RETRY_POLICY') {
      // 四项检查缺一不可
      assert.deepEqual(
        [...a.requiredChecks].sort(),
        ['backoff', 'idempotency', 'liveAuthorization', 'retryBudget'],
      );
    }
  });

  it('ABANDONED → BLOCK，不得推断未执行', async () => {
    const [a] = recoverPlan([cmd({ status: 'ABANDONED' })]);
    // 评审纠正：ABANDONED 是处置状态，不是操作事实。
    assert.equal(a?.kind, 'BLOCK');
    assert.notEqual(a?.kind, 'DO_NOT_REEXECUTE');
  });

  it('混合状态：每条命令得到不同动作（证明不是无脑重放）', async () => {
    const actions = recoverPlan([
      cmd({ commandId: 'a', status: 'PENDING' }),
      cmd({ commandId: 'b', status: 'IN_FLIGHT' }),
      cmd({ commandId: 'c', status: 'UNKNOWN_OUTCOME' }),
      cmd({ commandId: 'd', status: 'SUCCEEDED' }),
      cmd({ commandId: 'e', status: 'FAILED_CONFIRMED' }),
      cmd({ commandId: 'f', status: 'ABANDONED' }),
    ]);
    const kinds = actions.map((x) => x.kind);
    assert.deepEqual(kinds, [
      'DISPATCH_AFTER_AUTH',
      'RECONCILE',
      'RECONCILE',          // UNKNOWN 也走核对
      'DO_NOT_REEXECUTE',
      'EVALUATE_RETRY_POLICY',
      'BLOCK',
    ]);
    // 关键：6 条命令里只有 1 条会被派发
    assert.equal(kinds.filter((k) => k === 'DISPATCH_AFTER_AUTH').length, 1);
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

// ─────────────────────────────────────────────────────────────
// 尝试结果类型（复验 D-5：EvaluationHandoff 的 constituent 类型来源）
//   输入端必须由 kernel 定义，且 unknown_outcome ≠ failed。
// ─────────────────────────────────────────────────────────────

describe('ActivityAttemptOutcome 类型契约', () => {
  it('三种结局都能被记录，且原样保留（不丢信息）', async () => {
    const port = await newPort();
    await port.commitTransition({
      runId: 'r1',
      expectedRevision: 0,
      nextState: 'RUNNING',
      events: [],
      pendingCommands: [],
    });

    await port.recordAttemptResult({
      runId: 'r1',
      attemptId: 'a1',
      outcome: { kind: 'succeeded', detail: { value: 1 } },
    });
    await port.recordAttemptResult({
      runId: 'r1',
      attemptId: 'a2',
      outcome: { kind: 'failed', reasonRef: 'reason:timeout@1' },
    });
    await port.recordAttemptResult({
      runId: 'r1',
      attemptId: 'a3',
      outcome: { kind: 'unknown_outcome', uncertaintyRef: 'unc:no-receipt@1' },
    });

    const attempts = port.attemptsOf('r1');
    assert.equal(attempts.length, 3);
    assert.equal(attempts[0]?.outcome.kind, 'succeeded');
    assert.equal(attempts[1]?.outcome.kind, 'failed');
    assert.equal(attempts[2]?.outcome.kind, 'unknown_outcome');
  });

  it('unknown_outcome 与 failed 是可区分的两种 kind（不得混同）', async () => {
    const port = await newPort();
    await port.commitTransition({
      runId: 'r1',
      expectedRevision: 0,
      nextState: 'RUNNING',
      events: [],
      pendingCommands: [],
    });
    await port.recordAttemptResult({
      runId: 'r1',
      attemptId: 'a1',
      outcome: { kind: 'unknown_outcome', uncertaintyRef: 'unc:x@1' },
    });
    const [first] = port.attemptsOf('r1');
    assert.notEqual(first?.outcome.kind, 'failed');
    // 「没有信号」不等于「负结果」——这是 eva 契约 partial/neutral 区分的同一原则
    assert.equal(first?.outcome.kind, 'unknown_outcome');
  });
});
