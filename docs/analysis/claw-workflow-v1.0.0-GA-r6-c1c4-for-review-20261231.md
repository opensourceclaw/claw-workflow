# claw-workflow v1.0.0-GA r6：C1–C4 契约修订（第四轮评审用）

> **第三轮评审结论**：Conditional Go — 批准 G0 与有边界的 MVP；要求修改核心契约；暂缓 API Freeze、GA、生产迁移。
>
> **本文只回应 C1–C4 四项 P0。** r3–r5 的增量（论文吸收、量化定位）不在此重复。
>
> **请重点验证：这四个契约是否真的闭合了您指出的语义缺口。**

---

## 0. 我理解您的四句话

| ID | 您的问题 | 我的理解 |
|---|---|---|
| **C1** | `appliesTo: {taskShape, riskLevel, coverage}` **值开放但维度仍是 DevClaw 的** | 问题不在枚举值，在**规定了必须有哪三个维度** |
| | 且**定义图 / 有效执行图 / 强制义务**未分离 | 需要 `EffectiveWorkflowPlan` |
| **C2** | `UNKNOWN_OUTCOME` / `BLOCKED` / `WAITING_RECONCILIATION` **塞进同一枚举** | 需要**五层分离** |
| | `mustReconcileBefore` **预定未核对时的动作** | 应由**核对结果 × 策略**决定 |
| | **超时不能把「未知」转成「失败」** | 这一条最难，见 §2.4 |
| **C3** | **`approvedBy` 是声明不是事实** | 必须能解析到宿主记录 |
| | **TOCTOU**：授权后参数变 | 授权要绑到**参数指纹** |
| **C4** | **Shadow ≠ 生产 PEP** | 需要隔离契约 + 明确「已验证/未验证」 |

---

## 1. C1：Profile 领域无关化 + 三图分离

### 1.1 您指出的问题

```ts
// r2/r5 的写法
appliesTo: {
  taskShape: string;   // 值开放
  riskLevel: string;   // 维度固定
  coverage: string;
}
```

> 这些字段的**值**是开放的，**维度**却仍反映 DevClaw 的具体需求。**WorkClaw/SciClaw 不应为使用 Core 而被迫伪造任务形态、风险等级或覆盖程度。**

**⇒ 您说得对。** 我只把「值」开放了，没把「维度」开放。

### 1.2 修正：`selectorRef` + 命名空间属性

```ts
export interface WorkflowProfile {
  schemaVersion: '0.4';
  id: string;
  version: string;
  specRef: { id: string; version: string };

  // 领域无关的选择条件
  selector: ProfileSelector;

  disposition: ActivityDisposition[];
  requiredInvariants: string[];   // 只能追加，不能替换
  approvedBy: string;
  approvedAt: string;
  rationaleRef: string;
}

export interface ProfileSelector {
  namespace: string;                    // 'devclaw' / 'workclaw' / 'sciclaw'
  schemaRef: string;                    // 宿主提供的属性 schema
  attributes: Record<string, unknown>;  // 按 schemaRef 校验
}
```

**DevClaw 的三轴移入 adapter，不在 Core：**

```ts
const DEVLCAW_PROFILE_SCHEMA = {
  namespace: 'devclaw',
  properties: {
    taskShape: { enum: ['milestone', 'feature', 'bugfix', 'hotfix'] },
    riskLevel: { enum: ['T1', 'T2', 'T3', 'T4'] },
    coverage:  { enum: ['full', 'core', 'lite'] },
  },
  required: ['taskShape', 'riskLevel', 'coverage'],
};
```

**WorkClaw 可以定义完全不同的属性，不需要伪造任何东西。**

**⇒ 验收标准（您给的）**：一个非 DevClaw 领域的 Profile **无须增加 Core 专用字段**即可描述。

### 1.3 定义图 / 有效执行图 / 强制义务

**您的要求：**

> 1. **Definition Graph**：原始 WorkflowSpec 声明的活动和流转。
> 2. **Effective Execution Graph / Plan**：某个获准 Profile 编译后，当前运行实际可执行的活动、路径和终止条件。
> 3. **Mandatory Obligations**：不能被 Profile 消除的强制控制。

**修正：**

