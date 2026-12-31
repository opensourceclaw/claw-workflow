/**
 * 恢复/派发执行器模拟 —— S3–S6 的测试基础设施。
 *
 * ⚠️ 桩声明（任务书 §4）：本文件的所有桩都是测试桩，不是真实实现：
 *   - StubPep            模拟宿主 PEP 授权 —— 不是真实 claw-gov
 *   - StubExternalTool   模拟有外部副作用的工具 —— 计数并记录效果
 *   - StubReconciliation 模拟核对查询
 *
 * 执行器本身是协议忠实的（这部分不是桩，是被测逻辑的驱动）：
 *   - 按 recoverPlan 的分类执行，绝不无脑重放；
 *   - 派发必须先过 PEP（DISPATCH_AFTER_AUTH.requiresHostPepCheck）；
 *   - 外部调用之前必须先把命令 claim 成 IN_FLIGHT 并提交（S3 时序）；
 *   - 回写是独立的一次 commitTransition。
 */

import { recoverPlan, type RecoveryAction } from '../../src/state/memory.ts';
import type {
  CommitTransitionInput,
  WorkflowCommand,
  WorkflowPersistencePort,
} from '../../src/state/types.ts';

/** ⚠️ 桩：模拟宿主 PEP。 */
export class StubPep {
  public calls = 0;
  public deny = false;

  async authorize(_ctx: {
    runId: string;
    activityId: string;
    idempotencyKey: string;
  }): Promise<boolean> {
    this.calls += 1;
    return !this.deny;
  }
}

/** ⚠️ 桩：模拟有外部副作用的工具。按 idempotencyKey 计数效果。 */
export class StubExternalTool {
  public calls = 0;
  public readonly effectsByKey = new Map<string, number>();

  /**
   * @internal 测试钩子 —— S3「外部调用前已提交」的观察点：
   * 在效果被记录之前 await，测试可在此经第二连接读库断言 claim 已提交。
   */
  public onInvoke?: (idempotencyKey: string) => void | Promise<void>;

  async invoke(idempotencyKey: string): Promise<'succeeded'> {
    await this.onInvoke?.(idempotencyKey);
    this.calls += 1;
    this.effectsByKey.set(idempotencyKey, (this.effectsByKey.get(idempotencyKey) ?? 0) + 1);
    return 'succeeded';
  }
}

/** ⚠️ 桩：模拟核对查询。 */
export class StubReconciliation {
  public readonly queries: string[] = [];

  async query(ref: string): Promise<'unknown'> {
    this.queries.push(ref);
    return 'unknown';
  }
}

export interface ExecutorStubs {
  pep: StubPep;
  external: StubExternalTool;
  reconciliation: StubReconciliation;
}

export interface RecoveryOutcome {
  /** recoverPlan 对快照中全部命令的分类结果。 */
  actions: RecoveryAction[];
  /** 真正派发（且回写成功）的 commandId。 */
  dispatched: string[];
  /** 被 PEP 拒绝的 commandId。 */
  blockedByPep: string[];
  /** 走了核对的 commandId。 */
  reconciled: string[];
}

const FIXED_AT = '2026-12-31T00:00:00Z';

/**
 * 对一个 run 执行完整的恢复循环：recover → 分类 → 按类执行。
 * 每次 commitTransition 前重读 revision（CAS 正确推进）。
 */
export async function recoverAndExecute(
  port: WorkflowPersistencePort,
  runId: string,
  stubs: ExecutorStubs,
): Promise<RecoveryOutcome> {
  const snap = await port.recover(runId);
  const out: RecoveryOutcome = { actions: [], dispatched: [], blockedByPep: [], reconciled: [] };
  if (snap === undefined) return out;
  out.actions = recoverPlan(snap.commands);

  for (const action of out.actions) {
    switch (action.kind) {
      case 'DISPATCH_AFTER_AUTH': {
        // S6：派发前必须重新过 PEP —— 不复用任何历史授权结论。
        if (action.requiresHostPepCheck) {
          const allowed = await stubs.pep.authorize({
            runId,
            activityId: action.command.activityId,
            idempotencyKey: action.command.idempotencyKey,
          });
          if (!allowed) {
            out.blockedByPep.push(action.command.commandId);
            break;
          }
        }
        // S3 时序：claim（IN_FLIGHT）先于外部调用提交。
        await commitCommand(port, runId, { ...action.command, status: 'IN_FLIGHT' }, 'command.claimed');
        const outcome = await stubs.external.invoke(action.command.idempotencyKey);
        // 回写：独立提交。
        await commitCommand(
          port,
          runId,
          { ...action.command, status: outcome === 'succeeded' ? 'SUCCEEDED' : 'FAILED_CONFIRMED' },
          'command.settled',
        );
        out.dispatched.push(action.command.commandId);
        break;
      }
      case 'RECONCILE': {
        // S4②/S5：未知结果走核对，绝不转化为重放或失败。
        const ref = action.command.reconciliationRef ?? action.command.commandId;
        await stubs.reconciliation.query(ref);
        out.reconciled.push(action.command.commandId);
        break;
      }
      case 'EVALUATE_RETRY_POLICY': {
        // S5：确认失败 ≠ 直接重试。桩策略默认不重试
        // （真实评估需要 idempotency/retryBudget/backoff/liveAuthorization 四项，
        //  见 recoverPlan 的 requiredChecks）。
        break;
      }
      case 'BLOCK':
      case 'WAIT':
      case 'ESCALATE':
      case 'DO_NOT_REEXECUTE':
        // 不派发、不核对——按分类静置。
        break;
    }
  }
  return out;
}

async function commitCommand(
  port: WorkflowPersistencePort,
  runId: string,
  command: WorkflowCommand,
  eventKind: string,
): Promise<void> {
  const cur = await port.loadRun(runId);
  const input: CommitTransitionInput = {
    runId,
    expectedRevision: cur.revision,
    nextState: cur.state,
    events: [
      {
        eventId: `${eventKind}:${command.commandId}:r${cur.revision + 1}`,
        runId,
        kind: eventKind,
        at: FIXED_AT,
        payload: { commandId: command.commandId, status: command.status },
      },
    ],
    pendingCommands: [command],
  };
  await port.commitTransition(input);
}