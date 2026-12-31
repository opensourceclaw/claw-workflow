# claw-workflow v1.0.0-GA 计划 r2

**Date**: 2026-12-31
**Status**: **r2 — 待第三轮评审 / 或直接进入 G0**
**基线**: `claw-workflow-v1.0.0-ga-r1-20261230.md`
**第一轮评审**: `docs/analysis/claw-workflow-v1.0.0-GA-独立架构评审意见-2026-12-30.md`
**第二轮评审**: `docs/analysis/claw-workflow-v1.0.0-GA-第二轮独立评审结论-2026-12-30.md`
**第二轮结论**: **Conditional Go** — 批准 G0 + 最小原型；要求修订核心契约后再冻结实施规格；不批准直接发布 GA

---

## 0. r2 的定位变化

**r1 是「收窄范围」，r2 是「把契约改对」。**

第二轮评审的判断很准：

> 新的主要风险已经从**定位与职责混乱**转移到**通用模型是否成立、语义是否精确、运行时边界是否可靠、GA 范围是否可控**。

**所以 r2 的重点不是加功能，而是三个数据模型必须重写：**

| # | r1 的错误 | r2 的修正 |
|---|---|---|
| **P0-1** | `WorkflowSpec` 里有 `profile: 'full'\|'core'\|'lite'` | **Spec / Profile / RunBinding 三分**，Profile 由三轴构造 |
| **P0-2** | `recoveryClass` 四类互斥 | **正交五字段** + `UNKNOWN_OUTCOME` |
| **P0-3** | 「五层验证」混淆静态与运行时 | **三重边界**（编译期 / 运行期 / 宿主 PEP） |

---

## 1. P0-1：Profile 必须领域无关

### 1.1 r1 的错误

r1 的 `WorkflowSpec`：

```ts
export interface WorkflowSpec {
  // ...
  profile: 'full' | 'core' | 'lite';   // ❌ 错
}
```

**为什么错**：`full/core/lite` 是 **DevClaw 的用词**。claw-workflow 声称是通用框架，要服务 WorkClaw / SciClaw，那这个枚举就把一个宿主的词汇固化进了公共契约。

### 1.2 r2 的三分

```ts
// ── 1. 公共流程定义（领域无关）
export interface WorkflowSpec {
  schemaVersion: '0.2';
  id: string;
  version: string;
  activities: ActivitySpec[];
  transitions: TransitionSpec[];
  entry: string;
  exit: string[];
  limits?: { maxTransitions?: number; maxRunDuration?: string };
  // 注意：没有 profile 字段
}

// ── 2. 领域可扩展的流程剖面
export interface WorkflowProfile {
  schemaVersion: '0.2';
  id: string;
  version: string;
  specRef: { id: string; version: string };

  // 三条正交轴，全部由宿主定义取值
  appliesTo: {
    taskShape: string;    // DevClaw: 'milestone' | 'feature' | 'bugfix' | 'hotfix'
                          // 其他宿主: 自己的分类
    riskLevel: string;    // DevClaw: 'T1' | 'T2' | 'T3' | 'T4'
                          // 其他宿主: 自己的风险模型
    coverage: string;     // DevClaw: 'full' | 'core' | 'lite'
                          // 其他宿主: 自己的覆盖度定义
  };

  // 这个剖面如何处置 spec 里的每个活动
  disposition: ActivityDisposition[];

  // 必须成立的不变量（引用，不内联规则）
  requiredInvariants: string[];

  // 谁批准了这个剖面
  approvedBy: string;
  approvedAt: string;
  rationaleRef: string;
}

// ── 3. 运行时绑定（开始 Run 时冻结）
export interface WorkflowRunBinding {
  schemaVersion: '0.2';
  runId: string;
  specHash: string;
  profileHash: string;
  invariantSetVersion: string;
  activityVersions: Record<string, string>;
  predicateVersions: Record<string, string>;
  // 明确声明：这不是授权
  authorizationScope: 'NOT_INCLUDED — evaluated per action at the host PEP';
}
```

### 1.3 三轴的原则（评审原话，r2 采纳）

> **任务类型决定工作内容；风险等级决定必须满足哪些约束；Profile 决定如何组织活动。**
> **不得通过 Profile Override 任意删除必需活动与审批。**