```ts
export interface EffectiveWorkflowPlan {
  schemaVersion: '0.4';
  planId: string;

  specRef: { id: string; version: string };
  profileRef: { id: string; version: string };

  // 编译后的可执行图
  activities: CompiledActivity[];
  transitions: CompiledTransition[];
  entry: string;
  exit: string[];

  // 强制义务（不可被 Profile 消除）
  mandatoryObligations: MandatoryObligation[];

  // 被裁剪了什么、为什么
  omissions: OmissionRecord[];

  createdAt: string;
  compilerVersion: string;
}

export interface MandatoryObligation {
  id: string;
  kind:
    | 'authorization_required'
    | 'minimum_acceptance'
    | 'evidence_continuity'
    | 'independent_verification';
  basisRef: string;
  source: 'host_policy' | 'spec' | 'regulatory';
}

export interface CompiledActivity {
  activityId: string;
  executor: 'llm_agent' | 'deterministic';
  requiresAuthorization: boolean;
  mandatoryObligationIds: string[];
}
```

### 1.4 `requiredInvariants` 只能追加

**您的要求：**

> Profile 的 `requiredInvariants` **只能追加约束，不能替换掉基础 Spec/宿主强制义务**。

**⇒ 变成可校验规则：**

| # | 规则 |
|---|---|
| **E19** | `profile.requiredInvariants` 必须是基础义务的**超集**，不得移除任何 `mandatoryObligations` |
| **E20** | `EffectiveWorkflowPlan.mandatoryObligations` 必须含 spec 与宿主政策的全部义务 |
| **E21** | `profile.selector.attributes` 必须通过 `schemaRef` 校验 |
| **E22** | `ProfileSelector.namespace` 不得为保留值（`core`） |

### 1.5 `effectivePlanHash` 进 RunBinding

```ts
export interface WorkflowRunBinding {
  // ... specHash / profileHash
  effectivePlanHash: string;   // 新增
  // ...
}
```

**⇒ 这样才能证明「实际执行的是被批准的那一份」。**

---

## 2. C2：状态分层与核对协议

### 2.1 您指出的问题

> 不应把 `UNKNOWN_OUTCOME`、`BLOCKED`、`WAITING_RECONCILIATION` **无区别地塞入同一枚举**。

**我原来的六态**：

```ts
'COMPLETED' | 'NOT_APPLICABLE' | 'NOT_SELECTED' | 'OMITTED_BY_PROFILE' | 'BLOCKED' | 'UNAUTHORIZED_SKIP'
```

**⇒ 这实际上混了三种东西**：

- 处置（`NOT_APPLICABLE` / `OMITTED_BY_PROFILE`）
- 执行状态（`COMPLETED` / `BLOCKED`）
- 违规事件（`UNAUTHORIZED_SKIP`）

### 2.2 修正：五层分离

```ts
// ── 第 1 层：Profile 处置（设计时）
export type ActivityDisposition =
  | { activityId: string; kind: 'REQUIRED' }
  | { activityId: string; kind: 'OPTIONAL' }
  | { activityId: string; kind: 'NOT_APPLICABLE'; rationaleRef: string; approvedBy: string }
  | { activityId: string; kind: 'OMITTED_BY_PROFILE'; rationaleRef: string; approvedBy: string };

// ── 第 2 层：活动执行生命周期（运行时）
export type ActivityExecutionStatus =
  | 'PENDING' | 'RUNNING' | 'WAITING_INPUT' | 'WAITING_APPROVAL'
  | 'WAITING_RECONCILIATION' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED'
  | 'NOT_ENTERED';

// ── 第 3 层：一次尝试的观测结果
export type ActivityAttemptOutcome =
  | { kind: 'succeeded'; outputRef: string }
  | { kind: 'failed'; reason: string }
  | { kind: 'unknown_outcome';
      reconciliationRef: string;
      reconciliationDeadline: string;
      responsiblePartyRef: string;
      lastObservedExternalStateRef: string };

// ── 第 4 层：Run 生命周期（11 状态，不变）
// CREATED / VALIDATED / READY / RUNNING / SUCCEEDED /
// WAITING_INPUT / WAITING_APPROVAL / RETRY_PENDING /
// FAILED / CANCELLED / REJECTED

// ── 第 5 层：违规事件（独立事件流，不是状态）
export interface WorkflowViolationEvent {
  kind:
    | 'UNAUTHORIZED_SKIP'
    | 'STALE_APPROVAL'
    | 'PROFILE_TAMPERING'
    | 'ARGUMENT_CHANGED_AFTER_AUTH'
    | 'REPLAYED_EVENT'
    | 'UNAPPROVED_PROFILE_SWITCH';
  at: string;
  activityId?: string;
  evidenceRef: string;
  responsiblePartyRef?: string;
}
```

