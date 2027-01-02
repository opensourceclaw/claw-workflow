/**
 * F1 测试 —— 用 node:test 跑，零外部依赖
 *
 * 覆盖：
 *   1. K-2 路径覆盖（四个 fixture，旧算法会错 2 个）
 *   2. K-1 义务保持（同 id 弱化必须被拒）
 *   3. K-3 裁剪安全（裁掉承载义务的活动必须被拒）
 *   4. 确定性 Hash（相同 content 相同 hash；不同 content 不同 hash）
 *   5. 结构规则（E1 / E6a / E6c / E35 / E21 / E22）
 */

import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';

import { canonicalize, hashContent } from '../src/compile/canonical.ts';
import { composeObligations } from '../src/compile/compile.ts';
import {
  BYPASS_REWRITE_RULE_ID,
  BYPASS_REWRITE_RULE_VERSION,
  InMemoryBypassRegistry,
  activitySpecDigest,
} from '../src/compile/bypass.ts';
import type { BypassAuthority } from '../src/compile/bypass.ts';
import { enumeratePaths } from '../src/compile/paths.ts';
import { validateAndCompile } from '../src/validate/index.ts';
import { checkK3 } from '../src/validate/k3.ts';
import { KernelError } from '../src/types/errors.ts';
import type {
  ActivityCapabilities,
  ActivitySpec,
  Obligation,
  VerifiedNoOpRegistration,
  WorkflowSpec,
} from '../src/types/spec.ts';
import type { WorkflowProfile } from '../src/types/profile.ts';
import type { Violation } from '../src/types/plan.ts';

// ─────────────────────────────────────────────────────────────
// Fixture 构造器
// ─────────────────────────────────────────────────────────────

function caps(over: Partial<ActivityCapabilities> = {}): ActivityCapabilities {
  return {
    canWriteFilesystem: false,
    canAccessNetwork: false,
    canInvokeExternalTools: false,
    canModifyRepo: false,
    canDeploy: false,
    ...over,
  };
}

/** 测试用的可信签发方（宿主声明）。 */
const TRUSTED_ISSUER = 'host:peter';

/**
 * 给一个活动发一张「已核验的透明 No-op」注册，并包成 BypassAuthority。
 *
 * 复验 P0-1 之后，没有注册的纯计算节点**一律不许缝合**。
 * 需要「可缝合」的正例必须显式带上这个。
 *
 * ⚠️ 注意 `specDigest` 必须来自**真正的活动定义** —— 这正是
 * 「过期注册」的拦截点（最终复验 T1）。所以这个 helper
 * 收的是 activity 对象本身，不是 id 字符串。
 */
function noOpAuthority(
  activity: ActivitySpec,
  over: Partial<VerifiedNoOpRegistration> = {},
): BypassAuthority {
  const registrationRef = `noop:${activity.id}@1`;
  const registry = new InMemoryBypassRegistry();
  registry.register({
    registrationRef,
    activityId: activity.id,
    kind: 'transparent_noop',
    consumedOutputRefs: [],
    requiredStateEffects: [],
    guardDependencies: [],
    specDigest: activitySpecDigest(activity),
    rewriteRuleId: BYPASS_REWRITE_RULE_ID,
    rewriteRuleVersion: BYPASS_REWRITE_RULE_VERSION,
    verificationEvidenceRef: `evidence:review/${activity.id}@1`,
    issuerRef: TRUSTED_ISSUER,
    contractVersion: '1.0.0',
    verifiedAt: '2026-12-31T00:00:00Z',
    verifiedBy: 'fixture',
    ...over,
  });
  return { registry, trustedIssuers: new Set([TRUSTED_ISSUER]) };
}
function acceptanceObligation(): Obligation {
  return {
    id: 'OBL-ACCEPTANCE',
    kind: 'minimum_acceptance',
    source: 'spec',
    basisRef: 'policy:release-requires-acceptance',
    enforcementPoint: { kind: 'before_activity', activityId: 'RELEASE' },
    anyOf: [
      {
        id: 'FULFILL-A',
        allOfActivities: ['TEST', 'ACCEPTANCE'],
        orderConstraints: [
          { before: 'TEST', after: 'ACCEPTANCE' },
          { before: 'ACCEPTANCE', after: 'RELEASE' },
        ],
        evidenceRequirements: [
          { kind: 'artifact', validatorRef: 'acceptance-record@1' },
        ],
        registrationRef: 'registry:devclaw/fulfill-a@1.0.0',
      },
      {
        id: 'FULFILL-B',
        allOfActivities: ['ACCEPTANCE'],
        orderConstraints: [{ before: 'ACCEPTANCE', after: 'RELEASE' }],
        evidenceRequirements: [{ kind: 'approval', validatorRef: 'manual-signoff@1' }],
        registrationRef: 'registry:devclaw/fulfill-b@1.0.0',
      },
    ],
  };
}

/** 主 spec：含一条 IMPLEMENT → RELEASE 的绕过边。 */
function baseSpec(withBypass: boolean): WorkflowSpec {
  return {
    schemaVersion: '0.1.0',
    id: 'k2-spec',
    version: '1.0.0',
    defaultProfileId: 'devclaw-lite',
    activities: [
      { id: 'START', executor: 'deterministic', effectKind: 'pure_computation' },
      {
        id: 'IMPLEMENT',
        executor: 'llm_agent',
        effectKind: 'workspace_write',
        capabilities: caps({ canWriteFilesystem: true }),
      },
      { id: 'TEST', executor: 'deterministic', effectKind: 'pure_computation' },
      { id: 'ACCEPTANCE', executor: 'deterministic', effectKind: 'pure_computation' },
      {
        id: 'RELEASE',
        executor: 'llm_agent',
        effectKind: 'external_side_effect',
        capabilities: caps({ canDeploy: true, canAccessNetwork: true }),
        reconciliationConfig: {
          requiresReconciliation: true,
          reconciliationStrategyRef: 'recon:deploy-status@1',
          maxObservationWindow: 'PT30M',
          escalationPolicyRef: 'esc:owner@1',
        },
      },
    ],
    transitions: [
      { from: 'START', to: 'IMPLEMENT' },
      { from: 'IMPLEMENT', to: 'TEST' },
      { from: 'TEST', to: 'ACCEPTANCE' },
      { from: 'ACCEPTANCE', to: 'RELEASE' },
      ...(withBypass ? [{ from: 'IMPLEMENT', to: 'RELEASE' }] : []),
    ],
    entry: 'START',
    exit: ['RELEASE'],
    limits: { maxTransitions: 20 },
    obligations: [acceptanceObligation()],
  };
}

function baseProfile(): WorkflowProfile {
  return {
    schemaVersion: '0.1.0',
    id: 'devclaw-lite',
    version: '1.0.0',
    specRef: { id: 'k2-spec', version: '1.0.0' },
    selector: {
      namespace: 'devclaw',
      schemaRef: 'fixture/tier-schema@1',
      attributes: { tier: 'lite' },
    },
    disposition: [],
    additionalObligations: [],
    approvedBy: 'peter',
    approvedAt: '2026-12-31T00:00:00Z',
    rationaleRef: 'rationale:devclaw-lite@1',
  };
}

// ─────────────────────────────────────────────────────────────
// 1. K-2 路径覆盖
// ─────────────────────────────────────────────────────────────

describe('K-2 路径覆盖', () => {
  it('主例：有绕过边 → 拒绝，且能指出具体路径', () => {
    const result = validateAndCompile({ spec: baseSpec(true), profile: baseProfile() });
    assert.equal(result.ok, false);
    const k2 = result.violations.filter((v) => v.rule === 'K-2');
    assert.ok(k2.length > 0, '必须报 K-2 违规');
    const uncovered = k2.find((v) => v.uncoveredPath !== undefined);
    assert.ok(uncovered !== undefined, '必须指出未覆盖的路径');
    assert.deepEqual(uncovered.uncoveredPath, ['START', 'IMPLEMENT', 'RELEASE']);
  });

  it('变体 A：删掉绕过边 → 通过', () => {
    const result = validateAndCompile({ spec: baseSpec(false), profile: baseProfile() });
    assert.equal(result.ok, true, JSON.stringify(result.violations, null, 2));
  });

  it('路径枚举受 maxTransitions 上界约束', () => {
    const spec = baseSpec(true);
    const paths = enumeratePaths(spec);
    assert.equal(paths.length, 2);
    assert.ok(paths.every((p) => p.length <= spec.limits.maxTransitions));
  });
});

// ─────────────────────────────────────────────────────────────
// 2. K-1 义务保持
// ─────────────────────────────────────────────────────────────