**具体到实现**：

| 轴 | 谁定 | 决定什么 | 能否被 Profile 覆盖 |
|---|---|---|---|
| `taskShape` | 宿主 | 工作内容（做哪些活动） | **不能**删除必需活动 |
| `riskLevel` | 宿主 | 必须满足的约束（哪些不变量强制） | **不能**降低必须约束 |
| `coverage` | 宿主 | 如何组织（顺序、并行、重试策略） | **不能**改变活动集合 |

**⇒ Profile 只能「组织」，不能「删除」。**

如果某个活动真的不适用，必须走 `ActivityDisposition.kind = 'NOT_APPLICABLE'` 并附带 **rationaleRef + approvedBy**（见 §2）。

### 1.4 `ActivityDisposition` 的形状

```ts
export type ActivityDisposition =
  | { activityId: string; kind: 'REQUIRED' }
  | { activityId: string; kind: 'OPTIONAL' }
  | {
      activityId: string;
      kind: 'NOT_APPLICABLE';
      rationaleRef: string;     // 指向一条可审查的适用性判断
      approvedBy: string;
    }
  | {
      activityId: string;
      kind: 'OMITTED_BY_PROFILE';
      rationaleRef: string;
      approvedBy: string;
    };
```

**`NOT_APPLICABLE` vs `OMITTED_BY_PROFILE` 的区别**：

| | 语义 | 例子 |
|---|---|---|
| `NOT_APPLICABLE` | 这个活动**对此类任务**根本无意义 | 文档修复不需要 DEPLOY stage |
| `OMITTED_BY_PROFILE` | 活动**有意义**，但这个剖面**决定不做** | 小的 feature 跳过 OPERATE 观测期 |

**两者的共同要求**：必须有 `rationaleRef`（可审查的依据）与 `approvedBy`（谁批的）。

---

## 2. P0-2：Recovery 拆成正交维度

### 2.1 r1 的错误

r1：

```ts
recoveryClass: 'computation' | 'idempotent' | 'compensable' | 'irreversible';  // ❌
```

**为什么错**：这四类**不互斥**。同一个 Activity 可以：

- 有外部副作用（不是纯计算）
- 同时是幂等的（可以安全重试）
- 同时有补偿动作（可以撤销）

**把它们塞进一个枚举，等于强制每次只能描述一个维度。**

### 2.2 r2 的正交模型

```ts
export interface ActivityEffect {
  // ① 效果类型
  effectKind: 'pure_computation' | 'external_side_effect';

  // ② 重试策略
  retryMode: 'idempotent_auto' | 'manual_only' | 'forbidden_auto';

  // ③ 幂等键（仅 retryMode = idempotent_auto 时必填）
  idempotencyKeyRef?: string;

  // ④ 补偿动作（可选，独立于重试）
  compensationRef?: string;

  // ⑤ 结果核对方式（effectKind = external_side_effect 时必填）
  reconciliationRef?: string;
}
```

### 2.3 各维度的独立性

| 维度 | 独立于 | 说明 |
|---|---|---|
| `effectKind` | 其他四个 | 纯计算 vs 外部副作用 |
| `retryMode` | `effectKind` | 外部副作用也可以是幂等的 |
| `idempotencyKeyRef` | `retryMode` 之外 | 只有 auto 重试才需要 |
| `compensationRef` | `retryMode` | 不能重试也可以有补偿 |
| `reconciliationRef` | `compensationRef` | 核对 ≠ 撤销 |

**举例**：

| 活动 | effectKind | retryMode | idempotencyKeyRef | compensationRef | reconciliationRef |
|---|---|---|---|---|---|
| 计算分数 | pure_computation | idempotent_auto | — | — | — |
| 创建 PR | external_side_effect | idempotent_auto | `pr:repo#branch` | 关闭 PR | 查 PR 是否存在 |
| 发送通知 | external_side_effect | forbidden_auto | — | 发撤回收 | 查发送日志 |
| 部署到生产 | external_side_effect | manual_only | — | 回滚到上一版本 | 查部署状态 |

### 2.4 `UNKNOWN_OUTCOME`（r2 新增）

**评审原话**：

