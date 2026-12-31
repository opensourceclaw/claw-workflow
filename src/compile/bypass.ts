/**
 * 透明 No-op 的注册表验证（复验 P0-1 的最小修复）
 *
 * ── 为什么需要这个模块 ──
 *
 * 复验意见（2026-12-31, P0-1）指出：`pure_computation` **不能**推出
 * 「可以安全删除」。两个反例：
 *
 *   反例 A：纯计算产生下游必需的数据
 *     START → COMPUTE_RISK_SCORE → CHECK_RISK_SCORE → DEPLOY
 *     删掉 COMPUTE_RISK_SCORE 后，CHECK 的输入缺失；
 *     若宿主有默认值/回退逻辑，甚至可能继续触发 DEPLOY。
 *
 *   反例 B：1 入 1 出但出边带条件
 *     START → CHECK_APPROVAL_STATUS --[approved]--> EXECUTE_PROTECTED_ACTION
 *     缝合后条件语义丢失，变成无条件边。
 *
 * 复验给出的最小修复要求是：
 *   「上述空数组应由编译器和注册校验器对活动及其消费者进行验证；
 *     不可仅凭 Profile 作者填写空数组便自动发放透明裁剪许可。」
 *
 * ── 本模块的取舍 ──
 *
 * F1 没有数据流分析，所以**放弃**「静态证明透明」这条路径，改为：
 *
 *   1. 活动显式声明 `bypassContract`（只带 registrationRef，不带任何
 *      由作者自证的空数组）；
 *   2. 编译期用注入的 `BypassRegistry` 解析该引用，拿到一条已核验记录；
 *   3. 编译期**重新检查**记录里的三张表（消费输出 / 状态效果 / Guard 依赖）
 *      全为空 —— 不信任注册表的自报；
 *   4. 再独立检查类型层可见的事实：无 outputs、两端无 guardRef、
 *      effectKind 为 pure_computation、无任何能力、无核对配置、1:1；
 *   5. 任一条不成立，或**没有注入注册表** → Fail Closed，不缝合。
 *
 * 第 5 条是最重要的：默认配置下（无注册表）**没有任何活动可以被缝合**。
 * 这是刻意的 —— 「拒绝一个合法的优化」比「放行一条未经证明的路径」便宜得多。
 *
 * ── 明确的威胁模型边界（必须写进文档，不能假装不存在）──
 *
 * 若「活动清单」和「注册表」同时说谎（活动实际产出下游数据但既没声明
 * outputs，注册记录也谎称三表为空），F1 **无法**发现。这不是本模块的
 * 实现缺陷，而是「没有数据流分析」的固有限制。它必须在文档里作为
 * 能力范围限制写清楚，而不是被暗示成已解决。
 */

import type {
  ActivitySpec,
  VerifiedNoOpRegistration,
  WorkflowSpec,
} from '../types/spec.ts';

/**
 * 注册表端口。
 *
 * 宿主负责提供实现（真实场景应接一个有版本、有审批、有审计的注册表）。
 * 编译期只依赖这个窄接口。
 */
export interface BypassRegistry {
  /** 解析注册引用；解析不到必须返回 undefined（不得抛错、不得返回部分记录）。 */
  resolve(registrationRef: string): VerifiedNoOpRegistration | undefined;
}

/**
 * 测试与最小可用实现用的内存注册表。
 *
 * ⚠️ 生产环境不应直接用它 —— 它不做任何审批与审计，
 * 只把「谁先注册谁就赢」这件事做对。
 */
export class InMemoryBypassRegistry implements BypassRegistry {
  readonly #entries = new Map<string, VerifiedNoOpRegistration>();

  register(entry: VerifiedNoOpRegistration): void {
    this.#entries.set(entry.registrationRef, entry);
  }

  resolve(registrationRef: string): VerifiedNoOpRegistration | undefined {
    return this.#entries.get(registrationRef);
  }
}

/**
 * 无法缝合的原因分类（复验要求：不同失败模式用不同错误码）。
 */
export type BypassRejectionCode =
  /** 没有注入注册表 —— 默认状态，任何裁剪都不缝合。 */
  | 'NO_BYPASS_REGISTRY'
  /** 活动没有声明 bypassContract。 */
  | 'NO_BYPASS_CONTRACT'
  /** 声明了但注册表解析不到（或记录的 activityId 对不上）。 */
  | 'BYPASS_UNVERIFIED'
  /** 注册记录的三张表并非全空 —— 该活动并非真正的 No-op。 */
  | 'BYPASS_NOT_NOOP'
  /** 活动声明了 outputs（反例 A）。 */
  | 'PRODUCES_REQUIRED_OUTPUT'
  /** 入边或出边带 Guard，缝合会丢失条件语义（反例 B）。 */
  | 'GUARDED_EDGE_FLATTENING';