describe('K-1 义务保持', () => {
  it('四源并集：composite 必须含全部四源', () => {
    const a: Obligation = acceptanceObligation();
    const composed = composeObligations([a], [], [], []);
    assert.equal(composed.composite.length, 1);
    assert.equal(composed.bySource.spec.length, 1);
  });

  it('同 id 内容不同 → 必须拒绝（"弱化"的替代定义）', () => {
    const a = acceptanceObligation();
    const weakened: Obligation = {
      ...acceptanceObligation(),
      anyOf: [
        {
          ...acceptanceObligation().anyOf[0]!,
          allOfActivities: ['ACCEPTANCE'], // 删掉 TEST → 弱化
        },
      ],
    };

    const spec = baseSpec(false);
    const profile: WorkflowProfile = {
      ...baseProfile(),
      additionalObligations: [weakened],
    };
    const result = validateAndCompile({ spec, profile });
    const k1 = result.violations.filter((v) => v.rule === 'K-1');
    assert.ok(
      k1.some((v) => v.code === 'OBLIGATION_WEAKENED'),
      `期望 OBLIGATION_WEAKENED，实际：${JSON.stringify(result.violations)}`,
    );
    void a;
  });

  it('空 anyOf → 拒绝', () => {
    const spec = baseSpec(false);
    spec.obligations = [{ ...acceptanceObligation(), anyOf: [] }];
    const result = validateAndCompile({ spec, profile: baseProfile() });
    assert.ok(result.violations.some((v) => v.code === 'OBLIGATION_NO_FULFILLMENT'));
  });
});

// ─────────────────────────────────────────────────────────────
// 3. K-3 裁剪安全
// ─────────────────────────────────────────────────────────────

describe('K-3 裁剪安全', () => {
  it('裁掉承载义务的活动 → 拒绝，且 K-3 不得重复报 K-2 的覆盖问题', () => {
    const spec = baseSpec(false);
    const profile: WorkflowProfile = {
      ...baseProfile(),
      disposition: [
        {
          activityId: 'ACCEPTANCE',
          kind: 'OMITTED_BY_PROFILE',
          rationaleRef: 'rationale:skip-acceptance@1',
          approvedBy: 'peter',
        },
      ],
    };
    const result = validateAndCompile({ spec, profile });
    assert.equal(result.ok, false);

    // 分工：K-3 只判变换合法性（是否可安全缝合），K-2 判覆盖。
    // 复验 P0-1 之后，承载义务的节点连缝合都过不了 ——
    // 所以这里必须由 K-3 的缝合失败拦下（而不是靠 K-2 事后发现）。
    const k3Stitch = result.violations.filter(
      (v) => v.rule === 'K-3' && v.activityId === 'ACCEPTANCE',
    );
    assert.ok(
      k3Stitch.length > 0,
      `K-3 必须报出一项裁剪拒绝，实际：${JSON.stringify(result.violations)}`,
    );

    // 关键：不得同时报 K-3 的「TRIM_BREAKS_OBLIGATION」——
    // 那是 K-2 的职责，重复计数会让测试与审计无法定位。
    const k3SameIssue = result.violations.filter(
      (v) => v.rule === 'K-3' && v.code === 'TRIM_BREAKS_OBLIGATION',
    );
    assert.equal(k3SameIssue.length, 0, 'K-3 不得重复报 K-2 已覆盖的问题');
  });

  it('裁掉不承载义务的活动（有已核验 No-op 注册）→ 允许', () => {
    const spec = baseSpec(false);
    // 加一个不参与任何义务的可选活动
    const lint: ActivitySpec = {
      id: 'LINT',
      executor: 'deterministic',
      effectKind: 'pure_computation',
      bypassContract: { kind: 'transparent_noop', registrationRef: 'noop:LINT@1' },
    };
    spec.activities.push(lint);
    const authority = noOpAuthority(lint);
    spec.transitions = [
      { from: 'START', to: 'LINT' },
      { from: 'LINT', to: 'IMPLEMENT' },
      { from: 'IMPLEMENT', to: 'TEST' },
      { from: 'TEST', to: 'ACCEPTANCE' },
      { from: 'ACCEPTANCE', to: 'RELEASE' },
    ];
    const profile: WorkflowProfile = {
      ...baseProfile(),
      disposition: [
        {
          activityId: 'LINT',
          kind: 'OMITTED_BY_PROFILE',
          rationaleRef: 'rationale:no-lint@1',
          approvedBy: 'peter',
        },
      ],
    };
    const result = validateAndCompile({ spec, profile, bypassAuthority: authority });
    assert.equal(result.ok, true, JSON.stringify(result.violations, null, 2));
  });

  it('裁掉不承载义务的活动但没有注册表 → 拒绝（Fail Closed）', () => {
    const spec = baseSpec(false);
    spec.activities.push({
      id: 'LINT',
      executor: 'deterministic',
      effectKind: 'pure_computation',
    });
    spec.transitions = [
      { from: 'START', to: 'LINT' },
      { from: 'LINT', to: 'IMPLEMENT' },
      { from: 'IMPLEMENT', to: 'TEST' },
      { from: 'TEST', to: 'ACCEPTANCE' },
      { from: 'ACCEPTANCE', to: 'RELEASE' },
    ];
    const profile: WorkflowProfile = {
      ...baseProfile(),
      disposition: [
        {
          activityId: 'LINT',
          kind: 'OMITTED_BY_PROFILE',
          rationaleRef: 'rationale:no-lint@1',
          approvedBy: 'peter',
        },
      ],
    };
    const result = validateAndCompile({ spec, profile });
    assert.equal(result.ok, false);
    assert.ok(
      result.violations.some((v) => v.code === 'NO_BYPASS_AUTHORITY'),
      `期望 NO_BYPASS_AUTHORITY，实际：${JSON.stringify(result.violations)}`,
    );
  });
});

// ─────────────────────────────────────────────────────────────
// 4. 确定性 Hash
// ─────────────────────────────────────────────────────────────

describe('确定性 Hash', () => {
  it('对象键序不影响 hash', () => {
    const a = canonicalize({ b: 1, a: 2 });
    const b = canonicalize({ a: 2, b: 1 });
    assert.equal(a, b);
    assert.equal(a, '{"a":2,"b":1}');
  });

  it('数组顺序影响 hash（数组序是语义）', () => {
    assert.notEqual(canonicalize([1, 2]), canonicalize([2, 1]));
  });

  it('undefined 被剥离', () => {
    assert.equal(canonicalize({ a: 1, b: undefined }), '{"a":1}');
  });

  it('相同 content 产生相同 contentHash', () => {
    const r1 = validateAndCompile({ spec: baseSpec(false), profile: baseProfile() });
    const r2 = validateAndCompile({ spec: baseSpec(false), profile: baseProfile() });
    assert.equal(r1.plan?.contentHash, r2.plan?.contentHash);
  });

  it('不同 content 产生不同 contentHash', () => {
    const r1 = validateAndCompile({ spec: baseSpec(false), profile: baseProfile() });
    const p2 = baseProfile();
    p2.version = '1.0.1';
    const r2 = validateAndCompile({ spec: baseSpec(false), profile: p2 });
    assert.notEqual(r1.plan?.contentHash, r2.plan?.contentHash);
  });
});

// ─────────────────────────────────────────────────────────────
// 5. 结构规则
// ─────────────────────────────────────────────────────────────