> 外部动作可能已执行但结果不明时，**必须先核对外部状态，不能直接重试**。补偿操作不等于「撤销历史发生事实」。

```ts
export type ActivityOutcome =
  | { kind: 'succeeded'; outputRef: string }
  | { kind: 'failed'; reason: string }
  | {
      kind: 'unknown_outcome';         // 新增
      // 必须调用 reconciliationRef 才能继续
      mustReconcileBefore: 'retry' | 'compensate' | 'abort';
      reconcileRef: string;
    };
```

**状态机**：

```
RUNNING ──→ SUCCEEDED
       ├──→ FAILED ──→ (retry if allowed)
       └──→ UNKNOWN_OUTCOME ──→ [调用 reconciliationRef]
                                  ├──→ 确认已执行 → SUCCEEDED
                                  ├──→ 确认未执行 → FAILED → retry
                                  └──→ 仍不明 → BLOCKED（人工介入）
```

**关键约束**：`UNKNOWN_OUTCOME` 状态下**禁止任何自动重试**，无论 `retryMode` 是什么。因为「可能已经执行了」意味着重试可能造成重复副作用。

### 2.5 LangGraph Interrupt/Resume（r2 修正 r1）

**r1 说**：「对 M8d 类活动，禁止用 Interrupt/Resume 恢复」。

**评审说**：这过严了。

> **不能无保护重放不可逆副作用**，但可在副作用前中断审批或在副作用后从安全节点恢复；**不应一律禁止不可逆活动使用中断机制**。

**r2 修正**：

| 场景 | 允许？ | 条件 |
|---|---|---|
| 副作用**之前**中断（等审批） | ✅ 允许 | 恢复后重新检查授权（见 P1-5） |
| 副作用**之后**从安全节点恢复 | ✅ 允许 | 必须记录副作用已完成，不重放 |
| 副作用**期间**中断（结果不明） | ⚠️ 转为 `UNKNOWN_OUTCOME` | 必须先 reconciliation |
| 无记录地重放副作用 | ❌ 禁止 | — |

**适配器契约要求**：`WorkflowEngineAdapter` 必须能回答「恢复时可能重跑哪些前置代码」。

---

## 3. P0-3：静态检查与运行时强制分层

### 3.1 r1 的问题

r1 的「五层验证」把**能证明的**与**必须运行时检查的**混在一张表里，容易让人以为「静态检查通过 = 流程安全」。

### 3.2 r2 的三重边界

```
┌─────────────────────────────────────────────────────────────┐
│ 边界 1：编译期（离线）                                        │
│   StaticValidator.validate(spec, profile)                   │
│   能证明：结构合法、可达性、必需活动存在、Profile 裁剪合法      │
│   不能证明：运行时行为、真实工具调用、产物正确                  │
└─────────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────────┐
│ 边界 2：运行期（每次 Transition）                              │
│   TransitionChecker.check(ctx, from, to)                    │
│   检查：当前状态、预算、证据引用、不变量是否仍成立              │
│   不能：替代宿主的工具调用强制                                │
└─────────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────────┐
│ 边界 3：宿主受保护执行点（PEP）                                │
│   claw-gov / DevClaw Role Gate                              │
│   对**实际工具调用**做最终强制校验                             │
│   ← 这一层 claw-workflow 不实现，只能请求                      │
└─────────────────────────────────────────────────────────────┘
```

### 3.3 明确的「不能证明」清单（r2 新增）

**评审原话**：

> WorkflowSpec 静态检查通过，**只能证明约定模型与假设下的路径结构性质**，**无法阻止 Agent 绕过 Flow 直接调用受保护工具**，**也不能证明真实产物和证据有效**。

**r2 把它写成硬声明，放在文档显眼处**：

| 问题 | 静态检查能回答吗 |
|---|---|
| 流程结构合法吗？ | ✅ 能 |
| 所有活动可达吗？ | ✅ 能 |
| Profile 裁剪合法吗？ | ✅ 能 |
| 运行时会不会违反不变量？ | ❌ 不能，要运行期检查 |
| Agent 会不会绕过 Flow 直接调工具？ | ❌ **完全不能** |
| 产物正确吗？ | ❌ 不能 |
| 证据真实吗？ | ❌ 不能 |
| 流程一定终止吗？ | ❌ **不能**（循环/动态条件/外部等待/非确定性） |

