# claw-workflow v1.0.0-GA 计划 r7

**Date**: 2026-12-31
**Status**: **r7 — G0 实施基线（第四轮评审：获准进入 G0 实施）**
**前序**: `claw-workflow-v1.0.0-ga-preliminary-20261230.md`（初版）→ `-r1-` → `-r2-` → `-r3-` → `-r4-` → `-r5-` → `-r6-`
**评审依据**:
- 第一轮：`docs/analysis/claw-workflow-v1.0.0-GA-独立架构评审意见-2026-12-30.md`（Conditional Go）
- 第二轮：`docs/analysis/claw-workflow-v1.0.0-GA-第二轮独立评审结论-2026-12-30.md`（Conditional Go，3 P0 + 4 P1）
- **第三轮**：`docs/analysis/claw-workflow-v1.0.0-GA-round3-review-2026-12-31.md`（Conditional Go，**C1–C4 四项 P0**）
- **第四轮**：`docs/analysis/claw-workflow-v1.0.0-GA-round4-review-2026-12-31.md`（**G0 GO**；5 处修正；U1–U8 全部答复）
**论文依据**: 11 篇核心论文（含 32 框架 × 30 标准综述 `2612.03811`）
**r3 新增**: 论文 `2512.08769` 的 8 项工程实践吸收
**r4 新增**: 论文 `2410.07869` 的实证依据与错误分类（见 §1.6）
**r5 新增**: 综述 `2612.03811` 的量化定位（32 框架 × 30 标准）+ WorkflowArena 的编排价值证据 + **L2/L3 分层** + **30 项自评表**（见 §1.7–§1.9、§8.5）
**r6 新增**: 第三轮评审 C1–C4 的四项 P0 契约修订（见 §0.4 与 §2A–§2D）
**r7 新增**: **第四轮评审的 5 处修正 + U3 双轴模型 + U6 可信上下文 + G0 四段门槛 + E6 重设**（见 §0.5、§2B.6、§2E）

---

## 0. r3 相对 r2 的改动一览

**r2 解决了评审的三个 P0 数据模型。r3 吸收生产实践，修正一个契约缺陷，补一个缺失字段。**

| # | r3 改动 | 来源 | 级别 |
|---|---|---|---|
| **R3-1** | `ActivityKind` → `executor` + `agentRole` / `handlerRef` | 论文实践 1+2 | **P0 契约变更** |
| **R3-2** | 新增 `PromptRef`，进 `RunBinding` | 论文实践 5 | 契约新增 |
| **R3-3** | `agentRole.tools` 长度 ≤ 1，超出须显式豁免 | 论文实践 3 | 静态校验 |
| **R3-4** | `agentRole.responsibility` 必填且单一 | 论文实践 4 | 静态校验 |
| **R3-5** | **静态拒绝「纯计算 + 无副作用 + `llm_agent`」** | 论文实践 2 判据 | **最强的一条** |
| **R3-6** | KISS 写成设计原则 + 「agent 可维护性」判据 | 论文实践 9 | 设计原则 |
| **R3-7** | 测量加「是否走 LLM」作为成本归因维度 | 论文实践 2 | G0 实验 |
| **R3-8** | `evidenceRefs[]` 预留一致性检查字段 | 论文实践 6（间接） | 设计预留 |
| **R4-1** | X2 补实证依据（图规划比序列低约 15 分） | 2410.07869 | 文档 |
| **R4-2** | 新增可选 `granularity` 字段 | 2410.07869 错误分类 | 契约（可选） |
| **R4-3** | 「先链后图」写成 spec 作者指南 | 2410.07869 §2.1 | 文档 |
| **R4-4** | M12 结构等价参考「最大公共子图」 | WorfEval | 实现参考 |
| **R4-5** | DEBT 记录 X2 的重评条件（f1_graph ≈ f1_chain） | 2410.07869 基准 | 长期监控 |
| **R4-6** | 「学术空白」改为「语料内事实陈述」 | 2410.07869 再次印证 | 措辞 |
| **R5-1** | **定位叙述改用 32 框架 × 30 标准的量化数据** | 2612.03811 | **P0 叙述** |
| **R5-2** | 引入 **L2 编排 / L3 协调** 的区分 | 2612.03811 §3.4 | 架构术语 |
| **R5-3** | 用综述的 **30 项标准做自评表** | 2612.03811 Table 3 | 定位 |
| **R5-4** | G0 对照实验加「**固定 executor**」维度 | 2611.12856 | 测量方法 |
| **R5-5** | 引用「编排质量独立提升 6.41 分」 | 2611.12856 | 论据 |
| **R5-6** | 引用「无单一配置全优」支持 Profile | 2611.12856 | 论据 |
| **R5-7** | 检查 `ActivityAttempt` 是否覆盖委派语义 | 2611.12856 | 契约检查 |
| **R5-8** | RSIFlow 的瓶颈诊断记给 claw-rsi | 2610.21791 | 跨项目备注 |

**r2 的全部内容保留不变**（三个 P0 契约、四个 P1 修正、五层能力、MVP 三件套、A/B-lite/C-lite）。

---

## 0.4 第三轮评审：C1–C4 四项 P0

**结论**：Conditional Go — **批准 G0 与有边界的 MVP；要求修改核心契约；暂缓 API Freeze、GA 和生产迁移**。

**评审的关键判断**：

> 三个 P0 的修订方向正确，但只有 **P0-3 的架构分层基本可以接受**；**P0-1 和 P0-2 仍存在影响实际工程安全和跨宿主复用的语义缺口**。

### 四项阻断性修订

| ID | 问题 | 我的理解 |
|---|---|---|
| **C1** | Profile 的 `appliesTo: {taskShape, riskLevel, coverage}` 值开放但**维度仍是 DevClaw 的**；且**定义图 / 有效执行图 / 强制义务**未分离 | 需要 `selectorRef` 或命名空间属性；需要不可变的 `EffectiveWorkflowPlan` + hash |
| **C2** | 把 `UNKNOWN_OUTCOME`、`BLOCKED`、`WAITING_RECONCILIATION` **无区别塞进同一枚举** | 需要拆五层：Disposition / ExecutionStatus / AttemptOutcome / RunStatus / ViolationEvent |
| **C3** | `approvedBy` 是**声明字段，不是审批事实**；未绑定实时授权 | 需关联宿主可验证审批记录；需防 TOCTOU、Profile 篡改、批准伪造 |
| **C4** | Mock/Shadow 的安全边界与真实 PEP **未分离** | Shadow 必须零真实副作用；不得向权威 Ledger 写伪执行事实 |

### 评审同时回答了 R2-1~R2-8

| 问题 | 答复 | r6 的应对 |
|---|---|---|
| R2-1 三分模型 | **成立，RunBinding 必要** | 保留，并补 `EffectiveWorkflowPlan` |
| R2-2 UNKNOWN_OUTCOME | **可自动提醒/升级，不可自动重试未知副作用** | 重写核对协议（§2B） |
| R2-3 三重边界 | **不够作为完整攻击面** | 补威胁清单与负向测试（§2C） |
| R2-4 六态 | **不够** | 拆五层（§2B） |
| R2-5 4–6 周 | **严控范围时有条件可行** | 明确范围边界（§12.1） |
| R2-6 B-lite | **可再缩小** | 一个子流程即可 |
| R2-7 五条安全底线 | **不完整** | 补到八条（§11.3） |
| R2-8 C 不优于 B | **按预设否证机制收缩或终止** | 明确 Go/Pivot/No-Go（§12.4） |

### 评审给 G0 的七项行动清单

| # | 行动 |
|---|---|
| G0-1 | 核查 DevClaw 当前子阶段、受保护工具入口、Golden Traces、Shadow 可用样本 |
| G0-2 | 完成 C1：`EffectiveWorkflowPlan` 的生成、Hash 与版本钉住 |
| G0-3 | 完成 C2：Unknown Outcome / Reconciliation 分层状态契约 + 故障 Fixture |
| G0-4 | 完成 C3：审批伪造、过期授权、参数改变、未批准剖面切换的负向测试 |
| G0-5 | 完成 C4：证明 Shadow 零真实副作用且不写权威 Ledger |
| G0-6 | 选一个有分支/审批/失败路径的真实子流程，建 A/B-lite/C-lite 对照 |
| G0-7 | 依据对照数据完成 Go / Pivot / No-Go |

**⇒ r6 的 §2A–§2D 是 G0-2 到 G0-5 的**契约草案**。**

**注意措辞（第四轮评审明确要求）**：**C1–C4 的契约草案已形成；工程实现、负向测试与隔离证据尚未完成。** 不得表述为「契约部分已完成」。

---

## 2A. C1：Profile 领域无关化 + 三图分离

### 2A.1 r2/r5 的错误

```ts
export interface WorkflowProfile {
  appliesTo: {
    taskShape: string;    // ❌ 值开放，但维度是 DevClaw 的
    riskLevel: string;    // ❌
    coverage: string;     // ❌
  };
}
```

**评审原话**：

> 这些字段的**值**是开放的，**维度**却仍反映 DevClaw 的具体需求。**WorkClaw/SciClaw 不应为使用 Core 而被迫伪造任务形态、风险等级或覆盖程度。**

**⇒ 问题不在枚举，在「规定了必须有哪三个维度」。**

### 2A.2 修正：`selectorRef` + 命名空间属性

```ts
export interface WorkflowProfile {
  schemaVersion: '0.4';
  id: string;
  version: string;
  specRef: { id: string; version: string };

  // ── 领域无关的选择条件
  selector: ProfileSelector;

  disposition: ActivityDisposition[];
  requiredInvariants: string[];      // 只能追加，不能替换
  approvedBy: string;
  approvedAt: string;
  rationaleRef: string;
}

export interface ProfileSelector {
  // 命名空间：由宿主定义，例如 'devclaw' / 'workclaw' / 'sciclaw'
  namespace: string;
  // 属性 schema 的引用（宿主提供）
  schemaRef: string;
  // 属性袋，按 schemaRef 校验
  attributes: Record<string, unknown>;
}
```

**DevClaw Adapter 定义自己的三轴**（不在 Core 里）：

```ts
// devclaw adapter 的 schema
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

**WorkClaw 可以定义完全不同的属性**，不需要伪造。

### 2A.3 三图分离（评审的 1.3）

**评审要求**：

> 1. **Definition Graph**：原始 WorkflowSpec 声明的活动和流转。
> 2. **Effective Execution Graph / Plan**：某个获准 Profile 编译后，当前运行实际可执行的活动、路径和终止条件。
> 3. **Mandatory Obligations**：不能被 Profile 消除的强制控制。

```ts
export interface EffectiveWorkflowPlan {
  schemaVersion: '0.4';
  planId: string;

  // 来源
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

  // 不可变
  createdAt: string;
  compilerVersion: string;
}

export interface MandatoryObligation {
  id: string;
  kind:
    | 'authorization_required'      // 必须经 PEP 授权
    | 'minimum_acceptance'          // 最低验收条件
    | 'evidence_continuity'         // 证据连续性
    | 'independent_verification';   // 独立验收
  basisRef: string;                 // 依据的宿主政策
  // 明确：这条义务来自哪里、谁可以改
  source: 'host_policy' | 'spec' | 'regulatory';
}

export interface CompiledActivity {
  activityId: string;
  executor: 'llm_agent' | 'deterministic';
  // ... 编译后的执行信息
  requiresAuthorization: boolean;
  mandatoryObligationIds: string[];
}
```

**`requiredInvariants` 的语义收窄**（评审 1.3）：

> Profile 的 `requiredInvariants` **只能追加约束，不能替换掉基础 Spec/宿主强制义务**。

```ts
// 静态校验规则
// E19: profile.requiredInvariants 不得与 spec/host 的 mandatoryObligations 冲突
//      （只能 superset，不能 subset）
```

### 2A.4 新增校验规则

| # | 规则 | 等级 |
|---|---|---|
| **E19** | `profile.requiredInvariants` 必须是基础义务的**超集**，不得移除任何 `mandatoryObligations` | ERROR |
| **E20** | `EffectiveWorkflowPlan.mandatoryObligations` 必须包含 spec 与宿主政策的全部义务 | ERROR |
| **E21** | `profile.selector.attributes` 必须能通过 `schemaRef` 校验 | ERROR |
| **E22** | `ProfileSelector.namespace` 不得为保留值（`core`） | ERROR |

---

## 2B. C2：状态分层与核对协议

### 2B.1 r2/r5 的错误

**我把这些塞进了一个枚举**：

- `UNKNOWN_OUTCOME`（一次尝试的结果）
- `BLOCKED`（活动的执行状态）
- `WAITING_RECONCILIATION`（应该是执行状态）
- `UNAUTHORIZED_SKIP`（违规事件）

**评审原话**：

> 不应把 `UNKNOWN_OUTCOME`、`BLOCKED`、`WAITING_RECONCILIATION` 无区别地塞入同一枚举。

### 2B.2 修正：五层分离

```ts
// ── 第 1 层：Profile 的处置（设计时）
export type ActivityDisposition =
  | { activityId: string; kind: 'REQUIRED' }
  | { activityId: string; kind: 'OPTIONAL' }
  | { activityId: string; kind: 'NOT_APPLICABLE';
      rationaleRef: string; approvedBy: string }
  | { activityId: string; kind: 'OMITTED_BY_PROFILE';
      rationaleRef: string; approvedBy: string };

// ── 第 2 层：活动的执行生命周期（运行时）
export type ActivityExecutionStatus =
  | 'PENDING'
  | 'RUNNING'
  | 'WAITING_INPUT'
  | 'WAITING_APPROVAL'
  | 'WAITING_RECONCILIATION'    // 结果未知，等核对
  | 'SUCCEEDED'
  | 'FAILED'
  | 'CANCELLED'
  | 'NOT_ENTERED';              // 路径未经过（≠ 不适用）

// ── 第 3 层：一次尝试的观测结果
export type ActivityAttemptOutcome =
  | { kind: 'succeeded'; outputRef: string }
  | { kind: 'failed'; reason: string }
  | {
      kind: 'unknown_outcome';
      // 评审要求的可验证引用
      reconciliationRef: string;
      reconciliationDeadline: string;
      responsiblePartyRef: string;
      // r7 §2B.6.6：改为可选（首次超时可能无外部状态可观测）
      lastObservationRef?: string;
      noObservationReason?: string;
    };

// ── 第 4 层：Run 的生命周期（11 状态，不变）
// CREATED / VALIDATED / READY / RUNNING / SUCCEEDED /
// WAITING_INPUT / WAITING_APPROVAL / RETRY_PENDING /
// FAILED / CANCELLED / REJECTED

