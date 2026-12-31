/**
 * 透明 No-op 的注册表验证（复验 P0-1 收口 · 第二轮加固）
 *
 * ── 为什么需要这个模块 ──
 *
 * 复验意见（2026-12-31 初版）指出：`pure_computation` **不能**推出
 * 「可以安全删除」。两个反例：
 *
 *   反例 A：纯计算产出下游必需的数据（删掉后消费者失去输入）
 *   反例 B：1 入 1 出但出边带条件（缝合把条件边压成无条件边）
 *
 * ── 第二轮：记录合法 ≠ 有权删除「当前这个」活动 ──
 *
 * 最终复验（2026-12-31 晚）指出：即使三张表全空、记录结构正确，
 * 也**不能**凭记录内容证明「我被允许删除当前版本的这个具体 Activity」。
 * 新反例：
 *
 *   Activity X 最初 noop-handler@1.0（无输出），审核后注册 noop:X@1；
 *   后来实现换成 compute-risk-score@2.0（产出 riskScore），**id 没变**。
 *   只按 activityId 匹配，旧记录就能批准新实现。
 *
 * ⇒ 因此本模块的验证分两层：
 *
 *   **第一层（记录自身完整性）**：归属、kind、三张表全空
 *   **第二层（绑定到当前输入）**：specDigest 与当前 ActivitySpec 一致、
 *     rewriteRule 与编译器规则一致、issuerRef 属于宿主声明的可信签发方
 *
 * ── 信任边界（必须明说，不得暗示已解决）──
 *
 * 一个「任意用户传入、只实现了同样 TS 接口」的注册表 **不能**被视为可信。
 * 所以编译输入用的不是裸 `BypassRegistry`，而是 `BypassAuthority` ——
 * 宿主显式声明「我信任哪些签发方」，kernel 只检查记录的 issuerRef 落在其中。
 *
 * **F1 没有 PKI、没有签名验证。** 它保证的是「记录与当前输入一致」，
 * 不保证「记录本身是真的」。后者必须是宿主受控注入的责任。
 */

import { hashContent } from './canonical.ts';
import type {
  ActivitySpec,
  VerifiedNoOpRegistration,
  WorkflowSpec,
} from '../types/spec.ts';

/** 编译器认可的变换规则（注册必须授权同一个规则）。 */
export const BYPASS_REWRITE_RULE_ID = 'transparent-noop-bypass';
export const BYPASS_REWRITE_RULE_VERSION = '1.0.0';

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
 * 可信授权 —— 编译输入携带的、由**宿主**声明的信任配置。
 *
 * ⚠️ 关键区别（最终复验 §4.3 的原话）：
 * 「一个任意用户传入的 BypassRegistry，不能仅因为实现了相同的 TypeScript
 * 接口，就被视为可信注册表。」
 *
 * 所以 kernel 不接受裸 registry，而要求这个对象：
 * 它同时给出「注册表」和「我信任哪些签发方」。
 * 这是**结构性**约束 —— F1 无法密码学验证宿主是否说谎，
 * 但它把「可信注册表」从「一个可选参数」变成「一个必须显式声明的授权」。
 */
