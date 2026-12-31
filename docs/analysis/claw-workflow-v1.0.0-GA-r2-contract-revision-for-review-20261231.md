# claw-workflow v1.0.0-GA r2 契约修订说明（第三轮评审用）

> **致评审者**：第二轮评审结论是 **Conditional Go**——批准 G0 与最小原型，要求修订核心契约后再冻结实施规格。
>
> 本文只回应**「要求修改」**的那部分：三个 P0 数据模型 + 四个 P1 语义问题。
>
> **不需要重读整份计划。** 本文包含：改了什么、新契约原文、MVP 设计、剩余问题。
>
> **请重点验证：新契约是否真的解决了 P0-1 / P0-2 / P0-3。**

---

## 背景（若你是首次接触本项目）

**claw-workflow** 是一个面向自主 Agent 的可组合工作流定义与执行控制框架（Composable Agentic Workflow Framework for Autonomous Agents）。

它的核心主张：

> **Flow orchestrates. Decision recommends. Governance authorizes. Runtime executes. Evidence verifies.**

它**只**负责：`WorkflowSpec` 的定义、结构校验、过程不变量、迁移控制、引擎适配。

它**不**负责：决策（`claw-decision`）、治理授权（`claw-gov`）、结果验证（`claw-eva` / `claw-verify`）、证据本体（Ledger）。

### 要解决的现实问题

DevClaw 当前的 9-stage / 27-substage 流程是**硬编码单值链**（`nextSubStage`）。

实测（2026-12-10 审计）：

> 声明的 stage 比系统能履约的多 **44%**；DEPLOY/OPERATE/OBSERVE 目录从未创建。

**硬编码单值链无法表达「按任务形态选路径」**——rework / not-applicable / triage 等动态语义无处安放。

项目负责人的原始诉求（2026-12-18）：

> 大里程碑版本走 9 stages 全流程，**bug 修复、增量开发走简化流程**，并让 claw-decision 组件来进行决策和判断。

### 评审历史

| 轮次 | 结论 | 主要问题 |
|---|---|---|
| 第一轮 | Conditional Go | 六项 P0/P1：验证混淆、M1/X5 矛盾、回滚语义、缺 Profile、GA 范围过宽、学术空白叙事 |
| **第二轮** | **Conditional Go** | **批准 G0 + 最小原型；三个 P0 契约需重写；四点 P1 语义需精确化** |
| 第三轮（本文） | 待评审 | 验证 r2 的三个新契约 |

**第二轮的关键判断**：

> 新的主要风险已经从**定位与职责混乱**转移到**通用模型是否成立、语义是否精确、运行时边界是否可靠、GA 范围是否可控**。

---

## 0. 一句话

**第二轮说「模型是否成立」是最大风险。r2 重写了三个数据模型，其余内容基本未动。**

| # | 第二轮要求 | r2 的做法 | 在哪 |
|---|---|---|---|
| **P0-1** | Profile 领域无关化 | **Spec / Profile / RunBinding 三分** | §1 |
| **P0-2** | Recovery 拆正交维度 | **五字段 + `UNKNOWN_OUTCOME`** | §2 |
| **P0-3** | 静态检查与运行时强制分层 | **三重边界 + 「不能证明」清单** | §3 |
| **P1-4** | Activity 状态与指标精确化 | **六态 + 指标重做** | §4 |
| **P1-5** | 冻结不能连带冻结授权 | **`authorizationScope: NOT_INCLUDED`** | §5 |
| **P1-6** | 分离旧行为与规范 | **两个数据结构 + 两类测试** | §6 |
| **P1-7** | 17 项能力分层 | **五层 + 安全底线清单** | §7 |

---

## 1. P0-1：Profile 领域无关化

### 1.1 r1 的错误

r1 把 DevClaw 的词汇写进了公共契约：

```ts
export interface WorkflowSpec {
  profile: 'full' | 'core' | 'lite';   // ❌ 'full/core/lite' 是 DevClaw 的用词
}
```