### 3.4 循环与终止的诚实声明（评审指出）

> 对循环、动态条件、外部等待和 Agent 非确定性，应明确有限状态模型的可证明边界，**不能声称简单图遍历就能证明所有流程终止**。

**r2 的处理**：

- 对**无界循环**：静态检查只能要求「显式声明上界」（`limits.maxTransitions`）
- 对**动态条件**：静态检查只能验证「所有分支终点可达 exit」
- 对**外部等待**：静态检查**不适用**，只能靠超时
- 对 **Agent 非确定性**：静态检查**不适用**

**⇒ 静态检查的定位从「证明流程正确」降为「排除结构性错误」。**

---

## 4. P1-4：Activity 状态与指标口径

### 4.1 r1 的问题

r1 说「`NOT_APPLICABLE` / `SKIPPED`（后者违规）」——**太粗糙**。

**评审指出**：把所有 `SKIPPED` 视为违规过于粗糙；而 `NOT_APPLICABLE` 不计入分母可能造成**「裁剪越多完成率越高」的指标失真**。

### 4.2 r2 的六态（**独立于 Run 的 11 状态**）

```ts
export type ActivityStatus =
  | 'COMPLETED'              // 执行并满足验收
  | 'NOT_APPLICABLE'         // 对此任务类型无意义（须有 rationale + approver）
  | 'NOT_SELECTED'           // 活动有效，但本次路径未经过
  | 'OMITTED_BY_PROFILE'     // 剖面有意不做（须有 rationale + approver）
  | 'BLOCKED'                // 想执行但被阻（缺授权/缺前置）
  | 'UNAUTHORIZED_SKIP';     // 试图跳过但没有权限 —— 违规
```

**关键**：这些是 **Activity 层**的状态，**不混进 WorkflowRun 的 11 个状态**。

### 4.3 指标口径（r2 重做）

**评审要求**：

> N/A 可从「适用活动完成率」分母排除，**但任务本身仍须纳入任务级成功率统计**。

| 指标 | 分子 | 分母 | 说明 |
|---|---|---|---|
| **适用活动完成率** | `COMPLETED` | `COMPLETED + BLOCKED + UNAUTHORIZED_SKIP` | 排除 N/A / NOT_SELECTED / OMITTED |
| **任务级成功率** | 成功任务 | **全部任务**（含裁剪任务） | **不允许排除** |
| **裁剪率** | `NOT_APPLICABLE + OMITTED_BY_PROFILE` | 全部活动 | 用于监控「是否过度裁剪」 |
| **违规跳过数** | `UNAUTHORIZED_SKIP` | — | 必须为 0 |

**为什么要有「裁剪率」**：防止「裁剪越多完成率越高」的失真。如果裁剪率上升而任务成功率没上升，说明裁剪没有价值。

---

## 5. P1-5：Spec 冻结 ≠ 授权冻结

### 5.1 评审的要点

> `specHash`、ProfileHash、Activity/Predicate/依赖版本应固定单次运行的执行配置，以支持追溯和重放；**但实际执行受保护工具时必须检查当前有效政策及授权**，不能因为旧 Run 已冻结就沿用已经撤销的许可。

### 5.2 r2 的处理

**`WorkflowRunBinding` 明确不含授权**（见 §1.2 的 `authorizationScope` 字段）。

**运行时规则**：

| 项 | 冻结时机 | 检查时机 |
|---|---|---|
| `specHash` | Run 开始 | 重放时比对 |
| `profileHash` | Run 开始 | 重放时比对 |
| Activity 版本 | Run 开始 | 重放时比对 |
| **授权** | ❌ **从不冻结** | **每次调用 PEP 时实时检查** |
| **政策版本** | ❌ **从不冻结** | 每次调用时用当前版本 |

**测试要求**：一条测试证明「撤销授权后，已冻结的 Run 再调用受保护工具会被拒」。

---

## 6. P1-6：Observed Baseline ≠ Normative Contract

### 6.1 评审的要点

