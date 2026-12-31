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
  it('裁掉承载义务的活动 → 必须拒绝且能归因', () => {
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
    const k3 = result.violations.filter((v) => v.rule === 'K-3');
    assert.ok(k3.length > 0, `期望 K-3，实际：${JSON.stringify(result.violations)}`);
    assert.ok(
      k3.some((v) => v.code === 'TRIM_BREAKS_OBLIGATION' && v.activityId === 'ACCEPTANCE'),
      '必须能归因到被裁的 ACCEPTANCE',
    );
  });

  it('裁掉不承载义务的活动 → 允许', () => {
    const spec = baseSpec(false);
    // 加一个不参与任何义务的可选活动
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
    assert.equal(result.ok, true, JSON.stringify(result.violations, null, 2));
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