**如果 claw-workflow 要服务 WorkClaw / SciClaw，这个枚举就是一个宿主的词汇固化进了框架。**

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
  specRef: { id: string; version: string };   // 从哪个 spec 派生

  // 三条正交轴，取值全部由宿主定义
  appliesTo: {
    taskShape: string;    // DevClaw: 'milestone' | 'feature' | 'bugfix' | 'hotfix'
    riskLevel: string;    // DevClaw: 'T1' | 'T2' | 'T3' | 'T4'
    coverage: string;     // DevClaw: 'full' | 'core' | 'lite'
  };

  disposition: ActivityDisposition[];   // 每个活动怎么处置
  requiredInvariants: string[];         // 引用，不内联规则

  approvedBy: string;
  approvedAt: string;
  rationaleRef: string;
}

// ── 3. 运行时绑定（Run 开始时冻结）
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

### 1.3 三轴的原则

> **任务类型决定工作内容；风险等级决定必须满足哪些约束；Profile 决定如何组织活动。**
> **不得通过 Profile Override 任意删除必需活动与审批。**

| 轴 | 谁定 | 决定什么 | Profile 能否覆盖 |
|---|---|---|---|
| `taskShape` | 宿主 | 工作内容 | **不能删除必需活动** |
| `riskLevel` | 宿主 | 必须满足的约束 | **不能降低必须约束** |
| `coverage` | 宿主 | 如何组织 | **不能改变活动集合** |

**⇒ Profile 只能「组织」，不能「删除」。**

### 1.4 `ActivityDisposition` 四态

```ts
export type ActivityDisposition =
  | { activityId: string; kind: 'REQUIRED' }
  | { activityId: string; kind: 'OPTIONAL' }
  | { activityId: string; kind: 'NOT_APPLICABLE';
      rationaleRef: string; approvedBy: string }
  | { activityId: string; kind: 'OMITTED_BY_PROFILE';
      rationaleRef: string; approvedBy: string };
```

| 态 | 语义 | 例子 |
|---|---|---|
| `NOT_APPLICABLE` | 活动**对此类任务**无意义 | 文档修复不需要 DEPLOY |
| `OMITTED_BY_PROFILE` | 活动**有意义**，但剖面决定不做 | 小 feature 跳过 OPERATE 观测期 |

**共同要求**：必须有 `rationaleRef`（可审查依据）+ `approvedBy`（谁批的）。

---

## 2. P0-2：Recovery 正交化

### 2.1 r1 的错误

```ts
recoveryClass: 'computation' | 'idempotent' | 'compensable' | 'irreversible';  // ❌
```

**这四类不互斥。** 同一个活动可以同时：有外部副作用、是幂等的、且有补偿动作。

### 2.2 r2 五字段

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

### 2.3 独立性示例

| 活动 | effectKind | retryMode | idempotencyKeyRef | compensationRef | reconciliationRef |
|---|---|---|---|---|---|
| 计算分数 | pure_computation | idempotent_auto | — | — | — |
| 创建 PR | external_side_effect | idempotent_auto | `pr:repo#branch` | 关闭 PR | 查 PR 是否存在 |
| 发送通知 | external_side_effect | forbidden_auto | — | 发撤回收 | 查发送日志 |
| 部署生产 | external_side_effect | manual_only | — | 回滚上一版本 | 查部署状态 |

### 2.4 `UNKNOWN_OUTCOME`（新增）

```ts
export type ActivityOutcome =
  | { kind: 'succeeded'; outputRef: string }
  | { kind: 'failed'; reason: string }
  | {
      kind: 'unknown_outcome';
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
                                  └──→ 仍不明 → BLOCKED（人工）
```

**硬约束**：`UNKNOWN_OUTCOME` 下**禁止任何自动重试**，无论 `retryMode`。因为「可能已执行」意味着重试可能重复副作用。

### 2.5 LangGraph Interrupt/Resume（修正 r1）

**r1 说**：「禁止不可逆活动使用 Interrupt/Resume」→ **过严**。

**r2**：

| 场景 | 允许？ | 条件 |
|---|---|---|
| 副作用**前**中断（等审批） | ✅ | 恢复后重查授权（见 §5） |
| 副作用**后**从安全节点恢复 | ✅ | 记录已完成，不重放 |
| 副作用**期间**中断（结果不明） | ⚠️ 转 `UNKNOWN_OUTCOME` | 先 reconciliation |
| 无记录重放副作用 | ❌ | — |

**适配器契约**：必须能回答「恢复时可能重跑哪些前置代码」。

---

## 3. P0-3：三重边界

### 3.1 三个边界