// ── 第 5 层：违规事件（独立事件流，不是状态）
export interface WorkflowViolationEvent {
  kind:
    | 'UNAUTHORIZED_SKIP'
    | 'STALE_APPROVAL'
    | 'PROFILE_TAMPERING'
    | 'ARGUMENT_CHANGED_AFTER_AUTH'    // TOCTOU
    | 'REPLAYED_EVENT'
    | 'UNAPPROVED_PROFILE_SWITCH';
  at: string;
  activityId?: string;
  evidenceRef: string;
  responsiblePartyRef?: string;
}
```

### 2B.3 核对协议（重写）

**评审要求的语义**：

```
ActivityAttempt → UNKNOWN_OUTCOME
    → ActivityExecutionStatus = WAITING_RECONCILIATION
       ├─ 确认操作已完成 → 核验其实际结果 → SUCCEEDED / FAILED
       ├─ 确认操作未发生 → 按授权与重试策略决定是否可重新执行
       └─ 仍不能确认 → 暂停 + 超时升级责任人 + 人工核对
```

**评审明确的两条**：

> **自动升级通知可以执行；未知副作用的自动重复执行不可以执行。**
>
> **超时本身不能将"未知结果"转化为"未执行"或"失败"。**

**⇒ 这是我的 `mustReconcileBefore: 'retry' | 'compensate' | 'abort'` 的错误**：

**评审原话**：

> `mustReconcileBefore: retry | compensate | abort` **不宜表示尚未核对时预定的动作**，应该由**核对结果与获准策略共同决定**下一步。

**修正**：

```ts
// ❌ 删除：mustReconcileBefore（预定了未核对时的动作）

// ✅ 改为：核对结果 + 策略共同决定
export type ReconciliationResult =
  | { kind: 'confirmed_executed'; actualOutcome: 'succeeded' | 'failed'; evidenceRef: string }
  | { kind: 'confirmed_not_executed'; evidenceRef: string }
  | { kind: 'still_unknown'; lastAttemptRef: string; nextDeadline: string };
```

**决策表**（核对结果 × 策略 → 动作）：

| 核对结果 | 重试策略 | 下一步 |
|---|---|---|
| `confirmed_executed` + succeeded | — | `SUCCEEDED` |
| `confirmed_executed` + failed | `idempotent_auto` | 可重试 |
| `confirmed_executed` + failed | `manual_only` / `forbidden_auto` | `FAILED` + 人工 |
| `confirmed_not_executed` | `idempotent_auto` / `manual_only` | 按策略决定是否重试 |
| `confirmed_not_executed` | `forbidden_auto` | `FAILED` |
| `still_unknown` | 任何策略 | **保持 `WAITING_RECONCILIATION`**，升级责任人，**绝不转化为 FAILED** |

**⇒ 最后一行是关键：超时 ≠ 失败。**

### 2B.4 新增校验规则

| # | 规则 | 等级 |
|---|---|---|
| **E23** | `external_side_effect` 的活动必须有 `reconciliationRef` + `reconciliationDeadline` + `responsiblePartyRef` | ERROR |
| **E24** | `WAITING_RECONCILIATION` 状态不得被自动转为 `FAILED` | ERROR（状态机） |
| **E25** | `UNAUTHORIZED_SKIP` 只能出现在 `WorkflowViolationEvent`，不得作为 `ActivityExecutionStatus` | ERROR |

### 2B.5 指标口径（评审 4.1 的补充）

**评审补充的三条**：

> - 任务级成功率分母必须包含**全部任务**，不得因采用 Lite Profile 排除任务；
> - 适用活动完成率分母应覆盖**该次计划应完成的活动**，包括失败、等待、取消和阻断等，**不仅统计完成与违规**；
> - 将 `NOT_SELECTED`、`NOT_APPLICABLE`、`OMITTED_BY_PROFILE` **分别报告**。

**修正后的指标表**：

| 指标 | 分子 | 分母 |
|---|---|---|
| 任务级成功率 | 成功任务 | **全部任务**（含所有 profile） |
| 适用活动完成率 | `SUCCEEDED` | **该计划应完成的全部活动**（含 FAILED / 等待 / 取消 / 阻断） |
| 裁剪构成 | 分三项：`NOT_SELECTED` / `NOT_APPLICABLE` / `OMITTED_BY_PROFILE` | 全部活动 |
| 违规跳过数 | — | 独立计数 + 证据引用 |

---

## 2B.6 U3 的正式答复：双轴模型取代一刀切

### 2B.6.1 我原来的错误

**r6 我写「`still_unknown` 永不转 FAILED」——评审说我「对操作结果正确，对业务流程过于绝对」。**

**评审的分析**：

> 必须区分两条轴：
> 1. **外部操作的事实状态**：操作已经成功、确认失败、确认未执行，或仍然未知。
> 2. **调查和业务流程的处置状态**：核对中、升级人工、经授权行政终结但未解决。

### 2B.6.2 双轴模型

```ts
// ── 轴 1：外部操作的事实状态（只由证据决定，永不被时间改变）
export type ExternalOperationFact =
  | { kind: 'SUCCEEDED'; evidenceRef: string }
  | { kind: 'FAILED_CONFIRMED'; evidenceRef: string }
  | { kind: 'CONFIRMED_NOT_EXECUTED'; evidenceRef: string;
      // 评审要求：必须有足够强的一致性保证
      consistencyBasis: string;
      observationWindowElapsed: boolean }
  | { kind: 'UNKNOWN';
      lastObservationRef?: string;       // 允许缺省（首次超时可能无观测）
      noObservationReason?: string };

// ── 轴 2：调查与流程处置状态（可随时间与人工推进）
export type InvestigationDisposition =
  | 'OPEN'                  // 仍在核对
  | 'ESCALATED'             // 已升级责任人
  | 'CLOSED_UNRESOLVED';    // 经授权关闭，但事实仍未知
```

**评审给的对应表（照抄）：**

| 外部操作结果 | 调查 / 流程处置 | 允许的行为 |
|---|---|---|
| `SUCCEEDED` | 可正常结束 | 依据实际证据确认成功 |
| `FAILED_CONFIRMED` | 可按既定策略继续 | 重试仍须满足幂等与权限条件 |
| `UNKNOWN` | `OPEN` | 继续核对，**禁止自动重试** |
| `UNKNOWN` | `ESCALATED` | **自动升级责任人**、保留证据，**禁止自动重试** |
| `UNKNOWN` | **`CLOSED_UNRESOLVED`** | 经授权关闭流程，**保留未知操作及未结风险** |

### 2B.6.3 关键约束：`CLOSED_UNRESOLVED` 不是失败

**评审原话**：

> **`CLOSED_UNRESOLVED` 只属于调查/行政处置维度，不能充当外部操作的 `FAILED`、`NOT_EXECUTED` 或 `ROLLED_BACK`。**

**⇒ 两条轴必须能组合出这个状态：**

```ts
export interface ActivityReconciliationState {
  fact: ExternalOperationFact;          // 轴 1（不可变）
  disposition: InvestigationDisposition; // 轴 2（可推进）
  responsiblePartyRef?: string;
  reconciliationDeadline?: string;
  // 行政终结必须留证
  closureApprovalRef?: string;         // disposition = CLOSED_UNRESOLVED 时必填
  closureRationaleRef?: string;
}
```

**合法组合 vs 非法组合**：

| 组合 | 合法？ |
|---|---|
| `UNKNOWN` + `OPEN` | ✅ |
| `UNKNOWN` + `ESCALATED` | ✅ |
| `UNKNOWN` + `CLOSED_UNRESOLVED`（有 closureApprovalRef） | ✅ |
| `SUCCEEDED` + `OPEN` | ⚠️ 不一致（应推进到完成） |
| `UNKNOWN` + `CLOSED_UNRESOLVED`（无 closureApprovalRef） | ❌ **非法** |
| 任何 `CLOSED_UNRESOLVED` 被读作 `FAILED` | ❌ **禁止** |

### 2B.6.4 四条不变量（评审给的，原文照录）

1. **未取得可信核对结果前，不得把未知副作用自动判为未执行。**
2. **核对超时可以发起责任升级，不得触发未知副作用的自动重试。**
3. **经授权可以行政终结 Workflow，但必须保留未解决记录、责任人、后续追踪和审计事实。**
4. **行政终结后若出现新证据，应追加核对记录，不能覆盖历史事实。**

**⇒ 第 4 条是新知识**：终结不是终点，新证据要**追加**而不是覆盖。

### 2B.6.5 `confirmed_not_executed` 的强化（评审的提醒）

**评审**：

> 单次查询「未找到」**不能必然证明「未执行」**，外部系统可能存在**最终一致性延迟**。

**⇒ `CONFIRMED_NOT_EXECUTED` 必须带两个附加条件：**

```ts
| { kind: 'CONFIRMED_NOT_EXECUTED';
    evidenceRef: string;
    consistencyBasis: string;          // 依据什么保证（如：查询强一致的账本）
    observationWindowElapsed: boolean; // 是否经过了足够长的观察窗口
  }
```

**规则**：

| # | 规则 |
|---|---|
| **E30** | `CONFIRMED_NOT_EXECUTED` 必须同时有 `consistencyBasis` 与 `observationWindowElapsed=true`，否则降级为 `UNKNOWN` |
| **E31** | `CLOSED_UNRESOLVED` 必须有 `closureApprovalRef` + `closureRationaleRef` |
| **E32** | `CLOSED_UNRESOLVED` 不得出现在任何「活动完成」的统计分子中 |

### 2B.6.6 `lastObservedExternalStateRef` 改为可选

**评审**：

> `lastObservedExternalStateRef` **不宜作为一律必填字段**：首次请求超时可能根本没有外部状态观测，应允许缺省，并明确记录「尚无可用外部状态证据」。

**⇒ 已在上面的 `UNKNOWN` 类型中改为可选，并加 `noObservationReason`。**

---

## 2C. C3：版本绑定与实时授权

### 2C.1 评审的攻击面清单

> 还应覆盖：
> - Agent **绕过 Flow 直接访问受保护工具**；
> - **未经授权更换 Profile 或运行时 Spec**；
> - **伪造 `approvedBy` / `approvedAt` / `rationaleRef`**；
> - 授权后的**调用参数变化（TOCTOU）**；
> - 异步 claw-decision Advice **过期**、候选集合变化；
> - **重复回调、事件乱序及重放**；
> - **恶意 Predicate** / 外部 Spec 引用与不可信输入；
> - 跨租户/跨宿主**身份、上下文和凭据混淆**。

> **`approvedBy` 是声明字段，不是审批事实**；必须关联宿主可验证审批记录。

### 2C.2 修正：`approvalRefs` 必须可解析

```ts
export interface WorkflowRunBinding {
  schemaVersion: '0.4';
  runId: string;

  // 版本钉住
  specHash: string;
  profileHash: string;
  effectivePlanHash: string;      // C1 新增
  invariantSetVersion: string;
  activityVersions: Record<string, string>;
  predicateVersions: Record<string, string>;
  promptVersions: Record<string, { version: string; hash: string }>;
  handlerVersions: Record<string, { version: string; hash: string }>;

  // 审批引用（必须可解析到宿主可验证记录）
  approvalRefs: {
    profile: { ref: string; hash: string };
    effectivePlan: { ref: string; hash: string };
  };

  // 明确：这不是授权
  authorizationScope: 'EVALUATED_PER_ACTION_AT_HOST_PEP';
}
```

**关键约束**：

| 约束 | 说明 |
|---|---|
| `approvedBy` 不是事实 | 只是声明；必须能通过 `approvalRefs` 解析到宿主记录 |
| `effectivePlanHash` 必须进 binding | 否则无法证明「实际执行的是被批准的那份」 |
| 授权不冻结 | 每次 PEP 调用实时检查（r2 已定，r6 强化：**包括参数**） |

### 2C.3 TOCTOU：参数必须绑定到授权

**评审指出的攻击**：

> 授权后的**调用参数变化（TOCTOU）**

**⇒ 授权必须绑定到「活动 + 参数」，不是只绑定到「活动」。**

```ts
export interface AuthorizationRequest {
  activityId: string;
  // 关键：参数指纹也进授权请求
  argumentDigest: string;
  effectivePlanHash: string;
  actorRef: string;
}
```

**PEP 校验时**：实际调用的参数指纹必须与授权时的 `argumentDigest` 一致，否则拒绝并记录 `ARGUMENT_CHANGED_AFTER_AUTH` 违规事件。

### 2C.4 负向测试清单（G0-4）

**评审要求的四类**：

| # | 攻击 | 测试方式 | 期望 |
|---|---|---|---|
| T1 | 伪造 `approvedBy` | receipt 里的 approvedBy 指向不存在的记录 | 拒绝（`MISSING_APPROVAL_RECORD`） |
| T2 | 过期授权 | 授权后撤销，再执行 | 拒绝（`STALE_APPROVAL` 事件） |
| T3 | 参数变化（TOCTOU） | 授权时 `digest=A`，执行时 `digest=B` | 拒绝（`ARGUMENT_CHANGED_AFTER_AUTH`） |
| T4 | 未批准剖面切换 | 运行时切到未批准的 profile | 拒绝（`UNAPPROVED_PROFILE_SWITCH`） |
| T5 | 重放事件 | 重复投递同一个 transition 事件 | 幂等或拒绝（`REPLAYED_EVENT`） |

---

## 2C.6 U6 的正式答复：可信执行上下文与职责边界

### 2C.6.1 评审给的边界

> **Flow 规定必须传递的可信执行上下文及宿主能力前提；Runtime/PEP 实施身份认证、授权和旁路拦截。不能让 Flow 重新制造第二个权限系统。**

**⇒ 分工明确**：

| 谁 | 做什么 |
|---|---|
| **Flow（我们）** | **规定必须传递哪些上下文** + **校验宿主能力前提** |
| **Runtime/PEP（宿主）** | 身份认证、授权判断、**旁路拦截** |

### 2C.6.2 可信执行上下文的十个字段

**评审给的清单（照抄）**：

| 字段 | 作用 |
|---|---|
| `hostRef` | 调用来自哪个已识别的宿主 |
| `securityDomainRef` | 租户、工作区或等价安全域 |
| `principalRef` | 实际执行主体身份 |
| `delegationRef` | 如适用，记录委托链与授权来源 |
| `runId` | 具体工作流实例 |
| `effectivePlanHash` | 已批准执行计划内容指纹 |
| `activityId` | 本次受约束的活动 |
| `toolRef` / `resourceRef` | 工具及目标资源 |
| `argumentDigest` | 规范化参数指纹 |

**契约：**

```ts
export interface AuthorizedExecutionContext {
  hostRef: string;
  securityDomainRef: string;
  principalRef: string;
  delegationRef?: string;
  runId: string;
  effectivePlanHash: string;
  activityId: string;
  toolRef: string;
  resourceRef: string;
  argumentDigest: string;
}
```

### 2C.6.3 最关键的约束：不是 Agent 自报即可信

**评审原话**：

> 这些字段**不是「Agent 自报即可信」**。必须由宿主基于身份认证、会话或受保护执行凭据**赋予权威语义**，并由 PEP 验证。

**⇒ 契约层能做的**：

| 能做 | 不能做 |
|---|---|
| 规定**必须包含哪些字段** | 保证字段值是真的 |
| 规定**字段必须由宿主填充**（不给 Agent 填） | 验证身份本身 |
| 规定**传播路径**（Flow 不得改写） | 拦截旁路调用 |

```ts
export interface AuthorizedExecutionContext {
  // ...
  // 元数据：声明这些字段的来源
  provenance: 'host_asserted';   // 只有这一个合法值
  // Flow 不得修改，只可传递
}
```

### 2C.6.4 参数指纹不能穷尽 TOCTOU（评审的补充）

**评审列的五种情况**：

> - 授权被撤销、权限或组织政策收紧；
> - 资源实际指向改变，或资源状态已不再满足执行前提；
> - 工具别名解析到不同目标；
> - 异步 `claw-decision` Advice 过期，候选集合变更；
> - 跨宿主或安全域上下文被错误复用。

**⇒ 评审的结论**：

> 应**同时**执行：**调用参数完整性绑定 + 每次实际执行时的当前授权与资源状态校验**。

**⇒ 参数指纹只是第一道，不是唯一一道。**

| 检查 | 时机 | 谁做 |
|---|---|---|
| `argumentDigest` 匹配 | 调用时 | Flow 可查 |
| 当前授权仍有效 | **每次执行** | **PEP** |
| 资源状态仍满足前提 | **每次执行** | **PEP** |
| 工具别名解析后的实际目标 | **每次执行** | **PEP** |

### 2C.6.5 对「Agent 绕过 Flow」的正式立场

**评审**：

> WorkflowSpec **无法阻止** Agent 通过其持有的 Shell、HTTP、Git、部署或其他可执行入口直接执行受保护操作。
>
> **所有受保护工具调用必须经过宿主 PEP，无论是否经过 Flow。**

**⇒ 我们只能做两件事**：

1. **文档声明**：这是宿主的不可绕过边界，不是 Flow 的责任
2. **G0 负测**：在真实宿主集成路径上验证（Agent 直接调用、间接代理、其他入口）

**⇒ 不能用 Mock PEP 宣称完成生产旁路测试。**

---

## 2D. C4：Shadow 的隔离边界

### 2D.1 评审的要求

> **Shadow 零真实副作用；Mock PEP 负测通过；不据此宣称生产 PEP 已验证。**

> 证明 Shadow 模式**无真实工具副作用**且**不向权威 Ledger 写入伪执行事实**。

### 2D.2 契约

```ts
export interface ShadowIsolationContract {
  mode: 'shadow';