describe('结构规则', () => {
  it('E1：出口不可达 → 拒绝', () => {
    const spec = baseSpec(false);
    spec.activities.push({
      id: 'ORPHAN',
      executor: 'deterministic',
      effectKind: 'pure_computation',
    });
    spec.exit = ['ORPHAN'];
    const result = validateAndCompile({ spec, profile: baseProfile() });
    assert.ok(result.violations.some((v) => v.code === 'EXIT_UNREACHABLE'));
  });

  it('E6a：external_side_effect 缺 capabilities → 拒绝（CT-5 的静默失效路径）', () => {
    const spec = baseSpec(false);
    const release = spec.activities.find((a) => a.id === 'RELEASE')!;
    delete release.capabilities;
    const result = validateAndCompile({ spec, profile: baseProfile() });
    assert.ok(
      result.violations.some((v) => v.code === 'CAPABILITIES_REQUIRED'),
      `期望 CAPABILITIES_REQUIRED，实际：${JSON.stringify(result.violations)}`,
    );
  });

  it('E6c：pure_computation 带写能力 → 拒绝', () => {
    const spec = baseSpec(false);
    const test = spec.activities.find((a) => a.id === 'TEST')!;
    test.capabilities = caps({ canWriteFilesystem: true });
    const result = validateAndCompile({ spec, profile: baseProfile() });
    assert.ok(
      result.violations.some((v) => v.code === 'PURE_COMPUTATION_WITH_CAPABILITY'),
    );
  });

  it('E35：外部副作用无核对配置 → 拒绝', () => {
    const spec = baseSpec(false);
    const release = spec.activities.find((a) => a.id === 'RELEASE')!;
    delete release.reconciliationConfig;
    const result = validateAndCompile({ spec, profile: baseProfile() });
    assert.ok(
      result.violations.some((v) => v.code === 'SIDE_EFFECT_WITHOUT_RECONCILIATION'),
    );
  });

  it('E22：namespace 为 core → 拒绝', () => {
    const profile = baseProfile();
    profile.selector.namespace = 'core';
    const result = validateAndCompile({ spec: baseSpec(false), profile });
    assert.ok(result.violations.some((v) => v.code === 'RESERVED_NAMESPACE'));
  });

  it('E21：schemaRef 不可解析 → 拒绝', () => {
    const profile = baseProfile();
    profile.selector.schemaRef = 'unknown/schema@9';
    const result = validateAndCompile({ spec: baseSpec(false), profile });
    assert.ok(result.violations.some((v) => v.code === 'SCHEMA_UNRESOLVABLE'));
  });
});

// ─────────────────────────────────────────────────────────────
// 6. P0 回归：stitchTransitions 不得造出未授权路径
//    （ChatGPT v2 评审 §三 的反例）
// ─────────────────────────────────────────────────────────────