> DevClaw 旧 Harness 的**实际行为基线**（Observed Behavior Baseline）与未来经批准的**规范性过程契约**（Normative Process Contract）应分开。
>
> 对「本来不该变化」的行为建立 Golden Trace 等价测试；对现有流程债务或错误路径，**提供经评审的修正规格，而不能为了实现等价把缺陷固化**。
>
> 回退只承诺**已定义的安全切换点**，不承诺任意时刻撤销已完成的外部不可逆操作。

### 6.2 r2 的两个数据结构

```ts
// 旧系统实际做了什么（测量出来的）
export interface ObservedBehaviorBaseline {
  id: string;
  version: string;
  sourceRunIds: string[];        // 从哪些真实 Run 采样
  measuredAt: string;
  trajectories: TrajectoryRef[];
  knownDebts: Array<{
    id: string;
    description: string;
    disposition: 'fix' | 'accept';   // 明确处置，不默认继承
  }>;
}

// 批准的过程应该怎么做（规范性）
export interface NormativeProcessContract {
  id: string;
  version: string;
  specRef: { id: string; version: string };
  approvedBy: string;
  approvedAt: string;
  deviationsFromBaseline: Array<{
    activityId: string;
    baselineBehavior: string;
    normativeBehavior: string;
    rationaleRef: string;            // 为什么偏离
  }>;
}
```

### 6.3 Golden Trace 的两类测试

| 类型 | 对照对象 | 何时用 |
|---|---|---|
| **等价测试** | `ObservedBehaviorBaseline` | 对「本来不该变化」的行为 |
| **规范测试** | `NormativeProcessContract` | 对「已知债务要修」的行为 |

**禁止**：用「与旧行为等价」来证明一个已知缺陷是正确行为。

**每个 `knownDebts` 条目必须有 `disposition`**——`fix` 或 `accept`，**不允许空着**。

### 6.4 回退的诚实声明

**r2 写入**：

> 回退只承诺**已定义的安全切换点**（specified safe switch points）。**不承诺**任意时刻撤销已完成的外部不可逆操作。

**⇒ 与 §2.4 的 `UNKNOWN_OUTCOME` 呼应**：外部副作用一旦发生，就不存在「回退到没发生」。

---

## 7. P1-7：能力分层（17 项 → 分层）

### 7.1 评审的要点

> N7：**17 项能力是否过宽 → 是。** 长期清单可保留，但要按原型、v0.1、v0.2、v0.3、GA 分层；**安全底线不能随功能范围缩减**。

### 7.2 r2 的分层

#### 层 0：MVP（立即做，3 项）

评审给的 N8 三件套：

| # | 能力 | 证明什么 |
|---|---|---|
| **MVP-1** | **Profile-aware Workflow Definition** | 动态流程不再依赖硬编码 `nextSubStage` |
| **MVP-2** | **Invariant-preserving Workflow Control** | 裁剪不影响必需步骤 / 授权 / 验收 / 升级 |
| **MVP-3** | **DevClaw Shadow Execution & Conformance** | 单引擎、无真实副作用、与旧 Harness 对照 |

#### 层 1：v0.1 Core Stable

| # | 能力 | 来自 |
|---|---|---|
| M1 | WorkflowSpec（引擎无关） | r1 |
| M2a | 结构校验 | r1 |
| M2b | 必需不变量检查 | r1 |
| M3 | Spec/Profile/RunBinding 冻结 | r1 修正 |
| M4 | 11 状态 + 转换 | r1 |
| M12 | 迁移基线与 Golden Trace | r1 |

**出口**：受保护路径无越权；流程可比对；状态与版本绑定明确。

#### 层 2：v0.2 DevClaw Integration Ready

| # | 能力 |
|---|---|
| M6 | 失败分类（含 `UNKNOWN` / `INSUFFICIENT_EVIDENCE`） |
| M7a | 强制授权集成（PEP 对接） |
| M8 | 恢复五维 + `UNKNOWN_OUTCOME` |
| M10 | 多 Profile 选择 |
| M11 | 风险升级（含降级规则） |

**出口**：动态执行不绕过治理；恢复可解释、可核对、可控。

#### 层 3：v0.3 Evaluated

| # | 能力 |
|---|---|
| M9 | A/B（含 A/B-lite/C-lite） |
| M7b | 可选质量验证 |
| — | 候选晋升、优化 |

**出口**：有基线对照、真实成本、失败样本及批准/回滚记录。