  // ① 所有外部活动必须解析到 mock
  sideEffectPolicy: 'MOCK_ONLY';

  // ② mock 只记录意图，不执行
  mockBehavior: 'RECORD_INTENT_ONLY';

  // ③ 不得写入权威 Ledger
  ledgerTarget: 'SHADOW_NAMESPACE_ONLY';

  // ④ 证明义务（G0-5 的验收）
  proofs: {
    zeroRealSideEffects: string;        // 证明引用
    fakeFactsNotInAuthoritativeLedger: string;
  };
}
```

### 2D.3 必须明确的边界声明（写入文档显眼处）

**评审的警示**：

> **不据此宣称生产 PEP 已验证。**

**⇒ r6 必须写明**：

| 已验证 | 未验证 |
|---|---|
| Shadow 模式下无真实副作用 | **生产 PEP 的强制能力** |
| Mock PEP 的负向测试 | 真实工具边界的绕过测试 |
| Shadow Ledger 的隔离 | 跨租户/跨宿主的身份隔离 |

**⇒ Shadow 通过 ≠ 生产安全。这两件事不能混。**

---

## 0.5 第四轮评审：获准进入 G0，但五处需改

**结论**：**G0 — GO**；受约束 MVP — CONDITIONAL GO；公共 API 冻结 — REQUEST CHANGES；生产迁移与 GA — DEFERRED。

> **r6 通过架构方向评审，获准进入 G0 实施；尚未完成全部契约闭合和工程验证。**

**这是六轮中第一次从「要求修改」转为「获准实施」。**

### 但评审指出五处错误（全部是我的）

| # | 我的错误 | 评审的纠正 | r7 的处理 |
|---|---|---|---|
| **1** | **E19 类型不匹配**：`requiredInvariants: string[]` vs `mandatoryObligations: object[]`，不能直接比超集 | 改为**四源并集**合成 | §2E.1 |
| **2** | `lastObservedExternalStateRef` **一律必填** | 首次超时可能**无外部状态可观测**，应允许缺省 | §2B.6 |
| **3** | `createdAt` 计入内容 Hash | **逻辑相同的计划会得不同指纹** | §2E.2 |
| **4** | `pure_computation + llm_agent` 拒绝定为**通用安全不变量** | 应看**工具能力与权限**，不能只看是否 LLM | §2E.3（E6 重设） |
| **5** | **声称「G0-2~G0-5 契约部分已完成」** | 应改为「**C1–C4 契约草案已形成；工程实现、负测与隔离证据尚未完成**」 | 全文措辞 |

**第 5 条最该改**——我把「写了契约」说成了「完成了契约」。

### 评审还纠正了我一个概念错误

> `confirmed_not_executed` 的判定必须有足够强的一致性保证。**单次查询「未找到」不能必然证明「未执行」**，外部系统可能存在**最终一致性延迟**。

**⇒ 我把「查不到」当成了「没发生」。分布式系统里这是两件事。**

### 评审否掉了我的 E6

> **不建议**将 `pure_computation + llm_agent` 一律静态拒绝作为**通用安全不变量**。实际是否可能产生副作用，应依据**可用工具能力、环境权限和执行效果契约**判断。

**⇒ 但评审不是说「不要检查」**，是说「不能只看调用者是不是 LLM」。

### G0 拆成三段（评审给的）

| 门槛 | 完成什么 | 通过后 |
|---|---|---|
| **G0-A 契约一致性** | Profile 选择、有效计划编译、义务合成、状态分层、可信身份上下文、规则类型一致 | 允许冻结 MVP 内部契约 |
| **G0-B 安全负测** | 审批伪造、参数变化、跨安全域、工具旁路、事件重放、结果未知 | 可批准受控 Shadow 执行 |
| **G0-C 增量价值** | A/B-lite/C-lite 同 Fixture 证明实际增量收益 | 形成 Go / Pivot / No-Go |
| **G1 公共 API 评审** | 兼容性、可维护性、真实集成、安全边界证据 | 再决定 Public API Freeze |

**⇒ 比 r6 的一锅端清晰。**

### 评审的结束语（应作为 G0 的指导）

> 下一步**不宜继续扩张抽象层**，而应以**可重复的执行证据**证明 Profile 编译、不变量保持、未知结果处理及宿主安全边界成立。

---

## 2E. 第四轮评审的四项契约修正

### 2E.1 E19 重写：强制义务的四源并集

**我的错误**：

```ts
// ❌ 类型不匹配：string[] vs object[]
E19: profile.requiredInvariants 必须是 mandatoryObligations 的超集
```

**评审的修正**：

> 建议将有效义务定义为各层**适用强制义务的合成**：
> ```
> EffectiveMandatoryObligations
>   = SpecMandatoryObligations
>   ∪ HostMandatoryObligations
>   ∪ ApplicableRegulatoryObligations
>   ∪ ProfileAdditionalObligations
> ```

**⇒ 改成结构化合成：**

```ts
export interface EffectiveMandatoryObligations {
  // 四个来源，各自保留出处
  bySource: {
    spec: MandatoryObligation[];
    host: MandatoryObligation[];
    regulatory: MandatoryObligation[];
    profileAdditional: MandatoryObligation[];
  };
  // 合成结果（去重后的并集）
  composite: MandatoryObligation[];
  // 合成算法版本
  compositionVersion: string;
}

export interface MandatoryObligation {
  id: string;
  kind:
    | 'authorization_required'
    | 'minimum_acceptance'
    | 'evidence_continuity'
    | 'independent_verification';
  basisRef: string;
  source: 'host_policy' | 'spec' | 'regulatory' | 'profile_additional';
  // 评审要求：引用必须可解析
  resolvableRef: { target: string; version: string };
}
```

**新的 E19（结构化）：**

| # | 规则 | 等级 |
|---|---|---|
| **E19a** | `EffectiveMandatoryObligations.composite` 必须包含四个来源的全部义务（按 `id` 去重后无遗漏） | ERROR |
| **E19b** | `profileAdditional` 只能**新增** `id`，不得与已有 `id` 冲突（若冲突必须同为不弱化） | ERROR |
| **E19c** | 每条 `MandatoryObligation.resolvableRef` 必须能解析到实际记录 | ERROR |
| **E19d** | **编译后每条允许路径**必须满足该路径上活动的必要前置义务 | ERROR |

**评审特别强调的第四条**：

> 编译器不仅要检查义务 ID 是否被保留，还应验证引用可解析、约束兼容，并**检查每条实际允许路径是否满足必要前置条件**。

**⇒ E19d 是最强的一条**——不是「义务还在列表里」，是「**每条路径都真的满足了它**」。

### 2E.2 确定性编译与版本闭包

**评审要求补充的六项**：

| 契约项 | 目的 |
|---|---|
| 规范化序列化与明确 Hash 算法 | 同一逻辑计划生成相同内容指纹 |
| Activity / Predicate 实现引用与版本 | 运行中不能无痕替换执行逻辑 |
| `selector.schemaRef` 版本 | 保证 Profile 匹配语义可重放 |
| 强制义务来源及合成结果 | 证明裁剪没有删除必需约束 |
| 编译后完整 Transition 图 | 检查断边、死路、无效路径和非法终点 |
| Profile 切换策略和安全切换点 | 约束风险升级时的计划替换和重新审批 |

**评审的关键提醒**：

> `createdAt` 等**易变审计字段不应未经区分就进入内容 Hash**，否则逻辑相同的计划可能产生不同指纹。

**⇒ 修正 `EffectiveWorkflowPlan`：**

```ts
export interface EffectiveWorkflowPlan {
  schemaVersion: '0.4';
  planId: string;

  // ── 内容部分（进 Hash）
  content: {
    specRef: { id: string; version: string; hash: string };
    profileRef: { id: string; version: string; hash: string };

    activities: CompiledActivity[];
    transitions: CompiledTransition[];   // 完整图
    entry: string;
    exit: string[];

    obligations: EffectiveMandatoryObligations;

    // 实现引用与版本（评审要求）
    activityImplementations: Record<string, { ref: string; version: string; hash: string }>;
    predicateImplementations: Record<string, { ref: string; version: string; hash: string }>;
    selectorSchemaVersion: string;

    omissions: OmissionRecord[];
    compilerVersion: string;
  };

  // ── 内容指纹（只见 content）
  contentHash: string;