export interface BypassAuthority {
  registry: BypassRegistry;
  /** 宿主声明可信的签发方集合（空的集合 = 什么都不信任）。 */
  trustedIssuers: ReadonlySet<string>;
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
 * 计算一个活动定义的摘要 —— 注册绑定的依据。
 *
 * 只取该活动自身（不取全图），这样别的活动改动不会让本注册失效。
 */
export function activitySpecDigest(activity: ActivitySpec): string {
  return hashContent(activity);
}

/**
 * 无法缝合的原因分类（复验要求：不同失败模式用不同错误码）。
 */
export type BypassRejectionCode =
  /** 没有提供可信授权 —— 默认状态，任何裁剪都不缝合。 */
  | 'NO_BYPASS_AUTHORITY'
  /** 活动没有声明 bypassContract。 */
  | 'NO_BYPASS_CONTRACT'
  /** 声明了但注册表解析不到（或记录的 activityId 对不上）。 */
  | 'BYPASS_UNVERIFIED'
  /** 注册记录的三张表并非全空 —— 该活动并非真正的 No-op。 */
  | 'BYPASS_NOT_NOOP'
  /** specDigest 与当前活动定义不符 —— 注册针对的是旧实现（T1）。 */
  | 'BYPASS_STALE_REGISTRATION'
  /** issuerRef 不在宿主声明的可信签发方里（T3）。 */
  | 'BYPASS_UNTRUSTED_ISSUER'
  /** 注册授权的变换规则与编译器的规则不一致。 */
  | 'BYPASS_RULE_MISMATCH';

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
 *
 * ⚠️ 这个函数是**纯的**：只依赖传入的 activity 与 authority，
 * 不读全局状态。所以 K-3 可以用**原始 spec** 重新独立跑一遍，
 * 而不必采信编译器的结论（最终复验 §5.2 的要求）。
 */
export function verifyBypass(
  activity: ActivitySpec,
  authority: BypassAuthority | undefined,
  opts: { rewriteRuleId?: string; rewriteRuleVersion?: string } = {},
): BypassVerdict {
  // 没有可信授权 = 没有任何东西可以被证明。这是默认状态。
  if (authority === undefined) {
    return {
      ok: false,
      code: 'NO_BYPASS_AUTHORITY',
      reason:
        '未提供 BypassAuthority（可信注册表 + 可信签发方）—— ' +
        '无法核验任何 No-op 注册，因此不缝合任何被裁节点（Fail Closed）',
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

  const registration = authority.registry.resolve(contract.registrationRef);
  if (registration === undefined) {
    return {
      ok: false,
      code: 'BYPASS_UNVERIFIED',
      reason:
        `注册引用 ${contract.registrationRef} 无法解析为已核验记录 —— ` +
        `作者自述不算证明`,
    };
  }

  // ── 第一层：记录自身归属与完整性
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

  // ── 第二层：绑定到当前输入（最终复验 §4.2/§4.3）

  // ① 签发方可信性（T3：结构完整但来源不可信）
  if (!authority.trustedIssuers.has(registration.issuerRef)) {
    return {
      ok: false,
      code: 'BYPASS_UNTRUSTED_ISSUER',
      reason:
        `签发方 ${registration.issuerRef} 不在宿主声明的可信签发方集合内 —— ` +
        `结构完整不等于来源可信`,
    };
  }

  // ② 绑定当前活动定义（T1：过期注册 —— id 没变但实现换了）
  const currentDigest = activitySpecDigest(activity);
  if (registration.specDigest !== currentDigest) {
    return {
      ok: false,
      code: 'BYPASS_STALE_REGISTRATION',
      reason:
        `注册绑定的活动摘要 ${registration.specDigest} 与当前定义 ${currentDigest} 不符 —— ` +
        `该注册针对的是旧版实现，已被替换`,
    };
  }

  // ③ handler 绑定（宿主有独立 handler 代码时）
  if (
    registration.handlerRef !== undefined &&
    activity.handlerRef !== undefined &&
    registration.handlerRef !== activity.handlerRef
  ) {
    return {
      ok: false,
      code: 'BYPASS_STALE_REGISTRATION',
      reason:
        `注册绑定的 handler ${registration.handlerRef} 与当前 handler ` +
        `${activity.handlerRef} 不符`,
    };
  }

  // ④ 变换规则绑定
  const wantId = opts.rewriteRuleId ?? BYPASS_REWRITE_RULE_ID;
  const wantVer = opts.rewriteRuleVersion ?? BYPASS_REWRITE_RULE_VERSION;
  if (
    registration.rewriteRuleId !== wantId ||
    registration.rewriteRuleVersion !== wantVer
  ) {
    return {
      ok: false,
      code: 'BYPASS_RULE_MISMATCH',
      reason:
        `注册授权的是 ${registration.rewriteRuleId}@${registration.rewriteRuleVersion}，` +
        `编译器执行的是 ${wantId}@${wantVer}`,
    };
  }

  // ⑤ 审核证据必须存在（空字符串不算证据）
  if (registration.verificationEvidenceRef.trim() === '') {
    return {
      ok: false,
      code: 'BYPASS_UNVERIFIED',
      reason: '注册记录没有指向任何审核证据（verificationEvidenceRef 为空）',
    };
  }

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