export interface BypassRejection {
  ok: false;
  code: BypassRejectionCode;
  reason: string;
}

export interface BypassAcceptance {
  ok: true;
  registration: VerifiedNoOpRegistration;
}

export type BypassVerdict = BypassAcceptance | BypassRejection;

/** 三张表必须为空 —— 编译期复核，不信任注册表自报。 */
function assertNoOpTables(
  reg: VerifiedNoOpRegistration,
): BypassRejection | undefined {
  const offenders: string[] = [];
  if (reg.consumedOutputRefs.length > 0) {
    offenders.push(`consumedOutputRefs=[${reg.consumedOutputRefs.join(', ')}]`);
  }
  if (reg.requiredStateEffects.length > 0) {
    offenders.push(`requiredStateEffects=[${reg.requiredStateEffects.join(', ')}]`);
  }
  if (reg.guardDependencies.length > 0) {
    offenders.push(`guardDependencies=[${reg.guardDependencies.join(', ')}]`);
  }
  if (offenders.length > 0) {
    return {
      ok: false,
      code: 'BYPASS_NOT_NOOP',
      reason:
        `注册记录自述该活动并非 No-op：${offenders.join('；')} —— ` +
        `删除它会改变数据/状态/控制流语义`,
    };
  }
  return undefined;
}

/**
 * 判定一个活动是否可以依据注册契约被证明为透明 No-op。
 *
 * 只回答「No-op 契约」这一问；1:1、义务、效应性质等结构判据
 * 由 compile.ts 的 canStitchTransparently 负责。
 */
export function verifyBypass(
  activity: ActivitySpec,
  registry: BypassRegistry | undefined,
): BypassVerdict {
  // 没有注册表 = 没有任何东西可以被证明。这是默认状态。
  if (registry === undefined) {
    return {
      ok: false,
      code: 'NO_BYPASS_REGISTRY',
      reason:
        '未注入 BypassRegistry —— 无法核验任何 No-op 注册，' +
        '因此不缝合任何被裁节点（Fail Closed）',
    };
  }

  const contract = activity.bypassContract;
  if (contract === undefined) {
    return {
      ok: false,
      code: 'NO_BYPASS_CONTRACT',
      reason:
        '活动未声明 bypassContract —— ' +
        'pure_computation 不能推出「可安全删除」（复验 P0-1）',
    };
  }

  const registration = registry.resolve(contract.registrationRef);
  if (registration === undefined) {
    return {
      ok: false,
      code: 'BYPASS_UNVERIFIED',
      reason:
        `注册引用 ${contract.registrationRef} 无法解析为已核验记录 —— ` +
        `作者自述不算证明`,
    };
  }

  if (registration.activityId !== activity.id) {
    return {
      ok: false,
      code: 'BYPASS_UNVERIFIED',
      reason:
        `注册记录归属 ${registration.activityId}，与活动 ${activity.id} 不符 —— ` +
        `不得把它人的 No-op 证明借给本活动`,
    };
  }

  if (registration.kind !== 'transparent_noop') {
    return {
      ok: false,
      code: 'BYPASS_UNVERIFIED',
      reason: `注册记录 kind=${registration.kind}，不是 transparent_noop`,
    };
  }

  const tables = assertNoOpTables(registration);
  if (tables !== undefined) return tables;

  return { ok: true, registration };
}

/**
 * 反例 A 的类型层防护：活动只要声明了输出，就不可能透明。
 *
 * 注意这不是完备检测 —— 没声明 outputs 不等于没有输出。
 * 完备性靠注册表（见 verifyBypass）。
 */
export function declaresOutputs(activity: ActivitySpec): boolean {
  return activity.outputs !== undefined && activity.outputs.length > 0;
}

/**
 * 反例 B 的类型层防护：入边或出边带 Guard 时，缝合会把条件语义
 * 压成无条件边。返回导致拒绝的那条边（若有）。
 */
export function findGuardedIncidentEdge(
  activityId: string,
  spec: WorkflowSpec,
): { from: string; to: string; guardId: string } | undefined {
  for (const t of spec.transitions) {
    if (t.from !== activityId && t.to !== activityId) continue;
    if (t.guardRef === undefined) continue;
    return { from: t.from, to: t.to, guardId: `${t.guardRef.id}@${t.guardRef.version}` };
  }
  return undefined;
}