```
┌──────────────────────────────────────────────────────┐
│ 边界 1：编译期（离线）                                 │
│   StaticValidator.validate(spec, profile)            │
│   能：结构合法、可达性、必需活动存在、裁剪合法          │
│   不能：运行时行为、真实工具调用、产物正确              │
└──────────────────────────────────────────────────────┘
                      ↓
┌──────────────────────────────────────────────────────┐
│ 边界 2：运行期（每次 Transition）                      │
│   TransitionChecker.check(ctx, from, to)             │
│   检查：当前状态、预算、证据引用、不变量仍成立          │
│   不能：替代宿主对工具调用的强制                       │
└──────────────────────────────────────────────────────┘
                      ↓
┌──────────────────────────────────────────────────────┐
│ 边界 3：宿主受保护执行点（PEP）                        │
│   claw-gov / DevClaw Role Gate                       │
│   对实际工具调用做最终强制                             │
│   ← claw-workflow 不实现，只能请求                     │
└──────────────────────────────────────────────────────┘
```

### 3.2 明确的「不能证明」清单

| 问题 | 静态检查能回答吗 |
|---|---|
| 流程结构合法吗？ | ✅ |
| 所有活动可达吗？ | ✅ |
| Profile 裁剪合法吗？ | ✅ |
| 运行时会不会违反不变量？ | ❌ 需运行期检查 |
| Agent 会不会绕过 Flow 直接调工具？ | ❌ **完全不能** |
| 产物正确吗？ | ❌ |
| 证据真实吗？ | ❌ |
| 流程一定终止吗？ | ❌ **不能**（循环/动态条件/外部等待/非确定性） |

### 3.3 终止性的诚实边界

**评审要求**：「不能声称简单图遍历就能证明所有流程终止」。

**r2**：

| 情形 | 静态检查能做到什么 |
|---|---|
| 无界循环 | 只能要求**显式声明上界**（`limits.maxTransitions`） |
| 动态条件 | 只能验证「所有分支终点可达 exit」 |
| 外部等待 | **不适用**，只能靠超时 |
| Agent 非确定性 | **不适用** |

**⇒ 静态检查的定位从「证明流程正确」降为「排除结构性错误」。**

---

## 4. P1-4：Activity 六态与指标

### 4.1 r1 的问题

r1 说「`NOT_APPLICABLE` / `SKIPPED`（后者违规）」——太粗。

**且**：`NOT_APPLICABLE` 不计入分母会造成**「裁剪越多完成率越高」**的失真。

### 4.2 r2 六态（**独立于 Run 的 11 状态**）

```ts
export type ActivityStatus =
  | 'COMPLETED'              // 执行并满足验收
  | 'NOT_APPLICABLE'         // 对此类任务无意义（须 rationale + approver）
  | 'NOT_SELECTED'           // 活动有效，本次路径未经过
  | 'OMITTED_BY_PROFILE'     // 剖面有意不做（须 rationale + approver）
  | 'BLOCKED'                // 想执行但被阻
  | 'UNAUTHORIZED_SKIP';     // 试图跳过但无权限 —— 违规
```

### 4.3 指标重做

| 指标 | 分子 | 分母 | 说明 |
|---|---|---|---|
| **适用活动完成率** | `COMPLETED` | `COMPLETED + BLOCKED + UNAUTHORIZED_SKIP` | 排除 N/A / NOT_SELECTED / OMITTED |
| **任务级成功率** | 成功任务 | **全部任务**（含裁剪任务） | **不允许排除** |
| **裁剪率** | `NOT_APPLICABLE + OMITTED_BY_PROFILE` | 全部活动 | 监控「是否过度裁剪」 |
| **违规跳过数** | `UNAUTHORIZED_SKIP` | — | 必须为 0 |

**为什么加「裁剪率」**：如果裁剪率上升而任务成功率没上升，说明裁剪没有价值。

---

## 5. P1-5：冻结 ≠ 授权冻结

**评审原话**：

> `specHash`、ProfileHash 等应固定单次运行的执行配置，以支持追溯和重放；**但实际执行受保护工具时必须检查当前有效政策及授权**，不能因为旧 Run 已冻结就沿用已经撤销的许可。

**r2**：