**⇒ `UNAUTHORIZED_SKIP` 现在是事件，不是状态。`NOT_APPLICABLE` 现在是处置，不是执行状态。**

### 2.3 `mustReconcileBefore` 删除

**您的批评：**

> `mustReconcileBefore: retry | compensate | abort` **不宜表示尚未核对时预定的动作**，应该由**核对结果与获准策略共同决定**下一步。

**⇒ 删除，改为核对结果类型：**

```ts
export type ReconciliationResult =
  | { kind: 'confirmed_executed';
      actualOutcome: 'succeeded' | 'failed';
      evidenceRef: string }
  | { kind: 'confirmed_not_executed';
      evidenceRef: string }
  | { kind: 'still_unknown';
      lastAttemptRef: string;
      nextDeadline: string };
```

**决策表（核对结果 × 策略 → 动作）**：

| 核对结果 | 重试策略 | 下一步 |
|---|---|---|
| `confirmed_executed` + succeeded | — | `SUCCEEDED` |
| `confirmed_executed` + failed | `idempotent_auto` | 可重试 |
| `confirmed_executed` + failed | `manual_only` / `forbidden_auto` | `FAILED` + 人工 |
| `confirmed_not_executed` | `idempotent_auto` / `manual_only` | 按策略决定是否重试 |
| `confirmed_not_executed` | `forbidden_auto` | `FAILED` |
| **`still_unknown`** | **任何策略** | **保持 `WAITING_RECONCILIATION` + 升级责任人；绝不转 `FAILED`** |

### 2.4 最难的一条：`still_unknown` 永不转 FAILED

**您的要求：**

> **超时本身不能将「未知结果」转化为「未执行」或「失败」。**
>
> 自动升级通知可以执行；未知副作用的自动重复执行不可以执行。

**⇒ 这意味着**：

- 超时 → **升级责任人**（可自动）
- 超时 → **保持 `WAITING_RECONCILIATION`**（不转 FAILED）
- 超时 → **绝不自动重试**

**代价**：一笔交易可能**永远卡在等待核对**。

**但替代方案是什么？** 超时判失败 → 可能重试 → **重复副作用**。

**⇒ 这是「宁可卡住，不可重复」的选择。** 卡住有人工升级，重复是静默的损害。

**规则**：

| # | 规则 |
|---|---|
| **E23** | `external_side_effect` 必须有 `reconciliationRef` + `reconciliationDeadline` + `responsiblePartyRef` |
| **E24** | `WAITING_RECONCILIATION` 不得被自动转为 `FAILED` |
| **E25** | `UNAUTHORIZED_SKIP` 只能出现在 `WorkflowViolationEvent`，不得作为执行状态 |

### 2.5 指标口径（您 4.1 的三条补充）

**您的补充：**

> - 任务级成功率分母必须包含**全部任务**，不得因采用 Lite Profile 排除任务；
> - 适用活动完成率分母应覆盖**该次计划应完成的活动**，包括失败、等待、取消和阻断，**不仅统计完成与违规**；
> - 将 `NOT_SELECTED`、`NOT_APPLICABLE`、`OMITTED_BY_PROFILE` **分别报告**。

| 指标 | 分子 | 分母 |
|---|---|---|
| 任务级成功率 | 成功任务 | **全部任务** |
| 适用活动完成率 | `SUCCEEDED` | **该计划应完成的全部活动**（含 FAILED / 等待 / 取消 / 阻断） |
| 裁剪构成 | 三项分别报告 | 全部活动 |
| 违规跳过数 | — | 独立计数 + 证据引用 |

---

## 3. C3：版本绑定与实时授权

### 3.1 您的攻击面清单

> - Agent 绕过 Flow 直接访问受保护工具；
> - 未经授权更换 Profile 或运行时 Spec；
> - **伪造 `approvedBy` / `approvedAt` / `rationaleRef`**；
> - 授权后的**调用参数变化（TOCTOU）**；
> - 异步 claw-decision Advice 过期、候选集合变化；
> - 重复回调、事件乱序及重放；
> - 恶意 Predicate / 外部 Spec 引用与不可信输入；
> - 跨租户/跨宿主身份、上下文和凭据混淆。

**您明确的两条**：

> **`approvedBy` 是声明字段，不是审批事实**；必须关联宿主可验证审批记录。
>
> `authorizationScope` 的说明字符串也**不能代替 PEP 的运行时校验**。

### 3.2 修正：`approvalRefs` 必须可解析