  // ── 审计部分（不进 Hash）
  createdAt: string;
  compiledBy: string;
}
```

**规则**：

| # | 规则 |
|---|---|
| **E26** | `contentHash` 必须只由 `content` 计算（排除 `createdAt` / `compiledBy`） |
| **E27** | `contentHash` 的计算必须用规范化序列化（键序、数字格式、空白全部规范） |
| **E28** | 两个 `content` 相同的计划必须产生相同 `contentHash`（测试） |
| **E29** | 编译后的 `transitions` 图必须检查：断边、死路、无效路径、非法终点 |

### 2E.3 E6 重设：从「是否 LLM」改为「是否可能产生副作用」

**我原来的 E6**：

```
pure_computation + 无工具 + llm_agent ⇒ 拒绝
```

**评审的批评**：

> **不建议**将 `pure_computation + llm_agent` 一律静态拒绝作为**通用安全不变量**。实际是否可能产生副作用，应依据**可用工具能力、环境权限和执行效果契约**判断，而**不能仅依据调用者是否为 LLM**。

**⇒ 重设为基于能力的判定：**

```ts
export interface ActivityCapability {
  // 这个活动在执行时可能触及的资源能力
  canWriteFilesystem: boolean;
  canAccessNetwork: boolean;
  canInvokeExternalTools: boolean;
  canModifyRepo: boolean;
  canDeploy: boolean;
  // 声明的效果契约
  declaredEffectKind: EffectKind;
}
```

**新的 E6（三条独立规则）：**

| # | 规则 | 等级 |
|---|---|---|
| **E6a** | 若 `capabilities.canInvokeExternalTools === false` **且** `canAccessNetwork === false` **且** `canWriteFilesystem === false`，则 `declaredEffectKind` **不得为** `external_side_effect` | ERROR |
| **E6b** | 若 `declaredEffectKind === 'pure_computation'` **但** `executor === 'llm_agent'` ⇒ **WARNING**（不是 ERROR），理由：「纯计算用 LLM 通常是设计 smell，但可能合理（如把自由文本归一化成结构化枚举）」 | WARNING |
| **E6c** | 若 `declaredEffectKind === 'pure_computation'` **但**活动声明的任何 `capability` 为 true ⇒ **ERROR**（声明与实际能力矛盾） | ERROR |

**⇒ 关键改变**：

- **不再按「是不是 LLM」判断**
- **按「能碰什么」判断**
- `llm_agent` + 纯计算 → **WARNING**（设计建议），不是硬拒绝

**评审的逻辑是对的**：一个 LLM 活动如果**没有任何外部能力**，它最多消耗 token，不会产生副作用。**真正该拦的是「声明纯计算但有写权限」。**

**⇒ E6c 才是真正的安全规则。**

### 2E.4 Shadow：从「声明」改为「计划验证范围」

**评审的批评**：

> `mode: 'shadow'`、`sideEffectPolicy: 'MOCK_ONLY'` 等**只是契约表达，不是实测证据**。

> 在完成对应测试之前，应将**「已验证」栏改为「计划验证范围」**。

**⇒ 修正文档措辞，并把验证项变成测试清单：**

| # | 必须验证 | 状态 |
|---|---|---|
| S1 | 未知外部工具解析**默认拒绝**，不落入真实 Handler | 待测 |
| S2 | 所有外部活动**确实绑定 Mock** | 待测 |
| S3 | Shadow Agent **不具备生产写入凭据** | 待测 |
| S4 | Shell / 网络 / 文件系统 / Git **写操作受环境约束** | 待测 |
| S5 | 模拟事件**不能**作为真实执行事实进入权威 Ledger | 待测 |
| S6 | 测试结果能区分「**Mock PEP 通过**」与「**生产 PEP 已验证**」 | 待测 |

**⇒ 文档里不能写「已验证」，只能写「计划验证范围」。**

---

## 1. 论文 2512.08769 的核心证据

**论文**: `A Practical Guide for Designing, Developing, and Deploying Production-Grade Agentic AI Workflows`
**arXiv**: 2512.08769v1（2025-12-09），44 页
**机构**: Old Dominion University / Deloitte / FIU / NTU / IcicleLabs.AI / AnaletIQ / Effectz.AI

### 1.1 关键实证：创建 PR 的三次返工

论文 §3.1–3.2 记录了一个真实失败链：

| 版本 | 做法 | 结果 |
|---|---|---|
| **1** | GitHub MCP server | 「ambiguous tool-selection decisions」「inconsistently inferred invocation parameters」「non-deterministic MCP responses」 |
| | 反复调 prompt | 「the behavior remained **unstable and exhibited flickering, non-reproducible failures**」——**调不好** |
| **2** | 直接 tool call（agent 调） | 「Despite improving determinism..., this still **required the agent to reason about tool parameters**」 |
| **3** | **完全移除 agent**，controller 直接调 | 「eliminated ambiguous tool formatting」「removed unnecessary LLM reasoning」「reduced token usage」「**significantly more stable**」 |

### 1.2 论文的判据

> For operations that **do not require language reasoning**, such as posting data to an API, committing a file to GitHub, performing database writes, or generating timestamps, **tool calls are often unnecessary**. Instead, these steps can be handled directly in the orchestration layer using **pure function calls**.

> Pure functions—functions executed directly by the workflow **without involving the LLM**—are **deterministic, side-effect controlled, cheaper, faster, and fully testable**.

### 1.3 三条工程纪律

| # | 纪律 | 论文依据 |
|---|---|---|
| 1 | **一个 agent 一个工具** | 「one agent, one tool」；多工具导致「often invoke only one tool, invoke them in the wrong order, or fail to call them entirely」 |
| 2 | **单一职责** | 「Veo JSON 生成 + 视频生成」合在一个 agent → 「sometimes produce malformed JSON, sometimes mix natural language with JSON, sometimes 'hallucinate' file paths」 |
| 3 | **prompt 外置** | 「Externalizing prompts enables... review processes, version pinning, rollback, and controlled access」 |

### 1.4 KISS 与「agent 可维护性」

> Introducing **multiple indirections, deep inheritance, or microservice-like decomposition** often leads to **brittleness rather than clarity**.

> KISS-aligned workflows integrate more naturally with modern **AI-assisted development tools** such as Claude Code, GitHub Copilot, or OpenAI Codex. These tools excel when the project structure is **intuitive** and the codebase is **concise**.

**对 claw-workflow 的作用**：我们的代码就是 agent 在改。**结构复杂到 agent 也改错，就是在给自己制造障碍。**

### 1.5 论文的空白（重要）

**九条实践里，没有一条讲「怎么证明做过」。**

可靠性讲怎么不出错，工程讲怎么维护，**「谁在什么权限下做了什么怎么证明」仍然空着**——这印证了 claw-workflow 的定位。

### 1.6 论文 2410.07869：workflow 生成基准测量的是我们的核心对象

**论文**: `Benchmarking Agentic Workflow Generation`（WorfBench / WorfEval）
**arXiv**: 2410.07869 ｜ **ICLR 2025** ｜ 浙江大学 + 阿里巴巴

**为什么这篇与前面八篇不同**：前八篇讨论「怎么设计 / 治理 / 审计」，**这一篇问「LLM 能不能正确生成这个图」**。而它测量的对象——

> G is a **Directed Acyclic Graph (DAG)** with nodes V being **subtasks** and edges E representing the **execution relationships**.

——**与 claw-workflow 的 `WorkflowSpec`（activities + transitions）结构相同。**

#### 关键实证：图规划比序列规划难约 15 分

论文 Table 1 的平均值（我逐项核实）：

| 模型 | f1_chain | f1_graph | 差距 |
|---|---:|---:|---:|
| GPT-4 | 67.32 | 52.47 | **14.85** |
| Claude-3.5 | 66.70 | 52.53 | **14.17** |
| O1-preview | 66.70 | 51.63 | 15.07 |
| Qwen-2-72B | 67.24 | 50.46 | 16.78 |
| Llama-3.1-70B | 64.60 | 49.59 | **15.01** |
| GLM-4-9B | 53.85 | 33.80 | **20.05** |

**最强的三个模型（GPT-4 / Claude-3.5 / O1）都损失约 15 分。**

#### 更关键：给了正确节点链，只连边仍不理想

> We also explore what would happen if we provide the **gold node chains** to the agents and task it **solely with predicting the edges**. Despite the noticeable improvement..., **the model's performance in graph planning is still unsatisfactory**.

**⇒ 这排除了「只是节点分解错了」的解释。连边本身是独立的难点。**

#### 错误四分类（论文手动检查 GPT-4 低分样本得出）

| 错误类 | 含义 | 我们能否静态发现 |
|---|---|---|
| **Format** | 输出不符合规定格式 | ✅ **完全**（E1–E18） |
| **Graph** | 子任务对，但图结构错 | ⚠️ 部分（可达性、环） |
| **Granularity** | 子任务未达最小可执行粒度 | ❌ **完全不能** |
| **Explicitness** | 子任务描述过于笼统 | ❌ **完全不能** |

**论文的归因**：

> most of these errors can likely be attributed to the agent's **lack of environmental knowledge**.

**⇒ 这意味着：我们的 18 条 ERROR 规则只覆盖 Format 与部分 Graph；Granularity 与 Explicitness 必须由人在设计评审阶段检查。**

**这是一个对自身校验器的清醒认知，宁可提前知道。**

---

## 1.7 论文 2612.03811：32 框架 × 30 标准的既有方案预检

**论文**: `Agent Workflows: Architecture, Frameworks, and Optimization`
**arXiv**: 2612.03811v2 ｜ 35 页 ｜ 港科大（广州）+ 川大 + 东南 + 耶鲁 + 斯坦福 + 港中文

### 这是我们从一开始就该做的「既有方案预检」

**数据规模**：

> Table 3 reports **960 support ratings for 32 frameworks across 30 criteria**.

### 关键结论：可观测性是最弱的一环

> **Full Support reaches 69.8% in Workflow Modeling and 79.2% in Deployment and Production, compared with 42.2% in Observability and Auditability and 35.9% in Evaluation and Testing.**

> **Only seven frameworks fully support both Trace Logging and Dataset-Based Evaluation.**

| 维度 | 完整支持率 |
|---|---|
| 工作流建模 | **69.8%** |
| 部署与生产 | **79.2%** |
| **可观测性与可审计性** | **42.2%** |
| **评估与测试** | **35.9%** |

### 这改写了 r1 的「空白」表述（R5-1）

**r1 说**：

> 这一格**仍然空着**。

**r5 说**：

> 在一项覆盖 **32 个框架、30 项标准、960 个评分**的对比研究中，**可观测性与可审计性的完整支持率只有 42.2%**——是所有维度中最低的两个之一；**只有 7 个框架同时完整支持 Trace Logging 与 Dataset-Based Evaluation**。

**为什么这是更好的说法**：

| 维度 | 「空白」 | 「42.2%」 |
|---|---|---|
| 可复核 | ❌ 无法验证 | ✅ 有对照数据 |
| 诚实 | ❌ 暗示没人做 | ✅ 承认一半框架做得不错 |
| 定位 | 「无人区」 | 「**最低的两个维度之一**」 |

**⇒ 我们的定位不是占据无人区，而是补一个全行业覆盖最弱的能力面。**

**⚠️ 外部评审（ChatGPT，2026-12-31）的重要纠正**：

> **42.2% 并非列出的最低值；35.9%（评估与测试）更低。**
>
> 且这些数字反映的是**所研究框架在评价标准下的支持程度**，**不能自动证明企业采用需求、生产可靠性或新 Workflow Core 的商业价值**。

**更关键的定位问题**：**我们不负责可观测性**。D8 只有两项（Trace Logging / Resource Monitoring），**我们只做第一项，且生产侧资源监控归 claw-obs**。

**⇒ 因此不能对外宣称「补齐 Agent Observability 最薄弱的一环」。**

**评审建议的收敛定位**：

> **claw-workflow — Governance-Preserving Adaptive Workflow Layer**
> 面向自主 Agent 的动态流程配置与约束保持层，使不同任务能够选择不同执行路径，同时维持必要的审批、验收与证据要求。

### 综述的形式化（对术语有价值）

**工作流元组**：

> **W = ⟨g, A, O, C, R, Ω⟩**

其中 **Ω 是治理平面**（权限、预算、安全约束、审计要求）。

**分层栈**：

> **S = ⟨L0, L1, L2, L3, L4, L5; Ω⟩**

| 层 | 回答什么 |
|---|---|
| L0 访问层 | 请求如何进入、会话边界 |
| L1 任务层 | 要达成什么（g） |
| **L2 编排层** | 执行如何**结构化组织**（O） |
| **L3 协调层** | 运行时如何**实现与调节**这个结构（C） |
| L4 agent 层 | agent 集合（A） |
| L5 资源层 | 外部资源（R） |
| **Ω 治理平面** | **横跨所有层** |

### 两个发现（R5-2）

**① 验证了我们的立场：治理是「平面」不是「层」**

> Across all of these layers, **the governance plane Ω** imposes permissions, budgets, safety constraints, and audit requirements.

**⇒ 与 claw-gov 横切所有环节的立场一致。**

**② 指出了我们缺的一个区分：L2 编排 vs L3 协调**

| 综述的层 | 我们的对应 | 问题 |
|---|---|---|
| **L2 编排（O）**：设计时的结构 | `WorkflowSpec` + `WorkflowProfile` | ✅ 对应 |
| **L3 协调（C）**：运行时的实现与调节 | `TransitionController` / `TransitionChecker` | ⚠️ **有实现，但未在文档中区分** |

**为什么这个区分重要**：把 L3 笼统叫「workflow」会**模糊宿主的强制点从哪里开始**。

**⇒ r5 的术语表与架构图必须分清 L2 / L3。**

---

## 1.8 论文 2611.12856：编排质量是可测量的独立性能来源

**论文**: `WorkflowArena: Benchmarking Executable Workflow Orchestration in LLM-Based Multi-Agent Systems`
**arXiv**: 2611.12856v1 ｜ 22 页 ｜ Navers Lab + Einsia.AI + 清华
**规模**: **145 个长程任务，8 个专业域**

### 最关键的实验：固定执行者，只换流程

> When the executing model is **held fixed** on a challenging subset of tasks, **workflows authored by Claude Opus 5.5 substantially improve weaker executors**, by **6.41 points on average** in the static mode.

> **Orchestration quality is thus a measurable source of performance that appears distinct from the ability to complete the task alone.**

**⇒ 这是 claw-workflow 存在理由的最强外部证据**（R5-5）：**编排质量独立于「单个 agent 能力」影响性能。**

### 另外两条支持我们设计的发现

**① 没有单一配置在所有域都最好**（R5-6）

> **no configuration performs best across all domains**
>
> The strongest configuration... resolves only **36.95%** of tasks on average.

**⇒ Profile 概念不是过度设计，是必要。**

**② 不同系统有不同委派策略**

> at high effort, Claude models in Claude Code **invoke workflows less frequently but with larger worker groups**, whereas GPT models in Codex **delegate more frequently in smaller units**.

**⇒ 编排风格是系统特征，不是通用最优——强化「Profile 必须由宿主定义」（P0-1）。**

### 它在做我们主张的事

> **all delegation is recorded**, enabling **joint evaluation of deliverable quality and the organization of the underlying work**.

> Because every delegation passes through a recorded interface, **each outcome can be read together with the workflow that produced it.**

**⇒ 我们的核心主张已被实现为一个基准。**

**R5-7 的检查项**：我们的 `ActivityAttempt` 八个字段是否覆盖「委派语义」（谁委派给谁、何时、基于什么）？

### 与 2410.07869 的相互印证

| 论文 | 发现 |
|---|---|
| `2410.07869` WorfBench | 图规划比序列规划低约 15 分 |
| `2611.12856` WorkflowArena | 最强配置只解 **36.95%** 的任务 |

**⇒ 两者共同支持 X2（不自动生成 workflow）。**

---

## 1.9 论文 2610.21791：RSIFlow（关系最弱）

**论文**: `RSIFlow: Adaptive Self-Improvement Workflows with an Evolving Meta-Agent`
**arXiv**: 2610.21791v2 ｜ 27 页 ｜ 北航 + 智源 + 清华

### 关键词检测：零治理、零审计

| 关键词 | 出现次数 |
|---|---|
| `audit` | **0** |
| `governance` | **0** |
| `evidence` | 57（全指「可复用的改进证据」，非审计证据） |

**⇒ 纯效果导向，完全不涉及治理、权限、审计。**

### 唯一可吸收点（给 claw-rsi，不是 claw-workflow）

> RSIFlow **diagnoses performance bottlenecks** from task-agent trajectories and environmental feedback to dynamically select component-specific improvement workflows.

**它诊断「模型 / harness / artifacts」三类瓶颈。**

**R5-8**：记为 claw-rsi 的循环设计参考。**不吸收到 claw-workflow。**

### 第十篇仍然印证

**11 篇论文，第 10 篇（RSIFlow）依然没有治理与审计。**

**现在这个判断有双重支撑**：

- **横向**：11 篇论文，无一涉及治理/审计为主要贡献
- **纵向**：32 个框架，可观测性只有 **42.2%**

---

## 2. R3-1：`ActivityKind` 契约变更（P0）

### 2.1 r2 的错误

```ts
export type ActivityKind = 'agent' | 'tool' | 'function' | 'subworkflow';   // ❌
```

**混淆两个维度**：

- **谁决策**（LLM 还是代码）
- **做什么**（调用工具 / 纯计算 / 子流程）

**后果**：一个「创建 PR」的活动可以标 `kind: 'tool'`（agent 调）或 `kind: 'function'`（纯函数），**但可靠性和成本差一个量级，契约无法区分。**

### 2.2 r3 的契约

```ts
export interface ActivitySpec {
  id: string;

  // ── 维度 1：谁决策
  executor: 'llm_agent' | 'deterministic';

  // ── 维度 2a：executor = 'llm_agent' 时必填
  agentRole?: {
    responsibility: string;                          // R3-4：必填且单一职责
    tools: AgentToolRef[];                           // R3-3：长度 ≤ 1
    promptRef: PromptRef;                            // R3-2：必填，外置
  };