| 项 | 冻结时机 | 检查时机 |
|---|---|---|
| `specHash` | Run 开始 | 重放时比对 |
| `profileHash` | Run 开始 | 重放时比对 |
| Activity 版本 | Run 开始 | 重放时比对 |
| **授权** | ❌ **从不冻结** | **每次调用 PEP 实时检查** |
| **政策版本** | ❌ **从不冻结** | 每次调用用当前版本 |

**测试要求**：一条测试证明「撤销授权后，已冻结的 Run 再调用受保护工具会被拒」。

---

## 6. P1-6：旧行为 vs 规范契约

**评审原话**：

> 对「本来不该变化」的行为建立 Golden Trace 等价测试；对现有流程债务或错误路径，**提供经评审的修正规格，而不能为了实现等价把缺陷固化**。
>
> 回退只承诺**已定义的安全切换点**，不承诺任意时刻撤销已完成的外部不可逆操作。

**r2 的两个数据结构**：

```ts
// 旧系统实际做了什么（测量）
export interface ObservedBehaviorBaseline {
  id: string; version: string;
  sourceRunIds: string[];       // 从哪些真实 Run 采样
  measuredAt: string;
  trajectories: TrajectoryRef[];
  knownDebts: Array<{
    id: string; description: string;
    disposition: 'fix' | 'accept';    // 必须明确，不默认继承
  }>;
}

// 批准的过程应该怎么做（规范）
export interface NormativeProcessContract {
  id: string; version: string;
  specRef: { id: string; version: string };
  approvedBy: string; approvedAt: string;
  deviationsFromBaseline: Array<{
    activityId: string;
    baselineBehavior: string;
    normativeBehavior: string;
    rationaleRef: string;
  }>;
}
```

**两类测试**：

| 类型 | 对照对象 | 何时用 |
|---|---|---|
| 等价测试 | `ObservedBehaviorBaseline` | 「本来不该变化」的行为 |
| 规范测试 | `NormativeProcessContract` | 「已知债务要修」的行为 |

**禁止**：用「与旧行为等价」证明一个已知缺陷是正确行为。

**回退声明**：只承诺**已定义的安全切换点**，不承诺任意时刻撤销已完成的外部不可逆操作。

---

## 7. P1-7：能力分层

**评审的答复**：N7（17 项是否过宽）→ **是**。长期清单可留，但要分层；安全底线不能随功能缩减。

### 7.1 五层

#### 层 0：MVP（3 项，立即做）

| # | 能力 |
|---|---|
| MVP-1 | **Profile-aware Workflow Definition** |
| MVP-2 | **Invariant-preserving Workflow Control** |
| MVP-3 | **DevClaw Shadow Execution & Conformance** |

#### 层 1：v0.1 Core Stable（6 项）

M1（Spec 引擎无关）、M2a（结构校验）、M2b（必需不变量）、M3（三冻结）、M4（11 状态）、M12（迁移基线）

#### 层 2：v0.2 DevClaw Integration Ready（5 项）

M6（失败分类）、M7a（强制授权）、M8（恢复五维 + UNKNOWN_OUTCOME）、M10（多 Profile）、M11（风险升级）

#### 层 3：v0.3 Evaluated（2 项）

M9（A/B）、M7b（可选质量验证）

#### 层 4：GA（2 项）

M5（ActivityAttempt 最终字段）、稳定 API + 支持 + 兼容

### 7.2 跨层安全底线（不可砍）

1. **结构校验**（M2a）
2. **必需不变量**（M2b）
3. **授权请求**（实现可 defer，请求不可缺）
4. **`UNAUTHORIZED_SKIP` 检测**
5. **`UNKNOWN_OUTCOME` 不自动重试**

**⇒ 即使只做 MVP，这五条也不能砍。**

---

## 8. MVP 设计（层 0）

### 8.1 MVP-1：Profile-aware Workflow Definition

**做什么**：
- 定义一个 `WorkflowSpec`（DevClaw 9-stage 简化版）
- 派生**至少两个** `WorkflowProfile`
- 证明同一 spec 不同 profile 产生不同活动序列
- 证明**不再依赖硬编码 `nextSubStage`**

**验收**：

```bash
workflow-validate --spec devclaw-9stage@0.1 --profile devclaw-full@0.1
workflow-validate --spec devclaw-9stage@0.1 --profile devclaw-lite@0.1
# 输出不同但都合法的活动序列
```