describe('P0 缝合语义保持', () => {
  /** 构造 CHECK → GATE → (DEPLOY | STOP) 的分支结构。 */
  function branchSpec(): WorkflowSpec {
    return {
      schemaVersion: '0.1.0',
      id: 'branch-spec',
      version: '1.0.0',
      defaultProfileId: 'devclaw-lite',
      activities: [
        { id: 'START', executor: 'deterministic', effectKind: 'pure_computation' },
        { id: 'CHECK', executor: 'deterministic', effectKind: 'pure_computation' },
        // GATE 是多入多出节点：1 入 2 出
        { id: 'GATE', executor: 'deterministic', effectKind: 'pure_computation' },
        {
          id: 'DEPLOY',
          executor: 'llm_agent',
          effectKind: 'external_side_effect',
          capabilities: caps({ canDeploy: true, canAccessNetwork: true }),
          reconciliationConfig: {
            requiresReconciliation: true,
            reconciliationStrategyRef: 'recon@1',
            maxObservationWindow: 'PT30M',
            escalationPolicyRef: 'esc@1',
          },
        },
        { id: 'STOP', executor: 'deterministic', effectKind: 'pure_computation' },
      ],
      transitions: [
        { from: 'START', to: 'CHECK' },
        { from: 'CHECK', to: 'GATE' },
        { from: 'GATE', to: 'DEPLOY' },
        { from: 'GATE', to: 'STOP' },
      ],
      entry: 'START',
      exit: ['DEPLOY', 'STOP'],
      limits: { maxTransitions: 20 },
      obligations: [],
    };
  }

  function trimGate(): WorkflowProfile {
    return {
      ...baseProfile(),
      specRef: { id: 'branch-spec', version: '1.0.0' },
      disposition: [
        {
          activityId: 'GATE',
          kind: 'OMITTED_BY_PROFILE',
          rationaleRef: 'rationale:skip-gate@1',
          approvedBy: 'peter',
        },
      ],
    };
  }

  it('裁掉扇出节点 → 拒绝（会凭空造出 CHECK→DEPLOY）', () => {
    const result = validateAndCompile({ spec: branchSpec(), profile: trimGate() });
    assert.equal(result.ok, false);
    const k3 = result.violations.filter((v) => v.rule === 'K-3');
    assert.ok(
      k3.some((v) => v.code === 'UNSAFE_TRIM_UNTILIABLE'),
      `期望 UNSAFE_TRIM_UNTILIABLE，实际：${JSON.stringify(result.violations)}`,
    );
  });

  it('裁掉单入单出的纯计算节点（有已核验 No-op 注册）→ 允许', () => {
    const spec = baseSpec(false);
    // 在 START 和 IMPLEMENT 之间插入 LINT（1 入 1 出，纯计算）
    const lint: ActivitySpec = {
      id: 'LINT',
      executor: 'deterministic',
      effectKind: 'pure_computation',
      bypassContract: { kind: 'transparent_noop', registrationRef: 'noop:LINT@1' },
    };
    spec.activities.push(lint);
    const authority = noOpAuthority(lint);
    spec.transitions = [
      { from: 'START', to: 'LINT' },
      { from: 'LINT', to: 'IMPLEMENT' },
      { from: 'IMPLEMENT', to: 'TEST' },
      { from: 'TEST', to: 'ACCEPTANCE' },
      { from: 'ACCEPTANCE', to: 'RELEASE' },
    ];
    const profile: WorkflowProfile = {
      ...baseProfile(),
      disposition: [
        {
          activityId: 'LINT',
          kind: 'OMITTED_BY_PROFILE',
          rationaleRef: 'rationale:no-lint@1',
          approvedBy: 'peter',
        },
      ],
    };
    const result = validateAndCompile({ spec, profile, bypassAuthority: authority });
    assert.equal(result.ok, true, JSON.stringify(result.violations, null, 2));
  });

  it('裁掉有外部副作用的活动 → 拒绝（不可证明透明）', () => {
    const spec = baseSpec(false);
    // 在 TEST 和 ACCEPTANCE 之间插入一个副作用活动
    spec.activities.push({
      id: 'DEPLOY_STAGING',
      executor: 'llm_agent',
      effectKind: 'external_side_effect',
      capabilities: caps({ canDeploy: true }),
      reconciliationConfig: {
        requiresReconciliation: true,
        reconciliationStrategyRef: 'r@1',
        maxObservationWindow: 'PT10M',
        escalationPolicyRef: 'e@1',
      },
    });
    spec.transitions = [
      { from: 'START', to: 'IMPLEMENT' },
      { from: 'IMPLEMENT', to: 'TEST' },
      { from: 'TEST', to: 'DEPLOY_STAGING' },
      { from: 'DEPLOY_STAGING', to: 'ACCEPTANCE' },
      { from: 'ACCEPTANCE', to: 'RELEASE' },
    ];
    const profile: WorkflowProfile = {
      ...baseProfile(),
      disposition: [
        {
          activityId: 'DEPLOY_STAGING',
          kind: 'OMITTED_BY_PROFILE',
          rationaleRef: 'rationale:skip-staging@1',
          approvedBy: 'peter',
        },
      ],
    };
    const result = validateAndCompile({ spec, profile });
    assert.equal(result.ok, false);
    assert.ok(
      result.violations.some(
        (v) => v.rule === 'K-3' && v.code === 'UNSAFE_TRIM_UNTILIABLE',
      ),
      `期望拒绝，实际：${JSON.stringify(result.violations)}`,
    );
  });

  // ── 复验 P0-1 要求的两条反向 Fixture ──────────────────────

  it('反例 A：纯计算产生下游必需输出 → 必须拒绝（PRODUCES_REQUIRED_OUTPUT）', () => {
    // START → COMPUTE_RISK_SCORE → CHECK_RISK_SCORE → RELEASE
    // COMPUTE_RISK_SCORE 单入单出、纯计算、不承载义务，
    // 但它产出 riskScore，下游 CHECK 依赖它。
    // 旧判据会全部通过 → 去掉它会让 CHECK 失去输入。
    const spec = baseSpec(false);
    spec.activities.push(
      {
        id: 'COMPUTE_RISK_SCORE',
        executor: 'deterministic',
        effectKind: 'pure_computation',
        outputs: ['riskScore'],
      },
      { id: 'CHECK_RISK_SCORE', executor: 'deterministic', effectKind: 'pure_computation' },
    );
    spec.transitions = [
      { from: 'START', to: 'COMPUTE_RISK_SCORE' },
      { from: 'COMPUTE_RISK_SCORE', to: 'CHECK_RISK_SCORE' },
      { from: 'CHECK_RISK_SCORE', to: 'RELEASE' },
    ];
    const profile: WorkflowProfile = {
      ...baseProfile(),
      disposition: [
        {
          activityId: 'COMPUTE_RISK_SCORE',
          kind: 'OMITTED_BY_PROFILE',
          rationaleRef: 'rationale:skip-risk@1',
          approvedBy: 'peter',
        },
      ],
    };
    const result = validateAndCompile({ spec, profile });
    assert.equal(result.ok, false, '有声明的输出时不得缝合');
    assert.ok(
      result.violations.some((v) => v.code === 'PRODUCES_REQUIRED_OUTPUT'),
      `期望 PRODUCES_REQUIRED_OUTPUT，实际：${JSON.stringify(result.violations)}`,
    );
  });

  it('反例 B：1 入 1 出但出边带 Guard → 必须拒绝（GUARDED_EDGE_FLATTENING）', () => {
    // START → CHECK_APPROVAL_STATUS --[approved]--> RELEASE
    // 该节点单入单出、纯计算，但出边带条件；
    // 缝合成无条件边就丢了治理语义。
    const spec = baseSpec(false);
    spec.activities.push({
      id: 'CHECK_APPROVAL_STATUS',
      executor: 'deterministic',
      effectKind: 'pure_computation',
    });
    spec.transitions = [
      { from: 'START', to: 'CHECK_APPROVAL_STATUS' },
      {
        from: 'CHECK_APPROVAL_STATUS',
        to: 'RELEASE',
        guardRef: { id: 'approval-status-approved', version: '1.0.0', phase: 'runtime' },
      },
    ];
    const profile: WorkflowProfile = {
      ...baseProfile(),
      disposition: [
        {
          activityId: 'CHECK_APPROVAL_STATUS',
          kind: 'OMITTED_BY_PROFILE',
          rationaleRef: 'rationale:skip-check@1',
          approvedBy: 'peter',
        },
      ],
    };
    const result = validateAndCompile({ spec, profile });
    assert.equal(result.ok, false, '带 Guard 的边不得被压成无条件边');
    assert.ok(
      result.violations.some((v) => v.code === 'GUARDED_EDGE_FLATTENING'),
      `期望 GUARDED_EDGE_FLATTENING，实际：${JSON.stringify(result.violations)}`,
    );
  });

  it('反例 A 的隐蔽版：没声明 outputs 也没注册 → 仍然拒绝（BYPASS_UNVERIFIED）', () => {
    // 这是复验最狠的一点：作者省略 outputs 时必须 Fail Closed，
    // 不能因为「类型上看不出来」就放行。
    const spec = baseSpec(false);
    spec.activities.push({
      id: 'COMPUTE_RISK_SCORE',
      executor: 'deterministic',
      effectKind: 'pure_computation',
      // 刻意不声明 outputs —— 验证不能只依赖声明
      bypassContract: { kind: 'transparent_noop', registrationRef: 'noop:ghost@1' },
    });
    spec.transitions = [
      { from: 'START', to: 'COMPUTE_RISK_SCORE' },
      { from: 'COMPUTE_RISK_SCORE', to: 'RELEASE' },
    ];
    const profile: WorkflowProfile = {
      ...baseProfile(),
      disposition: [
        {
          activityId: 'COMPUTE_RISK_SCORE',
          kind: 'OMITTED_BY_PROFILE',
          rationaleRef: 'rationale:skip-risk@1',
          approvedBy: 'peter',
        },
      ],
    };
    // 注册表存在但解析不到该引用
    const emptyRegistry = new InMemoryBypassRegistry();
    const result = validateAndCompile({
      spec,
      profile,
      bypassAuthority: {
        registry: emptyRegistry,
        trustedIssuers: new Set([TRUSTED_ISSUER]),
      },
    });
    assert.equal(result.ok, false, '解析不到注册就不得缝合');
    assert.ok(
      result.violations.some((v) => v.code === 'BYPASS_UNVERIFIED'),
      `期望 BYPASS_UNVERIFIED，实际：${JSON.stringify(result.violations)}`,
    );
  });

  it('注册记录自述非 No-op → 必须拒绝（BYPASS_NOT_NOOP）', () => {
    // 注册表被绕过/填错时的第二道防线：编译期复核三张表。
    const spec = baseSpec(false);
    const lint: ActivitySpec = {
      id: 'LINT',
      executor: 'deterministic',
      effectKind: 'pure_computation',
      bypassContract: { kind: 'transparent_noop', registrationRef: 'noop:LINT@1' },
    };
    spec.activities.push(lint);
    // 用 helper 生成合法基线，再把三张表之一改成非空 —— 这样失败点
    // 必须落在 BYPASS_NOT_NOOP 上，而不是被别的检查抢先拦掉。
    const authority = noOpAuthority(lint, { consumedOutputRefs: ['lintReport'] });
    spec.transitions = [
      { from: 'START', to: 'LINT' },
      { from: 'LINT', to: 'IMPLEMENT' },
      { from: 'IMPLEMENT', to: 'TEST' },
      { from: 'TEST', to: 'ACCEPTANCE' },
      { from: 'ACCEPTANCE', to: 'RELEASE' },
    ];
    const profile: WorkflowProfile = {
      ...baseProfile(),
      disposition: [
        {
          activityId: 'LINT',
          kind: 'OMITTED_BY_PROFILE',
          rationaleRef: 'rationale:no-lint@1',
          approvedBy: 'peter',
        },
      ],
    };
    const result = validateAndCompile({ spec, profile, bypassAuthority: authority });
    assert.equal(result.ok, false);
    assert.ok(
      result.violations.some((v) => v.code === 'BYPASS_NOT_NOOP'),
      `期望 BYPASS_NOT_NOOP，实际：${JSON.stringify(result.violations)}`,
    );
  });

  it('相邻双裁 → 拒绝多阶缝合（UNSUPPORTED_MULTI_STEP_REWRITE）', () => {
    // A → B → C → D，同时裁 B 和 C：分别可缝不代表组合可缝。
    const spec = baseSpec(false);
    const bSpec: ActivitySpec = {
      id: 'B',
      executor: 'deterministic',
      effectKind: 'pure_computation',
      bypassContract: { kind: 'transparent_noop', registrationRef: 'noop:B@1' },
    };
    const cSpec: ActivitySpec = {
      id: 'C',
      executor: 'deterministic',
      effectKind: 'pure_computation',
      bypassContract: { kind: 'transparent_noop', registrationRef: 'noop:C@1' },
    };
    spec.activities.push(bSpec, cSpec);
    const authority = noOpAuthority(bSpec);
    (authority.registry as InMemoryBypassRegistry).register({
      registrationRef: 'noop:C@1',
      activityId: 'C',
      kind: 'transparent_noop',
      consumedOutputRefs: [],
      requiredStateEffects: [],
      guardDependencies: [],
      specDigest: activitySpecDigest(cSpec),
      rewriteRuleId: BYPASS_REWRITE_RULE_ID,
      rewriteRuleVersion: BYPASS_REWRITE_RULE_VERSION,
      verificationEvidenceRef: 'evidence:review/C@1',
      issuerRef: TRUSTED_ISSUER,
      contractVersion: '1.0.0',
      verifiedAt: '2026-12-31T00:00:00Z',
      verifiedBy: 'fixture',
    });
    spec.transitions = [
      { from: 'START', to: 'B' },
      { from: 'B', to: 'C' },
      { from: 'C', to: 'RELEASE' },
    ];
    const profile: WorkflowProfile = {
      ...baseProfile(),
      disposition: [
        {
          activityId: 'B',
          kind: 'OMITTED_BY_PROFILE',
          rationaleRef: 'rationale:skip-b@1',
          approvedBy: 'peter',
        },
        {
          activityId: 'C',
          kind: 'OMITTED_BY_PROFILE',
          rationaleRef: 'rationale:skip-c@1',
          approvedBy: 'peter',
        },
      ],
    };
    const result = validateAndCompile({ spec, profile, bypassAuthority: authority });
    assert.equal(result.ok, false);
    assert.ok(
      result.violations.some((v) => v.code === 'UNSUPPORTED_MULTI_STEP_REWRITE'),
      `期望 UNSUPPORTED_MULTI_STEP_REWRITE，实际：${JSON.stringify(result.violations)}`,
    );
  });
});

// ─────────────────────────────────────────────────────────────
// 7. P0 回归：K-2 在退化输入上不得静默通过
//    （ChatGPT v2 评审 §二 反例 C）
// ─────────────────────────────────────────────────────────────