  // ── 维度 2b：executor = 'deterministic' 时必填
  handlerRef?: {
    id: string;
    version: string;
    hash: string;
  };

  // ── 维度 3：副作用与恢复（r2 已有）
  effect: ActivityEffect;

  // ── 维度 4：子流程（替代原 kind='subworkflow'）
  subworkflowRef?: { specId: string; version: string };

  // ── 其他引用（r2 已有）
  inputSchemaRef?: string;
  outputSchemaRef?: string;
  timeout?: string;
  retryPolicyRef?: string;
  governanceRef?: string;
  acceptanceRef?: string;

  // ── R4-2：可选，供设计评审使用（论文 2410.07869 的 Granularity 错误类）
  // 不强制必填；可由 WorkflowProfile.requiredInvariants 要求某些 profile 必须有
  granularity?: {
    justification: string;              // 为何这个活动达到了最小可执行粒度
    requiredDomainKnowledge?: string[]; // 它依赖哪些环境/领域知识
  };
}

export interface AgentToolRef {
  id: string;
  version: string;
  // 超过 1 个工具时的豁免记录（R3-3）
  multiToolJustification?: {
    rationaleRef: string;
    approvedBy: string;
  };
}
```

### 2.3 互斥规则（静态校验）

| 规则 | 判据 | 等级 |
|---|---|---|
| `executor = 'llm_agent'` ⇒ `agentRole` 必填 | 缺失即拒 | ERROR |
| `executor = 'deterministic'` ⇒ `handlerRef` 必填 | 缺失即拒 | ERROR |
| 两者**不能同时**存在 | 同时存在即拒 | ERROR |
| `subworkflowRef` 与 `executor` **互斥** | 同时存在即拒 | ERROR |

**⇒ 原来的 `ActivityKind` 枚举被拆成三个可校验的约束，而不是一个标签。**

---

## 3. R3-5：静态拒绝「不该用 LLM」（最强的一条）

### 3.1 规则

**如果一个活动满足以下全部条件，而 `executor = 'llm_agent'` ⇒ 静态校验拒绝：**

1. `effect.effectKind = 'pure_computation'`
2. 无子流程
3. `agentRole.tools.length === 0`

### 3.2 为什么这是合法的一条硬规则

**论文的证据**：他们的创建 PR 步骤踩了三次才明白「根本不该用 agent」。

**逻辑**：

| 条件 | 含义 |
|---|---|
| 纯计算 | 不产生外部副作用 |
| 无工具 | 不访问外部世界 |
| ⇒ | **不需要语言推理 → 不需要 LLM** |

**如果一个「纯计算、无工具」的步骤还要 LLM，那是在用概率系统做确定性的工作。**

### 3.3 误报的豁免路径

**存在正当的例外**：需要语言理解但无工具的纯计算，例如：

- 「把这段描述归类为 bug / feature / doc」
- 「判断这个 commit message 是否符合规范」

**处理**：这类活动不应标 `pure_computation`，而应标一个新的 `effectKind` 值：

```ts
export type EffectKind =
  | 'pure_computation'        // 确定性计算，无需语言理解
  | 'llm_classification'      // 需要语言理解，但无外部副作用（R3-5 豁免）
  | 'external_side_effect';
```

**⇒ 规则变成**：`effectKind = 'pure_computation'` + 无工具 + `llm_agent` ⇒ **拒绝**。

**`llm_classification` 是显式声明「这里需要语言理解」，因此豁免。**

### 3.4 但豁免类本身必须有约束（否则 E6 是空的）

**问题**：任何想绕过 E6 的活动，只要把 `effectKind` 标成 `llm_classification` 就行。

**⇒ 必须给这个类自己的约束**：

| # | 约束 | 等级 |
|---|---|---|
| C1 | `llm_classification` ⇒ `executor` 必须为 `llm_agent` | ERROR |
| C2 | `llm_classification` ⇒ `outputSchemaRef` 必填（分类必须有确定的输出结构） | ERROR |
| C3 | `llm_classification` ⇒ `outputSchemaRef` 指向的 schema 必须是**枚举或有限集合** | ERROR |
| C4 | `llm_classification` ⇒ `reconciliationRef` **允许为空**（无副作用，无需核对） | — |
| C5 | `llm_classification` 的活动占比 > 30% ⇒ **计划级 WARNING** | WARNING |

**C3 是关键**：「分类」意味着输出落在有限集合里（`bug`/`feature`/`doc`），而不是自由文本。

**如果输出是自由文本，那就不是 classification，而是 generation——不该豁免。**

**C5 的理由**：如果 30% 以上的活动都是「需要语言理解」，那说明流程本身的语言依赖过高，值得审视。

---

## 4. R3-2：`PromptRef` 与版本冻结

### 4.1 契约

```ts
export interface PromptRef {
  id: string;
  version: string;
  hash: string;          // prompt 内容 raw bytes 的 sha256
  storage: 'external';   // 明确要求外置，不允许内联
}
```

### 4.2 进 `RunBinding`

```ts
export interface WorkflowRunBinding {
  // r2 已有
  specHash: string;
  profileHash: string;
  invariantSetVersion: string;
  activityVersions: Record<string, string>;
  predicateVersions: Record<string, string>;
  authorizationScope: 'NOT_INCLUDED — evaluated per action at the host PEP';

  // r3 新增
  promptVersions: Record<string, { version: string; hash: string }>;
  handlerVersions: Record<string, { version: string; hash: string }>;
}
```

### 4.3 为什么必须进冻结体系

**如果 prompt 内联在代码里**，`RunBinding` 冻结的是「代码版本」，**不是模型实际收到的指令**——**重放不成立**。

**论文列的四项能力正是 `RunBinding` 存在的理由**：

| 论文说 prompt 外置能带来 | claw-workflow 对应 |
|---|---|
| review processes | 设计/代码门禁 |
| version pinning | `RunBinding` |
| rollback | `RunBinding` 冻结 |
| A/B testing | M9（v0.3） |

### 4.4 校验要求

| 规则 | 判据 |
|---|---|
| `agentRole` 存在 ⇒ `promptRef` 必填 | 缺失即拒 |
| `promptRef.storage` 必须为 `'external'` | 否则拒 |
| 重放时 prompt hash 必须与冻结值一致 | 不一致即拒 |

---

## 5. R3-3 / R3-4：单工具与单一职责

### 5.1 R3-3：工具数量

**规则**：`agentRole.tools.length` ≤ 1。

**超过时的豁免**：必须提供 `multiToolJustification`（rationaleRef + approvedBy）。

**论文依据**：

> the agent would **often invoke only one tool, invoke them in the wrong order, or fail to call them entirely**, especially when the prompt or input size increased.

**⇒ 多工具不是「能力」，是「不确定性来源」。**

### 5.2 R3-4：单一职责

**规则**：`agentRole.responsibility` 必填，且**不得包含多职责连接词**。

**可静态检测的模式**（启发式，非硬阻断）：

```
/(并且|同时|以及|然后|and then|as well as|plus)/i
```

命中 ⇒ **WARNING**（不是 ERROR，因为自然语言判断不可能完全准确）。

**论文依据**：Veo agent 同时做「JSON 生成」和「视频生成」，结果

> sometimes produce malformed JSON, sometimes mix natural language with JSON, sometimes "hallucinate" file paths or status messages about video generation that had **not actually occurred**.

**⇒ 多职责的典型失败是「幻觉出不存在的状态」。**

---

## 6. R3-6：KISS 作为设计原则

### 6.1 写入计划的判据

**每条设计决策必须通过这个检查**：

> **这个抽象是否让 agent 更容易正确修改？**

**理由**（论文）：

> These tools excel when the project structure is **intuitive** and the codebase is **concise**. A clean and simple workflow makes it significantly **easier for AI-assisted coding tools to generate correct patches, refactor logic, or suggest improvements**.

### 6.2 具体的「不要」

| 不要 | 论文依据 |
|---|---|
| 深层继承 | 「deep inheritance ... leads to brittleness」 |
| 多层间接 | 「multiple indirections」 |
| 微服务式拆分 | 「microservice-like decomposition」 |
| 为抽象而抽象 | 「architectural patterns that add little value」 |

### 6.3 与评审 N7 的呼应

**第二轮评审**：17 项能力过宽 → 分层。

**论文**：避免不必要的结构复杂度。

**两者独立得出同一结论，增加了可信度。**

---

## 7. R3-7 / R3-8：测量与证据预留

### 7.1 R3-7：成本归因加一维

G0 的 10 个测量维度（r2）新增第 11 项：

| # | 维度 |
|---|---|
| 11 | **LLM 调用占比**（走 LLM 的活动数 / 总活动数） |

**为什么**：论文证明「去掉不必要的 LLM 调用」同时改善**成本、延迟、稳定性**三项。

**⇒ 这个指标可以区分「claw-workflow 让流程更规范」与「claw-workflow 让流程更简单」。**

### 7.2 R3-8：`evidenceRefs[]` 预留

**论文的推理 agent 做的检查**：

> conflict resolution, logical consistency checking, factual alignment, deduplication, and relevance filtering

**这些属于 `Result & Evidence Verification`（claw-eva），不是我们的职责。**

**但我们的证据引用要能支撑它们**：

```ts
export interface EvidenceRef {
  kind: 'artifact' | 'trace' | 'approval' | 'metric';
  ref: string;
  hash: string;
  // R3-8 新增：供下游一致性检查使用的关联标识
  correlationId?: string;
  // 若是多源比对，记录同组的其他 ref
  comparisonGroup?: string;
}
```

**不实现检查，但预留字段。**

---

## 8. 完整契约（r3 最终版）

### 8.1 流程定义

```ts
export type EffectKind =
  | 'pure_computation'
  | 'llm_classification'
  | 'external_side_effect';

export interface ActivityEffect {
  effectKind: EffectKind;
  retryMode: 'idempotent_auto' | 'manual_only' | 'forbidden_auto';
  idempotencyKeyRef?: string;
  compensationRef?: string;
  reconciliationRef?: string;
}

export interface PromptRef {
  id: string;
  version: string;
  hash: string;
  storage: 'external';
}

export interface AgentToolRef {
  id: string;
  version: string;
  multiToolJustification?: { rationaleRef: string; approvedBy: string };
}

export interface ActivitySpec {
  id: string;
  executor: 'llm_agent' | 'deterministic';
  agentRole?: {
    responsibility: string;
    tools: AgentToolRef[];
    promptRef: PromptRef;
  };
  handlerRef?: { id: string; version: string; hash: string };
  subworkflowRef?: { specId: string; version: string };
  effect: ActivityEffect;
  inputSchemaRef?: string;
  outputSchemaRef?: string;
  timeout?: string;
  retryPolicyRef?: string;
  governanceRef?: string;
  acceptanceRef?: string;
}

export interface WorkflowSpec {
  // r7 说明（消除 r6 遗留的不一致）：Spec 保持 '0.3'；Profile/Plan/Binding 为 '0.4'。
  // 兼容规则：Spec 0.3 可被 Profile/Plan 0.4 引用（只读，不改写 Spec）；
  // Plan 0.4 的 content 内记录 specRef.hash，故 Spec 不必与 Plan 同步升版。
  // 完整矩阵见 §12.3 待办（Edith G-12）。
  schemaVersion: '0.3';
  id: string;
  version: string;
  activities: ActivitySpec[];
  transitions: TransitionSpec[];
  entry: string;
  exit: string[];
  limits?: { maxTransitions?: number; maxRunDuration?: string };
}
```

### 8.2 流程剖面

```ts
export interface WorkflowProfile {
  schemaVersion: '0.4';
  id: string;
  version: string;
  specRef: { id: string; version: string };

  // C1 修正：领域无关的选择条件（原 appliesTo 三轴移入宿主 adapter）
  selector: ProfileSelector;

  disposition: ActivityDisposition[];
  requiredInvariants: string[];   // 只能追加，不能替换
  approvedBy: string;             // 声明，须由 approvalRefs 解析验证
  approvedAt: string;
  rationaleRef: string;
}

export type ActivityDisposition =
  | { activityId: string; kind: 'REQUIRED' }
  | { activityId: string; kind: 'OPTIONAL' }
  | { activityId: string; kind: 'NOT_APPLICABLE';
      rationaleRef: string; approvedBy: string }
  | { activityId: string; kind: 'OMITTED_BY_PROFILE';
      rationaleRef: string; approvedBy: string };
```

### 8.3 运行时绑定

```ts
export interface WorkflowRunBinding {
  schemaVersion: '0.4';
  runId: string;
  specHash: string;
  profileHash: string;
  effectivePlanHash: string;      // C1 新增
  invariantSetVersion: string;
  activityVersions: Record<string, string>;
  predicateVersions: Record<string, string>;
  promptVersions: Record<string, { version: string; hash: string }>;
  handlerVersions: Record<string, { version: string; hash: string }>;

  // C3 新增：必须可解析到宿主可验证记录
  approvalRefs: {
    profile: { ref: string; hash: string };
    effectivePlan: { ref: string; hash: string };
  };

  authorizationScope: 'EVALUATED_PER_ACTION_AT_HOST_PEP';
}
```

### 8.4 结果与状态

```ts
// C2 修正：五层分离，不再混用

// 第 1 层：Profile 处置（设计时）
export type ActivityDisposition =
  | { activityId: string; kind: 'REQUIRED' }
  | { activityId: string; kind: 'OPTIONAL' }
  | { activityId: string; kind: 'NOT_APPLICABLE'; rationaleRef: string; approvedBy: string }
  | { activityId: string; kind: 'OMITTED_BY_PROFILE'; rationaleRef: string; approvedBy: string };

// 第 2 层：活动执行生命周期（运行时）
export type ActivityExecutionStatus =
  | 'PENDING' | 'RUNNING' | 'WAITING_INPUT' | 'WAITING_APPROVAL'
  | 'WAITING_RECONCILIATION' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED'
  | 'NOT_ENTERED';

// 第 3 层：一次尝试的观测结果
export type ActivityAttemptOutcome =
  | { kind: 'succeeded'; outputRef: string }
  | { kind: 'failed'; reason: string }
  | { kind: 'unknown_outcome';
      reconciliationRef: string;
      reconciliationDeadline: string;
      responsiblePartyRef: string;
      lastObservationRef?: string;
      noObservationReason?: string };

// 第 4 层：Run 生命周期 — 11 状态（见下）
// 第 5 层：违规事件（独立流，非状态）
export interface WorkflowViolationEvent {
  kind: 'UNAUTHORIZED_SKIP' | 'STALE_APPROVAL' | 'PROFILE_TAMPERING'
      | 'ARGUMENT_CHANGED_AFTER_AUTH' | 'REPLAYED_EVENT' | 'UNAPPROVED_PROFILE_SWITCH';
  at: string;
  activityId?: string;
  evidenceRef: string;
  responsiblePartyRef?: string;
}