### 8.2 MVP-2：Invariant-preserving Workflow Control

**做什么**：
- 实现三重边界的边界 1（编译期）与边界 2（运行期）
- 校验裁剪后仍满足必需不变量
- `NOT_APPLICABLE` 的 rationale + approver 记录
- 风险升级（lite → full）

**验收**：

```bash
# 裁剪掉必需活动 → 必须被拒
workflow-validate --spec ... --profile bad-trimmed
# 期望：REJECTED reason=invariant-violation:required-activity-missing

# 合法裁剪 → 通过且可追溯
workflow-validate --spec ... --profile devclaw-lite
# 期望：PASS + NOT_APPLICABLE 清单与 rationale
```

### 8.3 MVP-3：DevClaw Shadow Execution & Conformance

**做什么**：
- 单引擎（LangGraph）
- **无真实副作用**（所有外部活动 mock）
- 与旧 Harness 同任务对照
- 演示风险升级 lite → full
- 保留回退路径

**关键**：**不接真实工具**。所有 side effect 走 mock，mock 记录「如果真跑会做什么」。

### 8.4 MVP 不做什么

**评审原话**：

> 此阶段不需要自动 Workflow 生成、完整 Saga、双生产引擎或 Sherlock 式复杂选择性验证。

---

## 9. G0 实验：A / B-lite / C-lite

| 组 | 实现 | 工作量 |
|---|---|---|
| **A** | DevClaw 原 Harness | 0 |
| **B-lite** | **直接**用 LangGraph 实现**一个**有分支+审批的子流程 | 中 |
| **C-lite** | 用 claw-workflow 实现**同一个**子流程 | 中 |

**三组必须相同**：活动 Mock / 任务输入 / 治理 Fixture。

### 9.1 测量维度（N6 扩到 10 项）

| # | 维度 |
|---|---|
| 1 | 新增 Profile 成本 |
| 2 | 修改条件分支成本 |
| 3 | **Profile 选择错误率** |
| 4 | **不变量违规数** |
| 5 | **越权数** |
| 6 | **端到端成本**（token + 时间） |
| 7 | **恢复一致性** |
| 8 | **证据覆盖** |
| 9 | 引擎兼容成本 |
| 10 | 跨宿主适配成本 |

### 9.2 否证条件

> 如果 C 相对 B **没有可观察的安全一致性、契约复用或维护价值**，**而只是在 DSL 行数上更短**，应收缩独立 Core 的抽象范围，避免重新包装已有引擎。

---

## 10. 需要第三轮评审回答的 8 个问题

**R2-1.** Spec / Profile / RunBinding 三分是否解决了 P0-1？还是 RunBinding 本身是多余抽象？

**R2-2.** `UNKNOWN_OUTCOME` 状态机是否正确？特别是「仍不明 → BLOCKED」这一支，是否应超时后自动 escalation？

**R2-3.** 三重边界（编译期 / 运行期 / PEP）是否覆盖所有攻击面？有没有「绕过 Flow 直接调用」之外的路径？

**R2-4.** 六个 Activity 状态够吗？`NOT_APPLICABLE` 与 `OMITTED_BY_PROFILE` 是否应合并？

**R2-5.** MVP 三件套是否真能在 4–6 周做出可演示闭环？（我的估算是 4–6 周）

**R2-6.** A/B-lite/C-lite 的 B 组仍需不小工作量。有没有更轻的对照方式？

**R2-7.** 「安全底线五条」是否完整？有没有遗漏的底线？

**R2-8.** 如果 MVP 做完发现 C 相对 B **没有明显价值**，项目的正确处置是什么？收缩？转型？还是终止？

---

## 11. 诚实声明

1. **`claw-verify` 无任何信息** — 无仓库、无计划
2. **新读三篇论文只读了前 5–8 页 + 摘要**
3. **200 篇语料中 191 篇依赖一份 2026-10-26 的既有导读**，未读原文
4. **`UNKNOWN_OUTCOME` 的 reconciliation 能否覆盖所有外部系统** — 需 G0 实测
5. **MVP 4–6 周估算**基于 1–2 人全职，未验证

---

**文档结束。**

> **请优先验证 §1–§3 的三个新契约。** 如果这三个模型不成立，后面的 MVP 设计和分层都失去意义。