```ts
export interface WorkflowRunBinding {
  // ...版本钉住
  approvalRefs: {
    profile: { ref: string; hash: string };
    effectivePlan: { ref: string; hash: string };
  };
  authorizationScope: 'EVALUATED_PER_ACTION_AT_HOST_PEP';
}
```

**关键**：`approvedBy` 只是声明。**真正的事实由 `approvalRefs` 指向的宿主记录决定。**

### 3.3 TOCTOU：授权绑定到参数指纹

**您指出的攻击**：授权后调用参数变化。

**⇒ 授权请求必须包含参数指纹：**

```ts
export interface AuthorizationRequest {
  activityId: string;
  argumentDigest: string;      // 关键：参数指纹
  effectivePlanHash: string;
  actorRef: string;
}
```

**PEP 校验时**：实际调用参数指纹必须与授权时一致，否则拒绝并记 `ARGUMENT_CHANGED_AFTER_AUTH`。

### 3.4 负向测试清单（G0-4）

| # | 攻击 | 期望 |
|---|---|---|
| T1 | 伪造 `approvedBy`（指向不存在的记录） | 拒绝 `MISSING_APPROVAL_RECORD` |
| T2 | 过期授权（撤销后再执行） | 拒绝 + `STALE_APPROVAL` |
| T3 | 参数变化（TOCTOU） | 拒绝 + `ARGUMENT_CHANGED_AFTER_AUTH` |
| T4 | 未批准剖面切换 | 拒绝 + `UNAPPROVED_PROFILE_SWITCH` |
| T5 | 重放事件 | 幂等或拒绝 + `REPLAYED_EVENT` |

### 3.5 一个我需要您澄清的地方

**您列的攻击面里有两项我还不确定怎么在契约层防**：

| 攻击 | 我的疑问 |
|---|---|
| **Agent 绕过 Flow 直接访问受保护工具** | 这完全在 Flow 之外。**契约层能做什么？** 只能在文档里声明「这是 PEP 的职责」，然后由宿主的负向测试证明 |
| **跨租户/跨宿主身份混淆** | 这是宿主 PEP 的职责，还是我们该在 `actorRef` 里要求租户命名空间？ |

**⇒ 这两个可能需要您指明边界在哪。**

---

## 4. C4：Shadow 的隔离边界

### 4.1 您的要求

> **Shadow 零真实副作用；Mock PEP 负测通过；不据此宣称生产 PEP 已验证。**

> 证明 Shadow 模式无真实工具副作用且**不向权威 Ledger 写入伪执行事实**。

### 4.2 契约

```ts
export interface ShadowIsolationContract {
  mode: 'shadow';
  sideEffectPolicy: 'MOCK_ONLY';           // 所有外部活动必须解析到 mock
  mockBehavior: 'RECORD_INTENT_ONLY';      // mock 只记录意图，不执行
  ledgerTarget: 'SHADOW_NAMESPACE_ONLY';   // 不写权威 Ledger
  proofs: {
    zeroRealSideEffects: string;
    fakeFactsNotInAuthoritativeLedger: string;
  };
}
```

### 4.3 明确的「已验证 / 未验证」

**这是您强调的重点，我单列一节：**

| ✅ 已验证（Shadow 范围内） | ❌ 未验证（不能宣称） |
|---|---|
| Shadow 模式下无真实副作用 | 生产 PEP 的强制能力 |
| Mock PEP 的负向测试 | 真实工具边界的绕过测试 |
| Shadow Ledger 的隔离 | 跨租户/跨宿主的身份隔离 |
| 流程结构合法性 | 生产环境的授权实效 |

**⇒ Shadow 通过 ≠ 生产安全。这两件事不能混。**

---

## 5. 安全底线：从五条扩到八条

**您在 R2-7 说原五条不完整。**

| # | 底线 | 来源 |
|---|---|---|
| 1 | 结构校验 | r2 |
| 2 | 必需不变量 | r2 |
| 3 | 授权请求 | r2 |
| 4 | `UNAUTHORIZED_SKIP` 检测 | r2 |
| 5 | `UNKNOWN_OUTCOME` 不自动重试 | r2 |
| 6 | `pure_computation` + `llm_agent` 静态拒绝 | r3 |
| **7** | **有效计划版本钉住 + 执行时实时授权校验** | **C3 / R2-7** |
| **8** | **Shadow 隔离：零真实副作用 + 不写权威 Ledger** | **C4 / R2-7** |

---

## 6. Go / Pivot / No-Go（R2-8 的正式答复）