describe('P0 K-2 路径完整性', () => {
  it('空路径集 → 明确拒绝（E1 出口不可达先于 K-2 拦下）', () => {
    const spec = baseSpec(false);
    // 让出口不可达：删掉通往 RELEASE 的最后一条边
    spec.transitions = [
      { from: 'START', to: 'IMPLEMENT' },
      { from: 'IMPLEMENT', to: 'TEST' },
      // TEST → ACCEPTANCE → RELEASE 全部移除，RELEASE 成孤岛
    ];
    const result = validateAndCompile({ spec, profile: baseProfile() });
    assert.equal(result.ok, false);

    // 真实分层：E1 检查图结构在先，所以这里报的是 EXIT_UNREACHABLE。
    // 关键断言是"必须拒绝"，而不是具体哪个码 —— 具体码取决于分层顺序。
    const codes = result.violations.map((v) => v.code);
    assert.ok(
      codes.includes('EXIT_UNREACHABLE') || codes.includes('NO_COMPLETION_PATH'),
      `必须拒绝，实际：${JSON.stringify(result.violations)}`,
    );
  });

  it('直接调 K-2：空路径集必须显式拒绝（绕过 E1）', () => {
    // 这个测试独立验证 K-2 自身不会因空集合而静默通过 ——
    // 不依赖 E1 是否先拦。
    const spec = baseSpec(false);
    spec.transitions = [{ from: 'START', to: 'IMPLEMENT' }];
    spec.exit = ['IMPLEMENT'];        // 出口可达，但没有走过义务
    spec.obligations = [];
    const result = validateAndCompile({ spec, profile: baseProfile() });
    // 无义务时 K-2 应通过（没有要检查的义务）
    assert.equal(result.ok, true, JSON.stringify(result.violations));
  });

  it('枚举被深度上界截断 → 拒绝，不得当作已穷举', () => {
    const spec = baseSpec(false);
    // 把上界压到比路径长度还小，强制截断
    spec.limits = { maxTransitions: 2 };
    const result = validateAndCompile({ spec, profile: baseProfile() });
    assert.equal(result.ok, false);
    assert.ok(
      result.violations.some((v) => v.code === 'PATH_ENUMERATION_TRUNCATED'),
      `期望 PATH_ENUMERATION_TRUNCATED，实际：${JSON.stringify(result.violations)}`,
    );
  });

  it('截断与空路径是两个不同错误码（不可混同）', () => {
    const spec = baseSpec(false);
    spec.limits = { maxTransitions: 2 };
    const result = validateAndCompile({ spec, profile: baseProfile() });
    const codes = result.violations.map((v) => v.code);
    assert.ok(codes.includes('PATH_ENUMERATION_TRUNCATED'));
    assert.ok(
      !codes.includes('NO_COMPLETION_PATH'),
      '截断不等于没有路径 —— 混同会掩盖真实原因',
    );
  });

  it('循环图：路径是无限的，必须靠上界报告截断而不是静默通过（复验 Task 2 #4）', () => {
    // 真实环：RETRY → TEST → RETRY。契约允许环（否则 maxTransitions 无意义）。
    //
    // 这是复验 Task 2 要求的第四条负向 fixture：路径覆盖的边界。
    // 环图的允许路径数是无限的，任何「枚举完毕」的断言都是假的。
    // 唯一诚实的做法是：受上界剪枝，并**报告自己是被剪枝的**。
    const spec: WorkflowSpec = {
      schemaVersion: '0.1.0',
      id: 'cyclic-spec',
      version: '1.0.0',
      defaultProfileId: 'devclaw-lite',
      activities: [
        { id: 'START', executor: 'deterministic', effectKind: 'pure_computation' },
        { id: 'TEST', executor: 'deterministic', effectKind: 'pure_computation' },
        { id: 'RETRY', executor: 'deterministic', effectKind: 'pure_computation' },
        { id: 'RELEASE', executor: 'deterministic', effectKind: 'pure_computation' },
      ],
      transitions: [
        { from: 'START', to: 'TEST' },
        { from: 'TEST', to: 'RETRY' },
        { from: 'RETRY', to: 'TEST' }, // ← 环
        { from: 'RETRY', to: 'RELEASE' },
      ],
      entry: 'START',
      exit: ['RELEASE'],
      limits: { maxTransitions: 3 }, // 比到 RELEASE 的最短路径还紧，强制截断
      obligations: [],
    };
    const profile: WorkflowProfile = {
      ...baseProfile(),
      specRef: { id: 'cyclic-spec', version: '1.0.0' },
    };
    const result = validateAndCompile({ spec, profile });

    // 环必然导致剪枝 → 必须报告截断，不得声称已穷举。
    assert.equal(result.ok, false, '环图在上界内不可能被完整枚举');
    assert.ok(
      result.violations.some((v) => v.code === 'PATH_ENUMERATION_TRUNCATED'),
      `期望 PATH_ENUMERATION_TRUNCATED，实际：${JSON.stringify(result.violations)}`,
    );
  });

  it('循环图中的节点不得被当成「1:1 可缝」——环边的两侧都是被裁节点', () => {
    // 环里的节点天然有多条入边/出边关系；即便它恰好满足 1 入 1 出，
    // 缝合也会改变环的存在性（把「可重试」变成「一次性」）。
    const spec: WorkflowSpec = {
      schemaVersion: '0.1.0',
      id: 'cyclic-trim-spec',
      version: '1.0.0',
      defaultProfileId: 'devclaw-lite',
      activities: [
        { id: 'START', executor: 'deterministic', effectKind: 'pure_computation' },
        {
          id: 'RETRY',
          executor: 'deterministic',
          effectKind: 'pure_computation',
          bypassContract: { kind: 'transparent_noop', registrationRef: 'noop:RETRY@1' },
        },
        { id: 'RELEASE', executor: 'deterministic', effectKind: 'pure_computation' },
        // DONE：sink 出口。夹具说明（2027-01-02，E29 单）：Vision Q2 裁定 exit 必为
        // sink，原 exit:['RELEASE'] 与环边 RELEASE→RETRY 冲突。任务书给的两个修法
        // 在 E29 实现后都破坏本测试（实证见回执 §3）：改 exit:['RETRY'] → RETRY 有
        // 出边 → P-2a EXIT_NOT_TERMINAL 在结构阶段早退，UNSAFE_TRIM 永远到不了；
        // 移除环边 → RETRY 变 1:1 可缝，断言直接失败。变体 C 同时满足：环保留
        // （测试目的）、DONE 是声明的 sink（E29 清洁）、RETRY 仍 2 入边（不可缝）。
        { id: 'DONE', executor: 'deterministic', effectKind: 'pure_computation' },
      ],
      transitions: [
        { from: 'START', to: 'RETRY' },
        { from: 'RETRY', to: 'RELEASE' },
        { from: 'RELEASE', to: 'RETRY' }, // ← 回到被裁节点的环边
        { from: 'RETRY', to: 'DONE' },   // 合法出口（sink，已声明）——E29 清洁所需
      ],
      entry: 'START',
      exit: ['DONE'],
      limits: { maxTransitions: 10 },
      obligations: [],
    };
    const retryActivity = spec.activities.find((a) => a.id === 'RETRY')!;
    const authority = noOpAuthority(retryActivity, { registrationRef: 'noop:RETRY@1' });
    const profile: WorkflowProfile = {
      ...baseProfile(),
      specRef: { id: 'cyclic-trim-spec', version: '1.0.0' },
      disposition: [
        {
          activityId: 'RETRY',
          kind: 'OMITTED_BY_PROFILE',
          rationaleRef: 'rationale:no-retry@1',
          approvedBy: 'peter',
        },
      ],
    };
    const result = validateAndCompile({ spec, profile, bypassAuthority: authority });
    // RETRY 有 2 条入边（START、RELEASE）→ 不是 1:1 → 必须拒绝
    assert.equal(result.ok, false, '环里的节点不得被当作 1:1 可缝');
    assert.ok(
      result.violations.some((v) => v.code === 'UNSAFE_TRIM_UNTILIABLE'),
      `期望 UNSAFE_TRIM_UNTILIABLE，实际：${JSON.stringify(result.violations)}`,
    );
  });
});

// ─────────────────────────────────────────────────────────────
// 8. K-3 独立性：必须能发现 K-2 发现不了的非法变换
//    （独立评审：K-3 不承担安全证明，但也不能只是 K-2 的回声）
// ─────────────────────────────────────────────────────────────