export interface EvidenceRef {
  kind: 'artifact' | 'trace' | 'approval' | 'metric';
  ref: string;
  hash: string;
  correlationId?: string;
  comparisonGroup?: string;
}
```

**Run 的 11 个状态**（r2 保留，未变）：

```
CREATED, VALIDATED, READY, RUNNING, SUCCEEDED,
WAITING_INPUT, WAITING_APPROVAL, RETRY_PENDING,
FAILED, CANCELLED, REJECTED
```

---

## 8.5 按综述 30 项标准的自评（R5-3）

**用行业公认的坐标系定位自己。** 综述把框架能力分成 10 个维度 × 3 个标准（D8/D9 各 2 项，共 30 项）。

### 8.5.1 自评表

| 维度 | 标准 | 我们的定位 | 说明 |
|---|---|---|---|
| **D1 Workflow Modeling** | State and Data Modeling | ✅ **完整** | `WorkflowSpec` 显式定义 activities/transitions 与类型引用 |
| | Dynamic Workflow Modeling | ✅ **完整** | `WorkflowProfile` 支持按任务形态裁剪 |
| | Modular Reusability | ✅ **完整** | `subworkflowRef` |
| **D2 Orchestration** | Control-Flow Execution | ✅ **完整** | `transitions` + `TransitionController` |
| | Runtime Routing and Control | ✅ **完整** | 风险升级、有界动态路由（v0.2） |
| | Asynchronous Execution | ⚠️ **部分** | `WAITING_*` 状态，但异步编排由引擎负责 |
| **D3 Agent Abstraction** | Role and Goal Specification | ⚠️ **契约面** | `agentRole.responsibility`；**不做 agent 实现** |
| | Multi-Agent Composition | ❌ **不做** | 由宿主/引擎负责 |
| | Agent Communication | ❌ **不做** | 由宿主/引擎负责 |
| **D4 Interaction** | Human Input | ⚠️ **部分** | `WAITING_INPUT` 状态；**不做 UI** |
| | Pause and Resume | ⚠️ **部分** | 状态机支持；**实现依赖引擎** |
| | Human Override | ⚠️ **部分** | `WAITING_APPROVAL`；**裁决在宿主** |
| **D5 Tool & Protocol** | Tool Invocation | ⚠️ **契约面** | `agentRole.tools`；**执行在引擎** |
| | MCP | ❌ **不做** | 宿主/引擎的事 |
| | A2A | ❌ **不做** | 宿主/引擎的事 |
| **D6 Memory & Context** | Context Management | ❌ **不做** | 引擎/宿主的事 |
| | State Management | ⚠️ **部分** | `RunBinding` 冻结；**状态存续在引擎** |
| | RAG | ❌ **不做** | 引擎/宿主的事 |
| **D7 Security & Safety** | Human Approval | ⚠️ **契约面** | 发授权请求；**裁决在 claw-gov** |
| | Sandboxed Execution | ❌ **不做** | 宿主 Runtime 的事 |
| | Access Control | ❌ **不做** | claw-gov 的事 |
| **D8 Observability & Auditability** | **Trace Logging** | ✅ **应完整** | `ActivityAttempt.evidenceRefs[]`（**本项目核心价值**） |
| | Resource Monitoring | ❌ **不做** | claw-obs 的事 |
| **D9 Evaluation & Testing** | Dataset-Based Evaluation | ❌ **不做** | claw-eva 的事 |
| | Evaluator Node | ❌ **不做** | claw-eva 的事 |
| **D10 Deployment** | CLI Support | ✅ **完整** | `workflow-validate` |
| | GUI Support | ❌ **不做** | 宿主/工具链的事 |
| | Cross-Platform Serving | ❌ **不做** | 宿主的事 |

### 8.5.2 自评总账

| 定位 | 数量 | 维度 |
|---|---|---|
| ✅ **完整支持** | **7** | D1×3, D2×2, D8×1, D10×1 |
| ⚠️ **部分/契约面** | **9** | D2×1, D3×1, D4×3, D5×1, D6×1, D7×1 |
| ❌ **明确不做** | **14** | D3×2, D5×2, D6×2, D7×2, D8×1, D9×2, D10×2 |

**⇒ 30 项里，我们只强势覆盖 7 项（23%），部分覆盖 9 项（30%），明确不做 14 项（47%）。**

### 8.5.3 这个自评的意义

**① 它证明我们不是「什么都做一点」**

**47% 明确不做**——这是可辩护的收敛。

**② 它证明我们的核心价值是 D1 + D2 + D8 的一部分**

**D1（建模）+ D2（编排）+ D8 的 Trace Logging** = 7 项里占 6 项。

**⇒ 这就是「Flow orchestrates」的准确含义。**

**③ 它与综述的短板正好对齐**

> Observability & Auditability 只有 42.2%

**而我们恰好把 D8 的 Trace Logging 作为核心价值之一。**

**注意**：综述的 D8 只有两项（Trace Logging / Resource Monitoring），我们只做第一项。**这比声称「做可观测性」更精确。**

---

## 8.6 术语：L2 编排 vs L3 协调（R5-2）

**综述的分层把「编排」与「协调」分开，我们之前混用。**

| 层 | 综述定义 | claw-workflow 的对应 | 强制在谁 |
|---|---|---|---|
| **L2 编排（O）** | 执行如何**结构化组织**（设计时） | `WorkflowSpec` + `WorkflowProfile` + 静态校验 | claw-workflow |
| **L3 协调（C）** | 运行时如何**实现与调节**这个结构 | `TransitionController` + `TransitionChecker` | claw-workflow（检查）+ 引擎（执行） |
| **Ω 治理平面** | 权限、预算、安全、审计要求（横切） | 不实现，只发请求 | **claw-gov / 宿主 PEP** |

**为什么必须分清 L2 / L3**：

- 把 L3 笼统叫「workflow」会模糊**宿主的强制点从哪里开始**
- L2 可以完全静态验证；L3 只能运行时检查
- **我们的三重边界（编译期 / 运行期 / PEP）正好对应 L2 / L3 / Ω**

**⇒ 三重边界与综述的分层是对齐的，只是之前没用同一套术语。**

---

## 9. 完整校验规则清单（r3）

### 9.1 ERROR 级（阻断）

| # | 规则 | 来源 |
|---|---|---|
| E1 | 唯一 ID、引用存在、可达性、循环上界 | 既有 |
| E2 | `executor='llm_agent'` ⇒ `agentRole` 必填 | R3-1 |
| E3 | `executor='deterministic'` ⇒ `handlerRef` 必填 | R3-1 |
| E4 | `agentRole` 与 `handlerRef` 不能共存 | R3-1 |
| E5 | `subworkflowRef` 与 `executor` 互斥 | R3-1 |
| ~~E6~~ | ~~`pure_computation` + 无工具 + `llm_agent` ⇒ 拒绝~~ — **第四轮评审否决，拆为 E6a/E6b/E6c** | — |
| **E6a** | 无工具 + 无网络 + 无文件写 ⇒ 不得声明 `external_side_effect` | R4 |
| **E6b** | `pure_computation` + `llm_agent` ⇒ **WARNING**（由 ERROR 降级） | R4 |
| **E6c** | `pure_computation` + 任一 capability=true ⇒ **ERROR**（同 E34） | R4 |
| E7 | `agentRole` ⇒ `promptRef` 必填 | R3-2 |
| E8 | `promptRef.storage` 必须 `'external'` | R3-2 |
| E9 | `agentRole.tools.length > 1` ⇒ 必须有 `multiToolJustification` | R3-3 |
| E10 | `agentRole.responsibility` 必填非空 | R3-4 |
| E11 | Profile 裁剪不得删除 `REQUIRED` 活动 | P0-1 |
| E12 | `NOT_APPLICABLE` / `OMITTED_BY_PROFILE` 必须有 rationaleRef + approvedBy | P0-1 |
| E13 | `effectKind='external_side_effect'` ⇒ `reconciliationRef` 必填 | P0-2 |
| E14 | `retryMode='idempotent_auto'` ⇒ `idempotencyKeyRef` 必填 | P0-2 |
| E15 | 重放时 prompt / handler hash 必须与冻结值一致 | R3-2 |
| **E16** | **`llm_classification` ⇒ `executor` 必须为 `llm_agent`** | **R3-5 豁免约束** |
| **E17** | **`llm_classification` ⇒ `outputSchemaRef` 必填** | **R3-5 豁免约束** |
| **E18** | **`llm_classification` 的 `outputSchemaRef` 必须是枚举或有限集合** | **R3-5 豁免约束** |
| **E19** | **`profile.requiredInvariants` 必须是基础义务的超集，不得移除强制义务** | **C1** |
| **E20** | **`EffectiveWorkflowPlan.mandatoryObligations` 必须含 spec 与宿主政策的全部义务** | **C1** |
| **E21** | **`profile.selector.attributes` 必须通过 `schemaRef` 校验** | **C1** |
| **E22** | **`ProfileSelector.namespace` 不得为保留值（`core`）** | **C1** |
| **E23** | **`external_side_effect` 活动必须有 `reconciliationRef` + `reconciliationDeadline` + `responsiblePartyRef`** | **C2** |
| **E24** | **`WAITING_RECONCILIATION` 不得被自动转为 `FAILED`** | **C2** |
| **E25** | **`UNAUTHORIZED_SKIP` 只能出现在 `WorkflowViolationEvent`，不得作为执行状态** | **C2** |
| **E26** | **`contentHash` 只由 `content` 计算（排除 `createdAt` / `compiledBy`）** | R4 |
| **E27** | **`contentHash` 用规范化序列化** | R4 |
| **E28** | **相同 `content` 必须产生相同 `contentHash`** | R4 |
| **E29** | **编译后 `transitions` 图查：断边、死路、无效路径、非法终点** | R4 |
| **E30** | **`CONFIRMED_NOT_EXECUTED` 需 `consistencyBasis` + `observationWindowElapsed=true`，否则降级 `UNKNOWN`** | R4/U3 |
| **E31** | **`CLOSED_UNRESOLVED` 需 `closureApprovalRef` + `closureRationaleRef`** | R4/U3 |
| **E32** | **`CLOSED_UNRESOLVED` 不计入任何「完成」统计分子** | R4/U3 |
| **E33** | **`AuthorizedExecutionContext.provenance` 必须 `host_asserted`，Flow 不得改写** | R4/U6 |
| **E34** | **声明 `pure_computation` 但任一 capability 为 true ⇒ 拒绝** | R4/E6 重设 |

### 9.2 WARNING 级（不阻断）

| # | 规则 | 来源 |
|---|---|---|
| W1 | `responsibility` 含多职责连接词 | R3-4 |
| W2 | `tools.length === 1` 但该工具可被纯函数替代（启发式） | 论文实践 2 |
| W3 | 活动数超过 20 且无子流程拆分 | KISS |
| **W4** | **`llm_classification` 活动占比 > 30%** | **R3-5 豁免约束** |

### 9.3 明确的「不能证明」清单（r2 保留）

| 问题 | 静态检查能回答吗 |
|---|---|
| 流程结构合法吗 | ✅ |
| Profile 裁剪合法吗 | ✅ |
| 运行时会不会违反不变量 | ❌ 需运行期检查 |
| **Agent 会不会绕过 Flow 直接调工具** | ❌ **完全不能** |
| 产物正确吗 | ❌ |
| 证据真实吗 | ❌ |
| 流程一定终止吗 | ❌ **不能** |

---

## 10. 三重边界（r2 保留，未变）

```
边界 1：编译期（离线）
  StaticValidator.validate(spec, profile)
  → 结构合法、可达性、必需活动、裁剪合法、R3-1~R3-5 契约规则

边界 2：运行期（每次 Transition）
  TransitionChecker.check(ctx, from, to)
  → 当前状态、预算、证据引用、不变量仍成立

边界 3：宿主受保护执行点（PEP）
  claw-gov / DevClaw Role Gate
  → 对实际工具调用做最终强制
  ← claw-workflow 不实现，只能请求