#### 层 4：GA

| # | 能力 |
|---|---|
| M5 | ActivityAttempt 字段（最终冻结） |
| — | 稳定公开 API、支持范围、兼容策略、真实案例 |

### 7.3 安全底线不随范围缩减（评审要求）

**以下在任何层都不能少**：

1. 结构校验（M2a）
2. 必需不变量（M2b）
3. 强制授权的**请求**（即使实现 defer 到 v0.2）
4. `UNAUTHORIZED_SKIP` 检测
5. `UNKNOWN_OUTCOME` 不自动重试

**⇒ 即使只做 MVP，这五条也不能砍。**

---

## 8. MVP 的具体设计（层 0）

### 8.1 MVP-1：Profile-aware Workflow Definition

**做什么**：

- 定义一个 `WorkflowSpec`（DevClaw 9-stage 的简化版）
- 从它派生**至少两个** `WorkflowProfile`（例如 full / lite）
- 证明：同一 spec，不同 profile 产生不同的活动序列
- 证明：**不再依赖硬编码 `nextSubStage`**

**验收**：

```bash
# 两个 profile 从同一 spec 派生
workflow-validate --spec devclaw-9stage@0.1 --profile devclaw-full@0.1
workflow-validate --spec devclaw-9stage@0.1 --profile devclaw-lite@0.1

# 输出不同但都合法的活动序列
```

### 8.2 MVP-2：Invariant-preserving Workflow Control

**做什么**：

- 实现 §3.2 的边界 1（编译期）与边界 2（运行期）
- 校验裁剪后的 profile 仍满足必需不变量
- 实现 `NOT_APPLICABLE` 的 rationale + approver 记录
- 实现风险升级（lite → full）

**验收**：

```bash
# 裁剪掉一个必需活动的 profile 必须被拒
workflow-validate --spec ... --profile bad-trimmed
# 期望：REJECTED，reason=invariant-violation:required-activity-missing

# 合法的裁剪必须通过且可追溯
workflow-validate --spec ... --profile devclaw-lite
# 期望：PASS，且输出 NOT_APPLICABLE 清单与 rationale
```

### 8.3 MVP-3：DevClaw Shadow Execution & Conformance

**做什么**：

- 单引擎（LangGraph）
- **无真实副作用**（所有外部活动 mock）
- 与旧 Harness 对照同一任务输入
- 演示风险升级：lite → full
- 保留回退路径

**验收**：

```bash
# Shadow 运行同一个任务，两套流程并行
workflow-shadow --task T-001 --old-harness --new-flow --profile lite
# 输出：两个轨迹的差异报告
```

**关键**：**不接真实工具**。所有 side effect 走 mock，且 mock 记录「如果真跑会做什么」。

### 8.4 MVP 不做什么（评审明确）

> 此阶段不需要自动 Workflow 生成、完整 Saga、双生产引擎或 Sherlock 式复杂选择性验证。

**⇒ MVP 刻意很小。**

---

## 9. G0 实验设计（A / B-lite / C-lite）

### 9.1 三组（采纳评审）

| 组 | 实现 | 工作量 |
|---|---|---|
| **A** | DevClaw 原 Harness | 现状（0） |
| **B-lite** | **直接**用 LangGraph 实现**一个**有分支+审批的子流程 | 中 |
| **C-lite** | 用 claw-workflow 实现**同一个**子流程 | 中 |

**评审的关键修正**：

> 保留小范围 **B-lite**：直接 LangGraph 实现有分支/审批的子流程，与 A、C-lite 对照，**不必复制全部 9 stages**。

### 9.2 三组必须相同

| 项 | 要求 |
|---|---|
| 活动 Mock | 相同 |
| 任务输入 | 相同 |
| 治理 Fixture | 相同 |

### 9.3 比较维度（N6 扩充后）

评审指出我原来的 5 个维度不够。r2 的完整清单：