**您给的三种结局，我写成了预先承诺的判据：**

| 结局 | 条件 | 后果 |
|---|---|---|
| **Go** | C 在**安全一致性、可维护性、契约复用**有**可复现的增量收益** | 继续独立 Core |
| **Pivot** | 优势**局限在 DevClaw 领域集成** | 保留轻量 SDK / DevClaw Adapter，**停止扩大通用抽象层** |
| **No-Go** | **无可识别收益**或长期负担更重 | **停止独立引擎包装项目**，保留 Spec / Fixtures / 研究成果 |

**您的警告我照抄进计划**：

> **如果 C 只在 DSL 行数方面优于 B，不能据此声明公共 Core 具有可验证的架构增量价值。**

**⇒ 三种结局都会在 G0 结束时书面记录：选了哪个、依据哪组数据、谁批的。**

---

## 7. 校验规则：从 18 条扩到 25 条

| 新增 | 内容 | 来源 |
|---|---|---|
| E19 | `requiredInvariants` 必须是基础义务超集 | C1 |
| E20 | `effectivePlan.mandatoryObligations` 必须完整 | C1 |
| E21 | `selector.attributes` 必须过 schema | C1 |
| E22 | `namespace` 不得为 `core` | C1 |
| E23 | 外部副作用必须有核对三字段 | C2 |
| E24 | `WAITING_RECONCILIATION` 不得自动转 `FAILED` | C2 |
| E25 | `UNAUTHORIZED_SKIP` 只能是事件不能是状态 | C2 |

**18 → 25 条 ERROR；4 条 WARNING 不变。**

---

## 8. G0 的七项行动

**您的清单，我照做：**

| # | 行动 | 对应 |
|---|---|---|
| G0-1 | 核查 DevClaw 当前子阶段、受保护工具入口、Golden Traces、Shadow 可用样本 | — |
| G0-2 | 完成 C1：`EffectiveWorkflowPlan` 生成、Hash、版本钉住 | §1 |
| G0-3 | 完成 C2：Unknown Outcome / Reconciliation 分层契约 + 故障 Fixture | §2 |
| G0-4 | 完成 C3：审批伪造、过期授权、参数改变、未批准剖面切换的负向测试 | §3.4 |
| G0-5 | 完成 C4：证明 Shadow 零真实副作用且不写权威 Ledger | §4 |
| G0-6 | 选一个有分支/审批/失败路径的真实子流程，建 A/B-lite/C-lite | §6 |
| G0-7 | 依据对照数据完成 Go / Pivot / No-Go | §6 |

**⇒ 契约部分（G0-2 到 G0-5）在本文已完成；剩下是工程验证。**

---

## 9. 请第四轮评审回答

**U1.** C1 的 `selectorRef` 方案是否真的领域无关了？**`namespace + schemaRef + attributes` 这三件是否还有 DevClaw 的影子？**

**U2.** 我对「定义图 / 有效执行图 / 强制义务」的分离，是否对应您说的那三层？**`EffectiveWorkflowPlan` 是否还需要别的字段？**

**U3.** **C2 的 `still_unknown` 永不转 FAILED，我认为最难。** 这笔交易可能永远卡住——**这个取舍对吗？** 有没有第三条路？

**U4.** 五层分离是否穷尽？**`ActivityExecutionStatus` 的九个值够吗？**

**U5.** TOCTOU 用「参数指纹绑定授权」是否足够？**还有别的 TOCTOU 变体？**

**U6.** §3.5 的两个问题：**「Agent 绕过 Flow」与「跨租户身份混淆」，契约层能做什么？** 还是纯属 PEP 职责？

**U7.** C4 的「已验证 / 未验证」表是否覆盖了您担心的范围？

**U8.** 25 条 ERROR 规则是否还有遗漏？**特别是您的攻击面清单里，哪一项还没有对应的校验？**

---

## 10. 诚实声明

1. **C2 的「永不转 FAILED」可能让系统停滞**——我认为这是对的取舍，但不确定
2. **§3.5 的两个攻击面我不知道契约层能做什么**
3. **`EffectiveWorkflowPlan` 的字段是我按您那三层的描述推的**，可能与您的设想有偏差
4. **第三轮评审明确指出它「没有对当前代码完成独立安全审计」**，所以我的契约也只能对设计负责
5. **4–6 周估算仍是未实测的**

---

**文档结束。**

> **请优先回答 U3（still_unknown 的取舍）与 U6（两个攻击面的边界）。** 这两个是我最不确定的。