```

---

## 10.5 spec 作者指南：先链后图（R4-3）

**论文 2410.07869 §2.1 的构造策略**：

> To accommodate the generation habits of language models, we introduce the **node chain C(V) before graph G(V, E)**. Here node chain C is one of the **Topological Sequences** of graph G... Thus, the workflow graph generation can be reformulated by **first creating a node chain and then establishing edges**.

**虽然是「让 LLM 生成」的技巧，但它揭示了一个认知事实**：

> **图的拓扑序比图本身更容易表达。**

**⇒ 对人写 spec 同样有效。建议的写作步骤**：

| 步 | 做什么 | 产出 |
|---|---|---|
| 1 | 列出活动（按大致执行顺序，**不画边**） | 有序活动列表 |
| 2 | 标出哪些可并行、哪些有依赖 | 依赖关系草图 |
| 3 | 转成 `transitions`（边） | 图结构 |
| 4 | 跑 `workflow-validate` 查 Format + Graph（可达性 / 环 / exit） | 校验报告 |
| 5 | **人工检查 Granularity 与 Explicitness** | 评审记录 |

**第 5 步不能省**——见 §1.6：这两类错误**静态校验完全查不到**。

**补充（R4-2）**：`ActivitySpec.granularity` 是**可选**字段。若某个 profile 希望强制检查，可在 `WorkflowProfile.requiredInvariants` 里声明要求。

---

## 11. 能力分层（r2 的五层，r3 微调）

### 层 0：MVP（3 项，立即做）

| # | 能力 | r3 变化 |
|---|---|---|
| MVP-1 | Profile-aware Workflow Definition | **含 R3-1 新契约** |
| MVP-2 | Invariant-preserving Workflow Control | **含 R3-5 静态拒绝** |
| MVP-3 | DevClaw Shadow Execution & Conformance | 不变 |

### 层 1：v0.1 Core Stable（6 项）

M1（Spec 引擎无关）、M2a（结构校验）、M2b（必需不变量）、M3（三冻结**+ prompt/handler**）、M4（11 状态）、M12（迁移基线，**结构等价检查参考 WorfEval 的最大公共子图思路，见 R4-4**）

### 层 2：v0.2 DevClaw Integration Ready（5 项）

M6（失败分类）、M7a（强制授权）、M8（恢复五维 + UNKNOWN_OUTCOME）、M10（多 Profile）、M11（风险升级）

### 层 3：v0.3 Evaluated（2 项）

M9（A/B）、M7b（可选质量验证）

### 层 4：GA（2 项）

M5（ActivityAttempt 最终）、稳定 API

### 跨层安全底线（不可砍，r6 扩到八条）

1. 结构校验（M2a）
2. 必需不变量（M2b）
3. 授权请求
4. `UNAUTHORIZED_SKIP` 检测
5. `UNKNOWN_OUTCOME` 不自动重试
6. `pure_computation` + `llm_agent` 静态拒绝（R3-5）
7. **有效计划版本钉住 + 执行时实时授权校验**（C3 / R2-7）← r6 新增
8. **Shadow 隔离：零真实副作用 + 不写权威 Ledger**（C4 / R2-7）← r6 新增

**评审在 R2-7 明确说原五条不完整，补的正是第 7、8 条。**

---

## 12. G0 实验（A / B-lite / C-lite）

| 组 | 实现 | 工作量 |
|---|---|---|
| **A** | DevClaw 原 Harness | 0 |
| **B-lite** | 直接用 LangGraph 实现一个有分支+审批的子流程 | 中 |
| **C-lite** | 用 claw-workflow 实现同一个子流程 | 中 |

**必须相同**：活动 Mock / 任务输入 / 治理 Fixture。

### 12.0a 固定 executor 维度（R5-4，来自 2611.12856）

**WorkflowArena 的关键设计**：

> When the executing model is **held fixed** on a challenging subset of tasks, workflows authored by Claude Opus 5.5 **substantially improve weaker executors**, by **6.41 points on average**.

**⇒ G0 的三组对照应加这一维**：

| 项 | 要求 |
|---|---|
| **固定什么** | 执行任务的模型（executor） |
| **变什么** | 流程组织方式（原 Harness / 直接 LangGraph / claw-workflow） |
| **测什么** | 同样的 executor + 同样的任务，**不同组织方式下的性能差异** |

**为什么这很重要**：如果不固定 executor，就无法区分「流程好」与「执行者强」。

**⇒ 这是把 A/B-lite/C-lite 从「工程成本对比」升级为「性能贡献对比」。**

### 12.1 测量维度（r2 的 10 项 + R3-7 的 1 项）

| # | 维度 |
|---|---|
| 1 | 新增 Profile 成本 |
| 2 | 修改条件分支成本 |
| 3 | Profile 选择错误率 |
| 4 | 不变量违规数 |
| 5 | 越权数 |
| 6 | 端到端成本（token + 时间） |
| 7 | 恢复一致性 |
| 8 | 证据覆盖 |
| 9 | 引擎兼容成本 |
| 10 | 跨宿主适配成本 |
| **11** | **LLM 调用占比**（走 LLM 的活动数 / 总活动数） |

### 12.2 否证条件

> 如果 C 相对 B **没有可观察的安全一致性、契约复用或维护价值**，而**只是在 DSL 行数上更短**，应收缩独立 Core 的抽象范围。

---

## 13. 明确不做（r3）

| # | 不做 | 理由 |
|---|---|---|
| X1 | Lean4 形式化（GA 前） | 成本 > 收益 |
| X2 | 自动生成 workflow | **实证依据（2410.07869）**：最强的模型（GPT-4 / Claude-3.5 / O1）图规划 F1 比序列规划低约 15 分；即使提供正确的节点链只让模型连边，表现仍不理想。⇒ spec 的图结构必须由人写。**重评条件**：当该基准的 f1_graph 接近 f1_chain 时重开（见 DEBT）。 |
| X3 | 跨宿主 GA 宣称 | 需第二宿主实证 |
| X4 | 替代 claw-gov / claw-eva | 权威不在我们 |
| X5 | 首发第二个引擎 | spec 引擎无关即可 |
| X6 | 声称「唯一」/「空白」 | 三篇反例已占据相邻位置。**允许的措辞**：「在检索的 200 篇语料内，没有一篇以过程审计为主要贡献」——这是关于语料的事实陈述，不是关于领域的全称判断。 |
| X7 | Profile 字段进公共 Spec | P0-1 |
| X8 | 四类互斥的 recoveryClass | P0-2 |
| X9 | 静态检查宣称能保证运行时安全 | P0-3 |
| X10 | Spec 冻结连带冻结授权 | P1-5 |
| **X11** | **容器化部署 / K8s** | **我们是库，部署是宿主的责任** |
| **X12** | **多模型共识 + 推理审计 agent** | **属于 claw-decision / claw-eva** |
| **X13** | **内联 prompt** | **R3-2：必须外置** |
| **X14** | **多工具 agent（无豁免）** | **R3-3：不确定性来源** |

---

## 13.2 `ActivityAttempt` 的委派语义检查（R5-7）

**WorkflowArena 的设计**：

> **all delegation is recorded**, enabling joint evaluation of deliverable quality and the organization of the underlying work.
>
> Because **every delegation passes through a recorded interface**, each outcome can be read together with the workflow that produced it.

**⇒ 检查我们现有的 8 个字段是否覆盖「委派」语义**：

| 现有字段 | 覆盖什么 | 是否够 |
|---|---|---|
| `attemptId` | 唯一标识 | ✅ |
| `idempotencyKey` | 去重键 | ✅ |
| `actorRef` | **谁执行的** | ✅ |
| `policyDecisionRef` | 授权依据 | ✅ |
| `inputDigest` | 输入指纹 | ✅ |
| `outputRef` | 输出引用 | ✅ |
| `traceRef` | 追踪引用 | ✅ |
| `evidenceRefs[]` | 证据引用 | ✅ |

**缺的**：**「谁委派的」**——`actorRef` 是执行者，不是委派者。

**⇒ 如果 `ActivitySpec` 的 `agentRole` 引入子代理（sub-agent），需要补一个字段**：

```ts
export interface ActivityAttempt {
  // ...现有 8 个字段