| # | 维度 | 怎么测 |
|---|---|---|
| 1 | 新增 Profile 的成本 | 加一个 profile 需要改多少文件/行 |
| 2 | 修改条件分支的成本 | 改一个 transition 的操作步骤数 |
| 3 | **Profile 选择错误率** | 选错 profile 的次数 / 总次数 |
| 4 | **不变量违规数** | 运行时检测到的不变量违反次数 |
| 5 | **越权数** | `UNAUTHORIZED_SKIP` 计数 |
| 6 | **端到端成本** | token + 时间 |
| 7 | **恢复一致性** | 恢复后结果是否与未中断一致 |
| 8 | **证据覆盖** | 有证据引用的活动比例 |
| 9 | 引擎兼容成本 | 换 adapter 需要改多少 |
| 10 | 跨宿主适配成本 | 接第二个宿主需要改多少 |

### 9.4 否证条件（评审原话，r2 采纳）

> 如果 C 相对 B **没有可观察的安全一致性、契约复用或维护价值**，**而只是在 DSL 行数上更短**，应收缩独立 Core 的抽象范围，避免重新包装已有引擎。

**⇒ 这是项目可能不该继续的判据。**

---

## 10. 发布 Gate 与成熟度

### 10.1 版本 Gate（采纳评审）

| 阶段 | 核心能力 | 出口证据 |
|---|---|---|
| **G0** | 流程核验；Profile DSL 试写；A/B-lite/C-lite；架构 ADR | Spec 能表达真实合法路径；职责不重复；最小对照可运行 |
| **v0.1** | Spec/Profile、静态+必需不变量、单引擎、基本状态、Golden Trace/Shadow | 受保护路径无越权；流程可比对；状态与版本绑定明确 |
| **v0.2** | DecisionPort、风险升级、受限动态路由、幂等/补偿/未知结果、故障注入 | 动态执行不绕过治理；恢复可解释可核对 |
| **v0.3** | A/B、双轨评估、候选晋升 | 有基线对照、真实成本、失败样本 |
| **GA** | 稳定 API、支持后端、安全回归、真实案例、维护流程 | 通过各 Gate；**不按日期自动批准** |

### 10.2 成熟度（独立于版本）

| 成熟度 | 条件 |
|---|---|
| **Core Stable** | Spec、静态验证、单后端、状态控制、独立运行稳定 |
| **DevClaw Integration Ready** | 9-stage Reference Workflow、动态剖面、治理负测、Shadow/Canary 与回滚通过 |
| **Family Validated** | 第二个真实宿主接入 |

**规则**：第二宿主未接入时，可对 Core + DevClaw 集成范围发布版本，**但不得宣称「跨宿主已验证」**。

---

## 11. r2 的能力清单（分层后）

### 层 0 — MVP（3 项）

| # | 能力 |
|---|---|
| MVP-1 | Profile-aware Workflow Definition |
| MVP-2 | Invariant-preserving Workflow Control |
| MVP-3 | DevClaw Shadow Execution & Conformance |

### 层 1 — v0.1（6 项）

| # | 能力 | 备注 |
|---|---|---|
| M1 | WorkflowSpec（引擎无关） | — |
| M2a | 结构校验 | 安全底线 |
| M2b | 必需不变量检查 | 安全底线 |
| M3 | Spec/Profile/RunBinding 冻结 | **不含授权** |
| M4 | 11 状态 + 转换 | — |
| M12 | 迁移基线 + Golden Trace | 含 baseline/normative 分离 |

### 层 2 — v0.2（5 项）

| # | 能力 | 备注 |
|---|---|---|
| M6 | 失败分类 | 含 `UNKNOWN` / `INSUFFICIENT_EVIDENCE` |
| M7a | 强制授权集成 | 安全底线 |
| M8 | 恢复五维 + `UNKNOWN_OUTCOME` | 安全底线 |
| M10 | 多 Profile 选择 | — |
| M11 | 风险升级（含降级规则） | — |

### 层 3 — v0.3（2 项）

| # | 能力 |
|---|---|
| M9 | A/B（含 A/B-lite/C-lite） |
| M7b | 可选质量验证 |

### 层 4 — GA（2 项）

| # | 能力 |
|---|---|
| M5 | ActivityAttempt 字段（最终） |
| — | 稳定 API + 支持 + 兼容 |

### 跨层安全底线（不可砍）

1. 结构校验
2. 必需不变量
3. 授权请求（实现可 defer，请求不可缺）
4. `UNAUTHORIZED_SKIP` 检测
5. `UNKNOWN_OUTCOME` 不自动重试

