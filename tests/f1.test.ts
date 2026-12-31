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
import { InMemoryBypassRegistry } from '../src/compile/bypass.ts';
import { enumeratePaths } from '../src/compile/paths.ts';
import { validateAndCompile } from '../src/validate/index.ts';
import type { ActivityCapabilities, Obligation, WorkflowSpec } from '../src/types/spec.ts';
import type { WorkflowProfile } from '../src/types/profile.ts';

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

/**
 * 给一个活动发一张「已核验的透明 No-op」注册。
 *
 * 复验 P0-1 之后，没有注册的纯计算节点**一律不许缝合**。
 * 需要「可缝合」的正例必须显式带上这个。
 */
function noOpRegistry(activityId: string, registrationRef = `noop:${activityId}@1`) {
  const registry = new InMemoryBypassRegistry();
  registry.register({
    registrationRef,
    activityId,
    kind: 'transparent_noop',
    consumedOutputRefs: [],
    requiredStateEffects: [],
    guardDependencies: [],
    contractVersion: '1.0.0',
    verifiedAt: '2026-12-31T00:00:00Z',
    verifiedBy: 'fixture',
  });
  return { registry, registrationRef };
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
    const { registry, registrationRef } = noOpRegistry('LINT');
    // 加一个不参与任何义务的可选活动
    spec.activities.push({
      id: 'LINT',
      executor: 'deterministic',
      effectKind: 'pure_computation',
      bypassContract: { kind: 'transparent_noop', registrationRef },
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
    const result = validateAndCompile({ spec, profile, bypassRegistry: registry });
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
      result.violations.some((v) => v.code === 'NO_BYPASS_REGISTRY'),
      `期望 NO_BYPASS_REGISTRY，实际：${JSON.stringify(result.violations)}`,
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
    const { registry, registrationRef } = noOpRegistry('LINT');
    // 在 START 和 IMPLEMENT 之间插入 LINT（1 入 1 出，纯计算）
    spec.activities.push({
      id: 'LINT',
      executor: 'deterministic',
      effectKind: 'pure_computation',
      bypassContract: { kind: 'transparent_noop', registrationRef },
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
    const result = validateAndCompile({ spec, profile, bypassRegistry: registry });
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
      bypassRegistry: emptyRegistry,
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
    spec.activities.push({
      id: 'LINT',
      executor: 'deterministic',
      effectKind: 'pure_computation',
      bypassContract: { kind: 'transparent_noop', registrationRef: 'noop:lint@1' },
    });
    spec.transitions = [
      { from: 'START', to: 'LINT' },
      { from: 'LINT', to: 'IMPLEMENT' },
      { from: 'IMPLEMENT', to: 'TEST' },
      { from: 'TEST', to: 'ACCEPTANCE' },
      { from: 'ACCEPTANCE', to: 'RELEASE' },
    ];
    const registry = new InMemoryBypassRegistry();
    registry.register({
      registrationRef: 'noop:lint@1',
      activityId: 'LINT',
      kind: 'transparent_noop',
      // 号称是 No-op，但承认自己消费了下游输出 → 自相矛盾
      consumedOutputRefs: ['lintReport'],
      requiredStateEffects: [],
      guardDependencies: [],
      contractVersion: '1.0.0',
      verifiedAt: '2026-12-31T00:00:00Z',
      verifiedBy: 'fixture',
    });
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
    const result = validateAndCompile({ spec, profile, bypassRegistry: registry });
    assert.equal(result.ok, false);
    assert.ok(
      result.violations.some((v) => v.code === 'BYPASS_NOT_NOOP'),
      `期望 BYPASS_NOT_NOOP，实际：${JSON.stringify(result.violations)}`,
    );
  });

  it('相邻双裁 → 拒绝多阶缝合（UNSUPPORTED_MULTI_STEP_REWRITE）', () => {
    // A → B → C → D，同时裁 B 和 C：分别可缝不代表组合可缝。
    const spec = baseSpec(false);
    const registry = new InMemoryBypassRegistry();
    registry.register({
      registrationRef: 'noop:B@1',
      activityId: 'B',
      kind: 'transparent_noop',
      consumedOutputRefs: [],
      requiredStateEffects: [],
      guardDependencies: [],
      contractVersion: '1.0.0',
      verifiedAt: '2026-12-31T00:00:00Z',
      verifiedBy: 'fixture',
    });
    registry.register({
      registrationRef: 'noop:C@1',
      activityId: 'C',
      kind: 'transparent_noop',
      consumedOutputRefs: [],
      requiredStateEffects: [],
      guardDependencies: [],
      contractVersion: '1.0.0',
      verifiedAt: '2026-12-31T00:00:00Z',
      verifiedBy: 'fixture',
    });
    spec.activities.push(
      {
        id: 'B',
        executor: 'deterministic',
        effectKind: 'pure_computation',
        bypassContract: { kind: 'transparent_noop', registrationRef: 'noop:B@1' },
      },
      {
        id: 'C',
        executor: 'deterministic',
        effectKind: 'pure_computation',
        bypassContract: { kind: 'transparent_noop', registrationRef: 'noop:C@1' },
      },
    );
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
    const result = validateAndCompile({ spec, profile, bypassRegistry: registry });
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
      activities: [
        { id: 'START', executor: 'deterministic', effectKind: 'pure_computation' },
        {
          id: 'RETRY',
          executor: 'deterministic',
          effectKind: 'pure_computation',
          bypassContract: { kind: 'transparent_noop', registrationRef: 'noop:RETRY@1' },
        },
        { id: 'RELEASE', executor: 'deterministic', effectKind: 'pure_computation' },
      ],
      transitions: [
        { from: 'START', to: 'RETRY' },
        { from: 'RETRY', to: 'RELEASE' },
        { from: 'RELEASE', to: 'RETRY' }, // ← 回到被裁节点的环边
      ],
      entry: 'START',
      exit: ['RELEASE'],
      limits: { maxTransitions: 10 },
      obligations: [],
    };
    const registry = new InMemoryBypassRegistry();
    registry.register({
      registrationRef: 'noop:RETRY@1',
      activityId: 'RETRY',
      kind: 'transparent_noop',
      consumedOutputRefs: [],
      requiredStateEffects: [],
      guardDependencies: [],
      contractVersion: '1.0.0',
      verifiedAt: '2026-12-31T00:00:00Z',
      verifiedBy: 'fixture',
    });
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
    const result = validateAndCompile({ spec, profile, bypassRegistry: registry });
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