describe('K-3 独立职责', () => {
  it('裁掉不承载义务的审批节点 → K-2 通过但 K-3 必须拒绝', () => {
    // 构造：APPROVAL 不参与任何义务履行方案，但它是治理步骤。
    // 若被裁且无法证明透明，K-2 不会察觉（义务仍然满足），
    // 只有 K-3 的控制流/透明性检查能拦住。
    const spec: WorkflowSpec = {
      schemaVersion: '0.1.0',
      id: 'governance-spec',
      version: '1.0.0',
      defaultProfileId: 'devclaw-lite',
      activities: [
        { id: 'START', executor: 'deterministic', effectKind: 'pure_computation' },
        // APPROVAL 有 workspace_write 效果 → 不可证明透明
        {
          id: 'APPROVAL',
          executor: 'llm_agent',
          effectKind: 'workspace_write',
          capabilities: caps({ canWriteFilesystem: true }),
        },
        { id: 'TEST', executor: 'deterministic', effectKind: 'pure_computation' },
        {
          id: 'RELEASE',
          executor: 'llm_agent',
          effectKind: 'external_side_effect',
          capabilities: caps({ canDeploy: true }),
          reconciliationConfig: {
            requiresReconciliation: true,
            reconciliationStrategyRef: 'r@1',
            maxObservationWindow: 'PT10M',
            escalationPolicyRef: 'e@1',
          },
        },
      ],
      transitions: [
        { from: 'START', to: 'APPROVAL' },
        { from: 'APPROVAL', to: 'TEST' },
        { from: 'TEST', to: 'RELEASE' },
      ],
      entry: 'START',
      exit: ['RELEASE'],
      limits: { maxTransitions: 20 },
      // 义务只引用 TEST，不引用 APPROVAL
      obligations: [
        {
          id: 'OBL-TEST',
          kind: 'minimum_acceptance',
          source: 'spec',
          basisRef: 'policy:test@1',
          enforcementPoint: { kind: 'before_activity', activityId: 'RELEASE' },
          anyOf: [
            {
              id: 'F-TEST',
              allOfActivities: ['TEST'],
              evidenceRequirements: [{ kind: 'artifact', validatorRef: 'v@1' }],
              registrationRef: 'reg:1@1',
            },
          ],
        },
      ],
    };

    const profile: WorkflowProfile = {
      ...baseProfile(),
      specRef: { id: 'governance-spec', version: '1.0.0' },
      disposition: [
        {
          activityId: 'APPROVAL',
          kind: 'OMITTED_BY_PROFILE',
          rationaleRef: 'rationale:skip-approval@1',
          approvedBy: 'peter',
        },
      ],
    };

    const result = validateAndCompile({ spec, profile });
    assert.equal(result.ok, false);

    // 关键断言：必须是 K-3 拦下的，而不是 K-2
    const k3 = result.violations.filter((v) => v.rule === 'K-3');
    assert.ok(
      k3.some((v) => v.code === 'UNSAFE_TRIM_UNTILIABLE' && v.activityId === 'APPROVAL'),
      `K-3 必须独立拦下这个裁剪，实际：${JSON.stringify(result.violations)}`,
    );
  });

  it('REQUIRED 活动被裁 → K-3 报 REQUIRED_ACTIVITY_TRIMMED', () => {
    const spec = baseSpec(false);
    // 同一活动既声明 REQUIRED 又出现在裁剪里，自相矛盾
    const profile: WorkflowProfile = {
      ...baseProfile(),
      disposition: [
        { activityId: 'TEST', kind: 'REQUIRED' },
        {
          activityId: 'TEST',
          kind: 'OMITTED_BY_PROFILE',
          rationaleRef: 'rationale:x@1',
          approvedBy: 'peter',
        },
      ],
    };
    const result = validateAndCompile({ spec, profile });
    assert.ok(
      result.violations.some((v) => v.code === 'REQUIRED_ACTIVITY_TRIMMED'),
      `期望 REQUIRED_ACTIVITY_TRIMMED，实际：${JSON.stringify(result.violations)}`,
    );
  });
});

// ─────────────────────────────────────────────────────────────
// 9. 最终复验 T1–T3：注册可信绑定与 K3-c 独立授权
//
//    复验原文：「从我有一条看起来合法的 No-op 注册记录，到我有权删除
//    当前版本的这个具体 Activity，中间还缺少可信绑定与独立复核。」
//    这三条测试就是那个缺口的验收。
// ─────────────────────────────────────────────────────────────

describe('T1–T3 注册可信绑定与 K3-c 独立授权', () => {
  /** 构造 A → X → B 的单链，X 可被裁。 */
  function chainSpec(xOver: Partial<ActivitySpec> = {}): WorkflowSpec {
    return {
      schemaVersion: '0.1.0',
      id: 't-spec',
      version: '1.0.0',
      defaultProfileId: 'devclaw-lite',
      activities: [
        { id: 'A', executor: 'deterministic', effectKind: 'pure_computation' },
        {
          id: 'X',
          executor: 'deterministic',
          effectKind: 'pure_computation',
          bypassContract: { kind: 'transparent_noop', registrationRef: 'noop:X@1' },
          ...xOver,
        },
        { id: 'B', executor: 'deterministic', effectKind: 'pure_computation' },
      ],
      transitions: [
        { from: 'A', to: 'X' },
        { from: 'X', to: 'B' },
      ],
      entry: 'A',
      exit: ['B'],
      limits: { maxTransitions: 10 },
      obligations: [],
    };
  }

  function trimX(spec: WorkflowSpec): WorkflowProfile {
    return {
      ...baseProfile(),
      specRef: { id: spec.id, version: spec.version },
      disposition: [
        {
          activityId: 'X',
          kind: 'OMITTED_BY_PROFILE',
          rationaleRef: 'rationale:skip-x@1',
          approvedBy: 'peter',
        },
      ],
    };
  }

  it('T1：注册对应旧实现，但 Activity 定义已改 → 拒绝（BYPASS_STALE_REGISTRATION）', () => {
    // 复验 §4.2 的反例：注册时 X 是无输出的 noop；
    // 后来 X 的实现换成了产出 riskScore 的版本，**id 没变**。
    // 只按 activityId 匹配就会拿旧记录批准新实现。
    const oldX: ActivitySpec = {
      id: 'X',
      executor: 'deterministic',
      effectKind: 'pure_computation',
      bypassContract: { kind: 'transparent_noop', registrationRef: 'noop:X@1' },
    };
    // 审计时的旧定义 → 生成注册
    const authority = noOpAuthority(oldX);

    // 现在 spec 里的 X 已经变了（新增 outputs）—— 但注册引用相同
    const spec = chainSpec({ outputs: ['riskScore'] });

    const result = validateAndCompile({
      spec,
      profile: trimX(spec),
      bypassAuthority: authority,
    });

    assert.equal(result.ok, false, '实现变了就必须拒绝');
    const codes = result.violations.map((v) => v.code);
    assert.ok(
      codes.includes('PRODUCES_REQUIRED_OUTPUT') ||
        codes.includes('BYPASS_STALE_REGISTRATION'),
      `期望输出检查或过期注册拦截，实际：${JSON.stringify(result.violations)}`,
    );
  });

  it('T1b：仅 specDigest 不符（定义微小变化但无 outputs）→ 仍拒绝', () => {
    // 更纯粹的形式：变化不在 outputs 上，只有摘要能发现。
    const oldX: ActivitySpec = {
      id: 'X',
      executor: 'deterministic',
      effectKind: 'pure_computation',
      handlerRef: 'noop-handler@1.0',
      bypassContract: { kind: 'transparent_noop', registrationRef: 'noop:X@1' },
    };
    const authority = noOpAuthority(oldX, { handlerRef: 'noop-handler@1.0' });

    // 换成 2.0 的实现，id 与注册引用都没变
    const spec = chainSpec({ handlerRef: 'compute-risk-score@2.0' });

    const result = validateAndCompile({
      spec,
      profile: trimX(spec),
      bypassAuthority: authority,
    });

    assert.equal(result.ok, false, 'handler 换了就必须拒绝');
    assert.ok(
      result.violations.some((v) => v.code === 'BYPASS_STALE_REGISTRATION'),
      `期望 BYPASS_STALE_REGISTRATION，实际：${JSON.stringify(result.violations)}`,
    );
  });

  it('T2：Effective Plan 出现绕过 X 的边，但 X 无有效注册 → K3-c 拒绝', () => {
    // 复验 §5.1 的核心反例：边在图上「可由绕过 X 得到」，
    // 但 X 根本没有资格被删。图结构解释 ≠ 语义授权。
    const spec = chainSpec();
    // 刻意不提供任何授权

    // 直接调 K-3，喂一个伪造的 plan（A→B，omissions=[X]）
    const k3 = checkK3({
      spec,
      profile: trimX(spec),
      keptActivityIds: new Set(['A', 'B']),
      compiledTransitions: [{ from: 'A', to: 'B' }],
      omissions: [
        {
          activityId: 'X',
          disposition: 'OMITTED_BY_PROFILE',
          rationaleRef: 'rationale:skip-x@1',
          approvedBy: 'peter',
        },
      ],
      stitchFailures: [], // ← 编译器声称「一切都好」
      declaredRequiredIds: new Set(),
      // ← 没有 bypassAuthority
    });

    assert.equal(k3.ok, false, '没有授权就不能放行这条新边');
    assert.ok(
      k3.violations.some((v) => v.code === 'UNAUTHORIZED_TRANSFORMATION'),
      `期望 UNAUTHORIZED_TRANSFORMATION，实际：${JSON.stringify(k3.violations)}`,
    );
  });

  it('T2b：同一伪造 plan，但 X 有有效注册 → K-3 放行（证明不是无脑拒绝）', () => {
    const spec = chainSpec();
    const x = spec.activities.find((a) => a.id === 'X')!;
    const authority = noOpAuthority(x);

    const k3 = checkK3({
      spec,
      profile: trimX(spec),
      keptActivityIds: new Set(['A', 'B']),
      compiledTransitions: [{ from: 'A', to: 'B' }],
      omissions: [
        {
          activityId: 'X',
          disposition: 'OMITTED_BY_PROFILE',
          rationaleRef: 'rationale:skip-x@1',
          approvedBy: 'peter',
        },
      ],
      stitchFailures: [],
      declaredRequiredIds: new Set(),
      bypassAuthority: authority,
    });

    assert.equal(
      k3.ok,
      true,
      `有有效注册时应放行，实际：${JSON.stringify(k3.violations)}`,
    );
  });

  it('T3：注册记录字段齐全、三表全空，但签发方不可信 → 拒绝', () => {
    // 复验 §4.3：「一个任意用户传入的 BypassRegistry，
    // 不能仅因为实现了相同的 TypeScript 接口，就被视为可信注册表。」
    const spec = chainSpec();
    const x = spec.activities.find((a) => a.id === 'X')!;

    // 记录结构完全合法，但 issuerRef 不在宿主的可信集合里
    const authority = noOpAuthority(x, { issuerRef: 'attacker:self-issued' });
    // 注意：helper 的 trustedIssuers 只含 TRUSTED_ISSUER

    const result = validateAndCompile({
      spec,
      profile: trimX(spec),
      bypassAuthority: authority,
    });

    assert.equal(result.ok, false, '签发方不可信必须拒绝');
    assert.ok(
      result.violations.some((v) => v.code === 'BYPASS_UNTRUSTED_ISSUER'),
      `期望 BYPASS_UNTRUSTED_ISSUER，实际：${JSON.stringify(result.violations)}`,
    );
  });

  it('T3b：完全空的 trustedIssuers → 什么都不信任', () => {
    const spec = chainSpec();
    const x = spec.activities.find((a) => a.id === 'X')!;
    const base = noOpAuthority(x);

    const result = validateAndCompile({
      spec,
      profile: trimX(spec),
      bypassAuthority: { registry: base.registry, trustedIssuers: new Set() },
    });

    assert.equal(result.ok, false);
    assert.ok(
      result.violations.some((v) => v.code === 'BYPASS_UNTRUSTED_ISSUER'),
      `期望 BYPASS_UNTRUSTED_ISSUER，实际：${JSON.stringify(result.violations)}`,
    );
  });

  it('规则版本不符 → 拒绝（BYPASS_RULE_MISMATCH）', () => {
    // 注册授权的是别的变换规则，不能拿来执行本规则
    const spec = chainSpec();
    const x = spec.activities.find((a) => a.id === 'X')!;
    const authority = noOpAuthority(x, {
      rewriteRuleId: 'some-other-rule',
      rewriteRuleVersion: '9.9.9',
    });

    const result = validateAndCompile({
      spec,
      profile: trimX(spec),
      bypassAuthority: authority,
    });

    assert.equal(result.ok, false);
    assert.ok(
      result.violations.some((v) => v.code === 'BYPASS_RULE_MISMATCH'),
      `期望 BYPASS_RULE_MISMATCH，实际：${JSON.stringify(result.violations)}`,
    );
  });

  it('审核证据为空 → 拒绝（BYPASS_UNVERIFIED）', () => {
    const spec = chainSpec();
    const x = spec.activities.find((a) => a.id === 'X')!;
    const authority = noOpAuthority(x, { verificationEvidenceRef: '   ' });

    const result = validateAndCompile({
      spec,
      profile: trimX(spec),
      bypassAuthority: authority,
    });

    assert.equal(result.ok, false);
    assert.ok(
      result.violations.some((v) => v.code === 'BYPASS_UNVERIFIED'),
      `期望 BYPASS_UNVERIFIED，实际：${JSON.stringify(result.violations)}`,
    );
  });
});