---

## 12. 明确不做（r2）

| # | 不做 | 理由 |
|---|---|---|
| X1 | Lean4 形式化（GA 前） | 成本 > 收益；列 L5 可选 |
| X2 | 自动生成 workflow | 先做「人写 spec」 |
| X3 | 跨宿主 GA 宣称 | 需第二宿主实证 |
| X4 | 替代 claw-gov / claw-eva | 权威不在我们 |
| X5 | 首发第二个引擎 | spec 引擎无关即可 |
| X6 | 声称「唯一」/「空白」 | 三篇反例已占据相邻位置 |
| **X7** | **Profile 字段进公共 Spec** | **P0-1：领域词汇不入框架** |
| **X8** | **四类互斥的 recoveryClass** | **P0-2：正交维度不可合并** |
| **X9** | **静态检查宣称能保证运行时安全** | **P0-3：只能排除结构错误** |
| **X10** | **Spec 冻结连带冻结授权** | **P1-5：授权必须实时检查** |

---

## 13. 我不知道的（r2 更新）

1. **`claw-verify` 仍无任何信息** — 评审建议预留接口
2. **devclaw v11.9–v11.11 细节** — 只知道三个非目标去向
3. **新读三篇论文只读了前 5–8 页 + 摘要**，非逐字全文
4. **语料 200 篇中 191 篇依赖 2026-10-26 的既有导读**，未读原文
5. **`UNKNOWN_OUTCOME` 的 reconciliation 在实践中能否覆盖所有外部系统** — 需要 G0 实测

---

## 14. 给第三轮评审的问题（如果要）

**R2-1.** 三分（Spec / Profile / RunBinding）是否解决了 P0-1？还是 RunBinding 本身就是多余的抽象？

**R2-2.** `UNKNOWN_OUTCOME` 的状态机是否正确？特别是「仍不明 → BLOCKED」这一支，是否应该有超时后的自动 escalation？

**R2-3.** 三重边界（编译期 / 运行期 / PEP）是否覆盖了所有攻击面？有没有「绕过 Flow 直接调用」之外的路径？

**R2-4.** 六个 Activity 状态是否够？`NOT_APPLICABLE` 与 `OMITTED_BY_PROFILE` 是否应该合并？

**R2-5.** MVP 三件套是否真的能在 4 周内做出可演示的闭环？（我的估算是 4–6 周）

**R2-6.** A/B-lite/C-lite 的 B 组仍然需要不小的工作量。有没有更轻的对照方式？

**R2-7.** 「安全底线不可砍」的五条是否完整？有没有遗漏的底线？

**R2-8.** 如果 MVP 做完发现 C 相对 B 没有明显价值，项目的正确处置是什么？收缩？转型？还是终止？

---

## 15. 与 DevClaw v12 的衔接

**评审的建设性意见**：

> claw-workflow 可以与 v12 **并行研发、按成熟度渐进接入**，不需要等 v1.0.0-GA 才启动 v12。

**v12 首个 Workflow 集成门槛**（评审给的清单，r2 采纳）：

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

## 16. r2 相对 r1 的改动索引

| r1 位置 | r2 改动 | 触发 |
|---|---|---|
| §14 契约草案 `profile: 'full'\|'core'\|'lite'` | 删除，拆为 Spec/Profile/RunBinding | P0-1 |
| §14 `recoveryClass` 四类 | 改五维正交 + `UNKNOWN_OUTCOME` | P0-2 |
| §8 五层验证 | 改三重边界 + 「不能证明」清单 | P0-3 |
| §3.5 六态（`NOT_APPLICABLE`/`SKIPPED`） | 改六态 + 指标重做 | P1-4 |
| §1.2 RunBinding 隐含授权冻结 | 明确 `authorizationScope: NOT_INCLUDED` | P1-5 |
| §6 R10 三层成熟度 | 保留，新增 baseline/normative 分离 | P1-6 |
| §11 M1–M12（17 项平铺） | 分五层 + 安全底线清单 | P1-7 |
| §4.3 Interrupt 一律禁止 | 改四场景表 | P0-2 |
| §6.2 A/B/C | 改 A/B-lite/C-lite | N5 |
| §6.3 五个测量维度 | 扩到十个 | N6 |