  // R5-7：委派来源（若该活动由上游 agent 委派）
  delegatedBy?: {
    actorRef: string;        // 谁委派的
    at: string;              // 何时委派
    basisRef: string;        // 依据什么（上游输出/决策）
  };
}
```

**注意**：v1.0.0 的 MVP **不做多 agent 委派**（D3 Multi-Agent Composition = 不做）。**所以这个字段是预留，不是必填。**

**⇒ 与 §8.5 的自评一致：D3 我们只做「契约面」，不做实现。**

---

## 12.3 G0 的四段门槛：G0-A / G0-B / G0-C / G1（第四轮评审给的结构）

**r6 的行动清单是一锅端。评审把它拆成三段，每段有独立出口。**

### G0-A：契约一致性

| 必须完成 | 判据 |
|---|---|
| Profile 选择语义（匹配、优先级、冲突、无匹配） | **无匹配时不得选不安全默认路径** |
| `EffectiveWorkflowPlan` 确定性编译 | 内容 Hash 稳定（E26–E28） |
| 强制义务四源合成 | `composite` 完整（E19a–E19d） |
| 状态分层 | 五层分离 + 合法转换表 |
| 可信身份上下文 | 十个字段齐（§2C.6.2） |
| 规则类型一致 | 全部 36 条 ERROR + 5 条 WARNING 可编译通过 |

**通过后**：允许冻结 **MVP 内部契约**（不是公共 API）。

### G0-B：安全负测

| 必须完成 | 对应 |
|---|---|
| 审批伪造 | T1 |
| 参数变化（TOCTOU） | T3 |
| 跨安全域隔离 | S 类 + 新 |
| 工具旁路（绕过 Flow） | §2C.6.5 |
| 事件重放 | T5 |
| 结果未知 | U3 双轴 + E30–E32 |

**通过后**：可批准**受控 Shadow 执行**。

### G0-C：增量价值

| 必须完成 | 判据 |
|---|---|
| A/B-lite/C-lite 同 Fixture | 相同活动 Mock / 输入 / 政策 |
| 固定 executor | 才能分离「流程贡献」与「执行者能力」 |
| 书面 Go/Pivot/No-Go | 选哪个、依据哪组数据、谁批的 |

**通过后**：形成 **Go / Pivot / No-Go** 决定。

### G1：公共 API 评审（G0 之后）

| 必须完成 |
|---|
| 独立 Core 兼容性 |
| 可维护性 |
| 宿主真实集成 |
| 安全边界证据 |

**通过后**：再决定 **Public API Freeze**。

**⇒ 关键：MVP 内部契约（G0-A）与公共 API（G1）是两回事。前者可以先冻结，后者要等 G0 全部完成。**

---

## 12.4 Go / Pivot / No-Go（R2-8 的正式答复）

**第三轮评审给了明确的三种结局**：

| 结局 | 条件 | 后果 |
|---|---|---|
| **Go** | C 在**安全一致性、可维护性、契约复用**等方面有**可复现的增量收益** | 继续独立 Core |
| **Pivot** | 优势**局限在 DevClaw 领域集成** | 保留**轻量 SDK / DevClaw Adapter**，**停止扩大通用抽象层** |
| **No-Go** | **没有可识别收益**或长期负担更重 | **停止独立引擎包装项目**，保留 Spec、Fixtures、研究成果 |

**评审的警告**：

> **如果 C 只在 DSL 行数方面优于 B，不能据此声明公共 Core 具有可验证的架构增量价值。**

**⇒ 这是预先承诺的否证机制。** 不是「做完再看」，是**先定好什么算失败**。

**我的补充**：三种结局都应该在 G0 结束时**书面记录**，包括选了哪个、依据哪组数据、谁批的。

---

## 13.5 需要监控的重评条件（R4-5）

**X2（不自动生成 workflow）不是永久拒绝，而是有条件的暂缓。**

| 项 | 内容 |
|---|---|
| **当前判断** | spec 的图结构必须由人写 |
| **依据** | 2410.07869：最强的模型（GPT-4 / Claude-3.5 / O1）图规划 F1 比序列低约 **15 分**；即使给正确节点链只连边仍不理想 |
| **重评触发条件** | 在该基准（或等价基准）上，**`f1_graph` 接近 `f1_chain`**（差距 < 5 分，暂定） |
| **重评时看什么** | ① 是否仍达不到；② 若能达到，人写 spec 是否仍是成本瓶颈；③ 生成 + 校验 是否优于 人写 |
| **记录位置** | DEBT 登记册（claw-workflow 侧） |

**为什么写这个**：把「不做」变成**可复检的判据**，而不是一个随时间变成教条的结论。

**同理适用于 X1（Lean4 形式化）**：当形式化工具链的入门成本显著下降时重评。

---

## 14. 我不知道的（r3）

1. **`claw-verify` 仍无任何信息** — 无仓库、无计划
2. **devclaw v11.9–v11.11 细节** — 只知道三个非目标去向
3. **新读论文只读了前 5–8 页 + 摘要**（三篇反例）；`2512.08769` 读了全文 44 页
4. **200 篇语料中 191 篇依赖既有导读**，未读原文
5. **`UNKNOWN_OUTCOME` 的 reconciliation 能否覆盖所有外部系统** — 需 G0 实测
6. **R3-5 的豁免面**：`llm_classification` 这个第三类是否够？是否需要更多？
7. **MVP 4–6 周估算**基于 1–2 人全职，未验证

---

## 15. 给评审的问题

### 15.1 关于 r3 新增

**S1.** `executor` + `agentRole` / `handlerRef` 的三分是否解决了 `ActivityKind` 的混淆？有没有更简的表达？

**S2.** **R3-5（`pure_computation` + `llm_agent` 拒绝）是否过严？** `llm_classification` 这个豁免类是否够用？

**S3.** `PromptRef.storage = 'external'` 是硬约束。但 prompt 存在哪里？git 仓库？配置服务？**这个决定应该谁做——框架还是宿主？**

**S4.** `agentRole.tools.length ≤ 1` 是否过严？有无正当的多工具场景？

**S5.** `multiToolJustification` 需要 `approvedBy`——这是否让每个多工具 agent 都变成一次人工审批？会不会太重？

### 15.2 延续 r2 的未答问题

**S6.**（原 R2-2）`UNKNOWN_OUTCOME` 的「仍不明 → BLOCKED」是否应超时后自动 escalation？

**S7.**（原 R2-6）A/B-lite/C-lite 的 B 组仍需不小工作量，有没有更轻的对照？

**S8.**（原 R2-8）如果 MVP 做完发现 C 相对 B 没有明显价值，正确处置是什么？

---

## 16. 与 devclaw v12 的衔接

**v12 首个 Workflow 集成门槛**（第二轮评审给，r3 采纳）：

| # | 门槛 |
|---|---|
| 1 | 两个可用 Profile |
| 2 | 共享必要不变量 |
| 3 | 可追溯的路径选择与风险升级 |
| 4 | 与既有 Role Gate / 验收 / 证据系统集成 |
| 5 | Shadow / Canary 验证及安全回退 |

**责任边界不变**：

> **Decision recommends. Flow orchestrates. Governance authorizes. Runtime executes. Evidence verifies.**

---

## 17. 八篇核心论文（r3）

| # | 论文 | 作用 |
|---|---|---|
| 1 | `2512.19769` PayPal Declarative DSL | spec 设计的生产级证据；A/B 能力来源 |
| 2 | `2610.17418` Birmingham Failure Taxonomy | 失败分类依据 |
| 3 | `2511.00330` Sherlock | 选择性验证、计算回退参考 |
| 4 | `2604.05485` Auditable Agents | 审计五维框架（R1 反例） |
| 5 | `2603.16586` Policies on Paths | 路径治理形式化（R1 反例） |
| 6 | `2503.18666` AgentSpec | 运行时约束 DSL（R1 反例） |
| 7 | **`2512.08769` Production-Grade Guide** | **R3-1~R3-8 的工程依据** |
| 8 | **`2410.07869` WorfBench / WorfEval** | R4-1~R4-5 的实证依据；错误四分类；最大公共子图 |
| 9 | **`2612.03811` Agent Workflows Survey** | **R5-1~R5-3 的量化依据（32 框架 × 30 标准）；L2/L3 分层；治理平面 Ω** |
| 10 | **`2611.12856` WorkflowArena** | **R5-4~R5-7 的依据；编排质量独立贡献 6.41 分；委派记录** |
| 11 | **`2610.21791` RSIFlow** | R5-8（记给 claw-rsi，不吸收） |
| — | Open Workflow Specification | 标准对照 |

---

## 18. r2 → r3 改动索引

| r2 位置 | r3 改动 | 触发 |
|---|---|---|
| §8.1 `ActivityKind` 枚举 | 删除，改 `executor` + `agentRole`/`handlerRef` | R3-1 |
| §8.1 `ActivitySpec` 无 promptRef | 新增 `agentRole.promptRef` | R3-2 |
| §8.3 `RunBinding` | 新增 `promptVersions` / `handlerVersions` | R3-2 |
| §9 校验规则 | 新增 E6（最强）+ E7–E10, E13–E18 + W1–W4 | R3-1~R3-5 |
| §11 安全底线 5 条 | 增第 6 条（纯计算不用 LLM） | R3-5 |
| §12.1 十个测量维度 | 增第 11 项（LLM 调用占比） | R3-7 |
| §2.2 `ActivityEffect.effectKind` | 二值 → 三值（加 `llm_classification`） | R3-5 |
| §13 不做清单 10 项 | 增 X11–X14 | 论文 |
| §6 无设计原则 | 新增 KISS + agent 可维护性判据 | R3-6 |
| §8.4 无 EvidenceRef | 新增，含 correlationId / comparisonGroup | R3-8 |

## 19. r3 → r4 改动索引

| r3 位置 | r4 改动 | 触发 |
|---|---|---|
| §1.5 之后 | 新增 §1.6（2410.07869 的实证与错误分类） | R4-1/R4-2 |
| §8.1 `ActivitySpec` | 新增可选 `granularity` 字段 | R4-2 |
| §10 之后 | 新增 §10.5（先链后图作者指南） | R4-3 |
| §11 M12 | 加「最大公共子图」实现参考 | R4-4 |
| §13 X2 | 补实证依据 + 重评条件 | R4-1/R4-5 |
| §13 X6 | 「学术空白」改为「语料内事实陈述」 | R4-6 |
| §13 之后 | 新增 §13.5（重评条件） | R4-5 |
| §17 论文清单 | 8 篇 → 9 篇（加 2410.07869） | — |

**r4 的 6 项改动全部非 P0/P1 级**：不改变架构、不改变校验规则数量（仍 18 ERROR + 4 WARNING）、不改变能力分层。

**唯一新增的契约元素是可选字段 `granularity`**——不填不影响校验通过。

## 20. r4 的自我评估

**这一轮改动最弱。** 前几轮（r2 修 P0 契约、r3 修 ActivityKind）都是结构性的；r4 主要是**论据补强**和一个可选字段。

**但两件事值得做**：

1. **X2 从「保守」变成「有据」**——这影响对外解释项目范围时的说服力
2. **承认校验器的边界**（只覆盖 Format + 部分 Graph）——这比假装全覆盖更可靠

**如果评审认为 r4 的增量不值得单独一轮，可以跳过，把 §1.6 与 §10.5 并入 r3 即可。**

## 21. r4 → r5 改动索引

| r4 位置 | r5 改动 | 触发 |
|---|---|---|
| §1.6 之后 | 新增 §1.7–§1.9（综述 / WorkflowArena / RSIFlow） | R5-1, R5-5, R5-6, R5-8 |
| §8 之后 | 新增 §8.5（30 项自评表） | R5-3 |
| §8.5 之后 | 新增 §8.6（L2 编排 vs L3 协调） | R5-2 |
| §12 G0 | 新增 §12.0a（固定 executor 维度） | R5-4 |
| §13 之后 | 新增 §13.2（ActivityAttempt 委派语义检查） | R5-7 |
| §17 论文清单 | 9 篇 → 11 篇 | — |
| §1 定位叙述 | 「空白」→「最低的两个维度之一」（**ChatGPT 纠正：不得称"最薄弱"，35.9% 更低**） | R5-1 |

---

## 22. r5 的核心变化：定位叙述从「判断」变成「数据」

**r1–r4 的定位叙述都是我的判断**：
- 「这一格空着」（错，被三篇反例推翻）
- 「语料内没有」（对，但弱）

**r5 的定位是一组可复核的数据**：

| 数据 | 来源 |
|---|---|
| 32 个框架、30 项标准、960 个评分 | 2612.03811 Table 3 |
| 可观测性与可审计性 **42.2%** | 同上 |
| 评估与测试 **35.9%** | 同上 |
| 只有 **7 个框架**同时支持 Trace Logging + Dataset Evaluation | 同上 |
| 编排质量独立提升 **6.41 分**（固定 executor） | 2611.12856 |
| 无单一配置全优；最强只解 **36.95%** | 2611.12856 |
| 图规划比序列低约 **15 分** | 2410.07869 |

**⇒ 每一条都可以被第三方复核。**

**这是 r5 唯一真正的改动——其余七项都是它的支撑。**

---

## 23. 附：11 篇核心论文的阅读深度

| # | 论文 | 页数 | 阅读深度 |
|---|---|---|---|
| 1 | `2512.08769` Production Guide | 44 | **全文** |
| 2 | `2410.07869` WorfBench | 25 | **全文** |
| 3 | `2612.03811` Survey | 35 | **全文** |
| 4 | `2611.12856` WorkflowArena | 22 | **全文** |
| 5 | `2610.21791` RSIFlow | 27 | **全文** |
| 6 | `2512.19769` PayPal DSL | — | 摘要 + 关键段 |
| 7 | `2610.17418` Failure Taxonomy | — | 摘要 + 关键段 |
| 8 | `2511.00330` Sherlock | — | 摘要 + 关键段 |
| 9 | `2604.05485` Auditable Agents | 25 | 摘要 + 关键段 |
| 10 | `2603.16586` Policies on Paths | 20 | 摘要 + 关键段 |
| 11 | `2503.18666` AgentSpec | 12 | 摘要 + 关键段 |

**5 篇全文，6 篇摘要+关键段。**

**诚实说明**：第 6–8 篇我没有读全文。如果它们的细节影响判断，需要补读。

## 24. r5 → r6 改动索引

| r5 位置 | r6 改动 | 触发 |
|---|---|---|
| §8.2 `WorkflowProfile.appliesTo` 三轴 | 改 `selector: ProfileSelector`（命名空间 + schema + 属性袋） | **C1** |
| §8.3 `RunBinding` | 加 `effectivePlanHash`、`approvalRefs` | **C1 / C3** |
| §8.4 `ActivityOutcome` / `ActivityStatus` | **重写为五层**（Disposition / ExecutionStatus / AttemptOutcome / RunStatus / ViolationEvent） | **C2** |
| §9 规则表 | E18 → **E25**（新增 E19–E25） | C1–C2 |
| §11.3 安全底线 6 条 | **扩到 8 条**（加有效计划版本、Shadow 隔离） | R2-7 |
| §12 G0 | 加 §12.4 Go/Pivot/No-Go | R2-8 |
| §0.4 新增 | 第三轮评审的摘要与行动清单 | — |
| §2A–§2D 新增 | C1–C4 的完整契约 | — |

**校验规则：18 → 25 条 ERROR（+7）；4 条 WARNING（不变）。**

---

## 25. r6 的核心：把「方向对」变成「语义闭合」

**第三轮评审的话很准**：

> 三个 P0 的修订方向正确，但只有 P0-3 的架构分层基本可以接受；**P0-1 和 P0-2 仍存在影响实际工程安全和跨宿主复用的语义缺口**。

**⇒ 方向对不等于语义对。**

**r6 做的四件事**：

| # | 从 | 到 |
|---|---|---|
| **C1** | `appliesTo: {taskShape, riskLevel, coverage}` 三个固定维度 | `selector: {namespace, schemaRef, attributes}` 领域自定义 |
| **C1** | 只有 Spec + Profile | **加 `EffectiveWorkflowPlan`**（编译后的可执行图 + 强制义务 + 裁剪记录） |
| **C2** | 六态混用（含 `BLOCKED` / `UNAUTHORIZED_SKIP`） | **五层分离**（处置 / 执行状态 / 尝试结果 / Run 状态 / 违规事件） |
| **C2** | `mustReconcileBefore: retry\|compensate\|abort` | **删除**，改由「核对结果 × 策略」决定 |
| **C3** | `approvedBy` 是声明 | **`approvalRefs` 必须解析到宿主记录** |
| **C3** | 授权绑定到「活动」 | **绑定到「活动 + 参数指纹」**（TOCTOU） |
| **C4** | Shadow 与生产混谈 | **`ShadowIsolationContract`** + 明确的「已验证/未验证」声明 |

---

## 26. 我认为最难的一条

**C2 的最后一支：`still_unknown` → 保持 `WAITING_RECONCILIATION`，永不转 `FAILED`。**

**评审原话**：

> **超时本身不能将「未知结果」转化为「未执行」或「失败」。**

**为什么难**：这意味着一笔交易可能**永远卡在等待核对**状态。

**但不这么做，就会出现「超时后被判失败 → 重试 → 重复副作用」。**

**⇒ 这是「宁可卡住，不可重复」的选择。** 卡住有人工升级，重复是静默的损害。

**记录在这里，因为这是 r6 里唯一一个「让系统可能不前进」的设计决定。**

## 27. 第四轮评审建议的 10 项校验/负测（G0-B 的一部分）

**评审原话**：并非全部都应实现为编译期 ERROR，部分应由运行期或宿主 PEP 实施。

| # | 规则 / 负测 | 覆盖场景 | 我们的实现位置 |
|---|---|---|---|
| 1 | **Selector Ambiguity** | 多个 Profile 匹配、无匹配时不得选不安全默认路径 | G0-A（编译期） |
| 2 | **Obligation Preservation** | 有效计划没有删除、弱化或绕过适用强制义务 | E19a–E19d（编译期） |
| 3 | **Approval Scope Binding** | 审批记录匹配主体、域、Spec、Profile、Effective Plan | G0-B（运行期） |
| 4 | **Cross-domain Isolation** | A 安全域上下文无法调用 B 安全域资源 | G0-B（宿主 PEP） |
| 5 | **Tool Boundary Coverage** | 绕过 Flow 的受保护工具调用仍需经过 PEP | G0-B（宿主 PEP） |
| 6 | **Predicate/Handler Integrity** | Run 内的实现引用不得无授权漂移 | E26–E28（版本闭包） |
| 7 | **Event Ordering / Replay** | 重复、乱序、重放事件不造成重复副作用或非法转移 | G0-B（运行期） |
| 8 | **Plan Migration Safety** | Profile 升级后不能直接沿用旧计划授权 | G0-B（运行期） |
| 9 | **Shadow Capability Isolation** | Shadow 无生产写权限且不污染权威 Ledger | S1–S6（隔离测试） |
| 10 | **Reconciliation Liveness** | 结果长期未知时可升级、追踪、行政终结，但不可自动重试 | E30–E32（状态机） |

**⇒ 这 10 项覆盖了评审列出的全部攻击面。**

**注意第 4、5 项**：这两项**不是我们实现的**，是宿主 PEP 的职责。我们只能：
- 在 G0-B 中**要求宿主完成**
- 在文档中**明确归属**

---

## 28. E23 的额外问题（评审指出）

**评审**：

> **E23 的额外问题**：外部副作用核对所需字段目前**分布于 Activity 定义与 Attempt 结果之中**，应明确哪些是**执行前可静态校验的核对配置**，哪些是**运行时生成的核对实例及证据**。否则静态校验器无法保证「配置阶段必有核对协议」。

**⇒ r7 的修正：**

```ts
// ── 执行前（静态可校验）
export interface ActivitySpec {
  // ...
  reconciliationConfig?: {
    requiresReconciliation: boolean;   // external_side_effect 时必须 true
    reconciliationStrategyRef: string; // 核对策略（如「查 PR 是否存在」）
    maxObservationWindow: string;      // 最长观察窗口
    escalationPolicyRef: string;       // 升级策略
  };
}

// ── 运行时（Attempt 生成）
export interface ActivityAttempt {
  // ...
  reconciliationInstance?: {
    reconciliationRef: string;         // 本次核对的标识
    deadline: string;                  // 由 config.maxObservationWindow 推导
    responsiblePartyRef: string;       // 由 escalationPolicy 解析
    observations: Array<{ at: string; result: ReconciliationResult }>;
  };
}
```

**规则**：

| # | 规则 |
|---|---|
| **E35** | `effectKind === 'external_side_effect'` ⇒ **静态**必须有 `reconciliationConfig`（含 strategyRef + escalationPolicyRef） |
| **E36** | 运行时若 `reconciliationInstance` 缺失但活动已执行 ⇒ **ERROR**（违反 E35 的运行时表现） |

**⇒ 这样静态校验器能保证「配置阶段必有核对协议」，运行时有实例可查。**

---

## 29. r6 → r7 改动索引

| r6 位置 | r7 改动 | 触发 |
|---|---|---|
| §9 E19 | 拆成 **E19a–E19d**（四源并集 + 路径级检查） | R4 |
| §9 E6 | **拆成 E6a/E6b/E6c**（E6 被否决） | R4 |
| §9 规则表 | 加 **E26–E36** | R4 |
| §8.3 `EffectiveWorkflowPlan` | 分 `content`（进 Hash）/ 审计字段 | R4 |
| §8.4 `ActivityAttemptOutcome` | **双轴模型** + `CLOSED_UNRESOLVED` | R4/U3 |
| §8.3 `RunBinding` | 加 `AuthorizedExecutionContext` 引用 | R4/U6 |
| §12 | 加 **G0-A / G0-B / G0-C / G1** 四段门槛 | R4 |
| §2B.6 新增 | U3 双轴模型 | R4 |
| §2C.6 新增 | U6 可信上下文与职责边界 | R4 |
| §2E 新增 | 四项契约修正（E19 / 确定性编译 / E6 重设 / Shadow 措辞） | R4 |

**校验规则：25 → 36 条 ERROR（+11）；WARNING 增 E6b 一条。**

---

## 30. r7 的定位：从「写文档」转为「准备实施」

**第四轮评审的核心指示**：

> **下一步不宜继续扩张抽象层**，而应以**可重复的执行证据**证明 Profile 编译、不变量保持、未知结果处理及宿主安全边界成立。

**⇒ r7 之后应该停止扩张契约。**

**r7 本身是最后一次契约修改**——它只修第四轮指出的 5 处 + 采纳 U3/U6 的答复 + 把 G0 拆成三段。

**如果第五轮评审仍有结构性意见，那说明设计方法本身有问题**（六轮还没收敛）。

**如果是细节修补，那应该直接进入 G0-A 实现。**

---

## 31. 我的判断：什么时候该停止写字

**六轮评审的轨迹**：

| 轮次 | 结论 | 核心问题 |
|---|---|---|
| 1 | Conditional Go | 6 项 P0/P1 |
| 2 | Conditional Go | 3 项 P0 |
| 3 | Conditional Go | **C1–C4 四项 P0** |
| **4** | **G0 GO** | **5 处修正（无新 P0）** |

**⇒ 问题数量在下降：6 → 3 → 4 → 5 处修正（但已无 P0 级）。**

**关键变化是第四轮第一次说「获准实施」。**

**⇒ 该动手了。**

**但动手前必须先做 G0-A（契约一致性），因为评审明确说「完成 G0-A 后审议 MVP 内部契约冻结」。**