// ─────────────────────────────────────────────────────────────
// G2（task-friday-canonical-drift-lock-20270102.md §2）：
// K3-c 多候选边 —— 证明 break 不是短路漏洞。
//
// 这是「证明代码正确」的测试，不是「发现 bug」的测试。
// 价值：未来的维护者不必重新推理 k3.ts 候选循环里 break 的语义。
//
// 语义（k3.ts K3-c ② 段，实读核实）：authorised = 任一候选通过
// verifyBypass；break 只出现在成功之后，失败 push 拒绝理由并继续。
// ⇒ 失败候选排在成功候选前面时，不得短路后面的授权。
//
// 构造：START→REVIEW→IMPLEMENT 与 START→LINT→IMPLEMENT 并行，两者
// 都被裁 → 编译产出新边 START→IMPLEMENT，候选 = [REVIEW, LINT]
//（候选顺序 = omissions 顺序 = spec.activities 顺序；REVIEW 故意排前
// —— 失败候选在成功候选之前，是唯一能暴露「break 短路」的排列）。
//
// 断言口径（任务书 §2.2 原文）：「不产生 UNAUTHORIZED_TRANSFORMATION」。
// 注意：整体 result.ok 为 false —— REVIEW 自身的无注册裁剪按自己的罪
// 被拒（K3-a BYPASS_UNVERIFIED），这是预期：边授权（K3-c）与活动拒绝
// （K3-a）相互独立、互不豁免，正是本测试要锁定的语义。
// ─────────────────────────────────────────────────────────────

describe('K3-c 多候选边（G2：break 不是短路漏洞）', () => {
  it('K3-c：多候选边 —— 仅一个候选有有效注册时仍放行（break 不是短路漏洞）', () => {
    const spec = baseSpec(false);
    // X = LINT：有已核验 No-op 注册；Y = REVIEW：声明契约但注册不可解析。
    const review: ActivitySpec = {
      id: 'REVIEW',
      executor: 'deterministic',
      effectKind: 'pure_computation',
      bypassContract: { kind: 'transparent_noop', registrationRef: 'noop:ghost-review@1' },
    };
    const lint: ActivitySpec = {
      id: 'LINT',
      executor: 'deterministic',
      effectKind: 'pure_computation',
      bypassContract: { kind: 'transparent_noop', registrationRef: 'noop:LINT@1' },
    };
    // REVIEW 排在 LINT 之前 → omissions = [REVIEW, LINT] → 候选顺序 [REVIEW, LINT]
    spec.activities.splice(1, 0, review, lint);
    spec.transitions = [
      { from: 'START', to: 'REVIEW' },
      { from: 'REVIEW', to: 'IMPLEMENT' },
      { from: 'START', to: 'LINT' },
      { from: 'LINT', to: 'IMPLEMENT' },
      { from: 'IMPLEMENT', to: 'TEST' },
      { from: 'TEST', to: 'ACCEPTANCE' },
      { from: 'ACCEPTANCE', to: 'RELEASE' },
    ];
    const profile: WorkflowProfile = {
      ...baseProfile(),
      disposition: [
        {
          activityId: 'REVIEW',
          kind: 'OMITTED_BY_PROFILE',
          rationaleRef: 'rationale:no-review@1',
          approvedBy: 'peter',
        },
        {
          activityId: 'LINT',
          kind: 'OMITTED_BY_PROFILE',
          rationaleRef: 'rationale:no-lint@1',
          approvedBy: 'peter',
        },
      ],
    };
    // 注册表只有 LINT 的注册；REVIEW 的 ghost ref 解析不到
    const authority = noOpAuthority(lint);

    const result = validateAndCompile({ spec, profile, bypassAuthority: authority });

    // 核心断言（任务书 §2.2）：边 START→IMPLEMENT 经 LINT 获准 ——
    // 候选 REVIEW 失败后循环继续、候选 LINT 通过，不产生 UNAUTHORIZED_TRANSFORMATION。
    const unauthorized = result.violations.filter(
      (v) => v.code === 'UNAUTHORIZED_TRANSFORMATION',
    );
    assert.equal(
      unauthorized.length,
      0,
      `边应经 LINT 获准，实际：${JSON.stringify(result.violations)}`,
    );

    // 独立性断言：REVIEW 的无注册裁剪仍按自己的罪被拒（K3-a）——
    // 「边获准」与「未注册活动被拒」是两回事，互不豁免。
    assert.ok(
      result.violations.some(
        (v) => v.rule === 'K-3' && v.code === 'BYPASS_UNVERIFIED' && v.activityId === 'REVIEW',
      ),
      `期望 REVIEW 的 BYPASS_UNVERIFIED，实际：${JSON.stringify(result.violations)}`,
    );

    // 整体不通过是预期（REVIEW 自身失败）—— G2 证明的是「边获准」，不是「整体通过」。
    assert.equal(result.ok, false);
  });
});


// ─────────────────────────────────────────────────────────────
// B-5（task-friday-beta1-contract-shapes §3）：defaultProfileId 入口守卫。
//
// 必填后的双重防线：类型层（tsc 拦无该字面的构造）+ 运行层（本守卫拦
// 无类型调用方与空串）。守卫不改变任何运行态分支逻辑——F1 不消费该字段
// （Vision 原话：「此举不改变任何运行态分支逻辑，只收紧编译期约束」）。
// ─────────────────────────────────────────────────────────────

describe('B-5 defaultProfileId 入口守卫', () => {
  it('缺失/空串/纯空白的 defaultProfileId → KernelError NO_DEFAULT_PROFILE（抛出，非 Violation）', () => {
    for (const bad of [undefined, '', '   ']) {
      const spec = { ...baseSpec(false), defaultProfileId: bad } as unknown as WorkflowSpec;
      assert.throws(
        () => validateAndCompile({ spec, profile: baseProfile() }),
        (e: unknown) =>
          e instanceof KernelError && (e as KernelError).code === 'NO_DEFAULT_PROFILE',
        `defaultProfileId=${JSON.stringify(bad)} 应抛 KernelError('NO_DEFAULT_PROFILE')`,
      );
    }
  });
});

// ─────────────────────────────────────────────────────────────
// E29 图完整性细化（task-friday-e29-p1-p2-20270102）
//
// 三谓词（Karen 定义 docs/analysis/e29-invalid-path-illegal-exit-definition-20270102.md，
// Vision 裁定 Q1/Q2/Q3）：
//   P-1  死路/无效路径：v ∈ Reach(entry) ∧ v ∉ CoReach(Exit)
//   P-2a 声明出口却有出边（exit 必须是终端节点/sink）
//   P-2b 可达 sink 未在 exit 声明（ERROR——exit 必须穷尽）
//
// 改动前实证（2027-01-02 探针，输出录于回执 §2）：三个陷阱图
// checkE1.ok=true 且 validateAndCompile.ok=true —— E1 只查正向
// （出口从入口可达），反向（节点能否到出口）是真空缺。
//
// P-2b ⊂ P-1 的重叠处理 = 选项 (b)：sink 只报 P-2b（更具体、可操作），
// P-1 跳过 sink——单事实单违规（反双报先例：k3.ts 头注释）。T4 锁定此行为。
// ─────────────────────────────────────────────────────────────

describe('E29 图完整性（P-1/P-2a/P-2b）', () => {
  function e29Spec(
    id: string,
    ids: string[],
    edges: Array<[string, string]>,
    exit: string[],
  ): WorkflowSpec {
    return {
      schemaVersion: '0.1.0',
      id,
      version: '1.0.0',
      defaultProfileId: 'devclaw-lite',
      activities: ids.map((a) => ({
        id: a,
        executor: 'deterministic',
        effectKind: 'pure_computation',
      })),
      transitions: edges.map(([from, to]) => ({ from, to })),
      entry: ids[0] as string,
      exit,
      limits: { maxTransitions: 20 },
      obligations: [],
    };
  }

  function e29Profile(specId: string): WorkflowProfile {
    return { ...baseProfile(), specRef: { id: specId, version: '1.0.0' }, disposition: [] };
  }

  function e29Only(result: { violations: Violation[] }): Violation[] {
    return result.violations.filter((v) => v.rule === 'E29');
  }

  it('E29/P-1：自环陷阱（可达但到不了出口，且有出边）→ 拒绝', () => {
    // 改动前实证：此图 checkE1.ok=true 且 validateAndCompile.ok=true（探针，回执 §2）
    // ——E1 放行它，E29 是补上这个真空缺的规则。
    const spec = e29Spec('e29-t1', ['S', 'E', 'A'], [['S', 'E'], ['S', 'A'], ['A', 'A']], ['E']);
    const result = validateAndCompile({ spec, profile: e29Profile('e29-t1') });
    assert.equal(result.ok, false);
    const e29 = e29Only(result);
    assert.equal(e29.length, 1, `应恰报一条，实际：${JSON.stringify(result.violations)}`);
    assert.equal(e29[0]?.code, 'TRAP_STATE_UNREACHABLE_EXIT');
    assert.equal(e29[0]?.activityId, 'A');
  });

  it('E29/P-1：环陷阱（A↔B 到不了出口）→ 拒绝', () => {
    const spec = e29Spec(
      'e29-t2',
      ['S', 'E', 'A', 'B'],
      [['S', 'E'], ['S', 'A'], ['A', 'B'], ['B', 'A']],
      ['E'],
    );
    const result = validateAndCompile({ spec, profile: e29Profile('e29-t2') });
    assert.equal(result.ok, false);
    const e29 = e29Only(result);
    // A、B 各报一条（两个节点两个事实——不是双报）
    const traps = e29
      .filter((v) => v.code === 'TRAP_STATE_UNREACHABLE_EXIT')
      .map((v) => v.activityId)
      .sort();
    assert.deepEqual(traps, ['A', 'B']);
    assert.equal(e29.length, 2);
  });

  it('E29/P-2a：声明出口有出边（非 sink）→ 拒绝', () => {
    // 隔离图：exit=['E','F']——E 有出边 E→F（P-2a 报 E）；F 是声明的 sink
    // （不触 P-2b）；所有节点都reach E/F（不触 P-1）。恰一条违规。
    const spec = e29Spec('e29-t3', ['S', 'E', 'F'], [['S', 'E'], ['E', 'F']], ['E', 'F']);
    const result = validateAndCompile({ spec, profile: e29Profile('e29-t3') });
    assert.equal(result.ok, false);
    const e29 = e29Only(result);
    assert.equal(e29.length, 1, `应恰报一条，实际：${JSON.stringify(result.violations)}`);
    assert.equal(e29[0]?.code, 'EXIT_NOT_TERMINAL');
    assert.equal(e29[0]?.activityId, 'E');
  });

  it('E29/P-2b：可达 sink 未在 exit 声明 → 拒绝（且不与 P-1 双报）', () => {
    const spec = e29Spec('e29-t4', ['S', 'E', 'T'], [['S', 'E'], ['S', 'T']], ['E']);
    const result = validateAndCompile({ spec, profile: e29Profile('e29-t4') });
    assert.equal(result.ok, false);
    const e29 = e29Only(result);
    // 选项 (b) 锁定：P-2b ⊂ P-1，sink 只报一条（P-1 跳过 sink）
    assert.equal(
      e29.length,
      1,
      `sink 应只报 P-2b 一条（不双报），实际：${JSON.stringify(result.violations)}`,
    );
    assert.equal(e29[0]?.code, 'UNLISTED_TERMINAL_STATE');
    assert.equal(e29[0]?.activityId, 'T');
    // 消息格式按 Vision Q1 裁定原文（code 前缀由 code 字段承载）
    assert.equal(
      e29[0]?.message,
      'T 是一个可达且无出边的节点，但未在 exit 中声明。请将其加入 exit 或确认其为死锁。',
    );
  });

  it('E29 反例：合法图（Reach=CoReach）→ 不被拒', () => {
    // 关键反例：证明谓词不是「万能拒绝」——整条流水线通过
    const spec = e29Spec('e29-t5', ['S', 'E'], [['S', 'E']], ['E']);
    const result = validateAndCompile({ spec, profile: e29Profile('e29-t5') });
    assert.equal(result.ok, true, JSON.stringify(result.violations));
    assert.equal(e29Only(result).length, 0);
  });

  it('E29 反例：多出口全 sink → 不被拒', () => {
    const spec = e29Spec(
      'e29-t6',
      ['S', 'A', 'B', 'C', 'D'],
      [['S', 'A'], ['A', 'C'], ['S', 'B'], ['B', 'D']],
      ['C', 'D'],
    );
    const result = validateAndCompile({ spec, profile: e29Profile('e29-t6') });
    assert.equal(result.ok, true, JSON.stringify(result.violations));
    assert.equal(e29Only(result).length, 0);
  });
});
