# claw-workflow v1.0.0-GA 计划 r1（响应独立评审的修订版）

**Date**: 2026-12-30
**Status**: **r1 — 待第二轮外部评审**
**基线**: `cli-workflow-v1.0.0-ga-preliminary-20261230.md`（初版，已评审）
**评审意见**: `docs/analysis/claw-workflow-v1.0.0-GA-独立架构评审意见-2026-12-30.md`
**我的回应**: `docs/analysis/claw-workflow-v1.0.0-GA-评审回应-20261230.md`
**评审结论**: Conditional Go（批准方向，要求修改 GA 方案）

---

## 0. r1 相对初版的 12 项实质改动

| # | 初版 | r1 | 性质 |
|---|---|---|---|
| **R1** | 「学术空白，无人占据」 | **收缩为可辩护的具体主张** | **叙事重写** |
| **R2** | 两类验证（PolicyPort + 验证） | **四分法**（结构/不变量/授权/结果） | **架构重写** |
| **R3** | M1–M9，无 profiles | **M1–M12，含 Profile + Invariants + Migration** | **能力补全** |
| **R4** | M8「回滚到已验证状态」 | **拆四类**（计算/幂等/补偿/不可逆） | **安全边界** |
| **R5** | M1 要两个 adapter 等价 | **首发单引擎，spec 引擎无关** | **范围收敛** |
| **R6** | M4「9 状态」/ M5「7 字段」 | **11 状态 / 关联字段** | **事实修正** |
| **R7** | 未提 `NOT_APPLICABLE` | **硬约束：不得伪造为 `COMPLETED`** | **新增** |
| **R8** | 单组验证 | **G0 做 A/B/C 三组对照** | **方法** |
| **R9** | 18–24 周 = GA | **降为「原型 + Core 集成」，GA 与日期解耦** | **排期** |
| **R10** | 无成熟度分层 | **三层 Release Gate** | **发布** |
| **R11** | 197 篇语料 | **200 篇**（补入 3 篇反例） | **文献** |
| **R12** | 「编译期校验」 | **五层验证路线** | **技术** |

---

## 1. R1：创新性主张的收缩（最重要）

### 1.1 初版的错误

初版写：

> 扫遍 197 篇，**没有一篇以「过程审计/可信证据链」为主要贡献**⋯⋯「谁在什么权限下做了什么怎么证明」这一格**仍然空着**。

**这个外推是错的。** 评审给出三个反例，我已取回并精读：

### 1.2 三个反例的核心内容（读后）

#### `2604.05485` Auditable Agents（USC / ASU / UTK / JHU，2026-09）

**核心**：

> We distinguish **accountability** (the ability to determine compliance and assign responsibility), **auditability** (the system property that makes accountability possible), and **auditing** (the process of reconstructing behavior from trustworthy evidence). Our claim is direct: **no agent system can be accountable without auditability.**

**五维框架**：

1. **action recoverability**（动作可恢复性）
2. **lifecycle coverage**（生命周期覆盖）
3. **policy checkability**（政策可检查性）
4. **responsibility attribution**（责任归属）
5. **evidence integrity**（证据完整性）

**三类机制**：detect / enforce / recover，且论证「三者的时间信息与干预约束解释了为什么实践中没有单一方法够用」。

**关键实验数字**：
- 6 个开源项目共 **617 个安全问题**（说明基本审计前提广泛未被满足）
- 执行前中介 + 防篡改记录，中位开销仅 **8.3 ms**
- 传统日志缺失时，责任相关信息仍可**部分恢复**

**它产出**：`Auditability Card`（审计能力卡）

#### `2603.16586` Runtime Governance for AI Agents: Policies on Paths（Eindhoven，2026-03）

**核心**：

> We argue that **the execution path is the central object for effective runtime governance** and formalize compliance policies as deterministic functions mapping **agent identity, partial path, proposed next action, and organizational state → policy violation probability**.

**关键论证**：

- **prompt 级指令**（system prompt）= 塑造路径分布，但不**评估**路径
- **静态访问控制** = 评估确定性政策，但**忽略路径**
- **⇒ 运行时求值是「一般情形」**，对路径相关政策是必需的

**它给了什么**：把「路径」形式化为治理对象，并证明前两种做法是特例。

**背景数据**：
- 2026 KPMG 调查：75% 大企业视安全/合规/可审计为最关键的 agent 部署要求
- EU AI Act 高风险条款 2026-08 生效

#### `2503.18666` AgentSpec（SMU，2025-03）

**核心**：

> AgentSpec, a **lightweight domain-specific language** for specifying and enforcing **runtime constraints** on LLM agents. Users define structured rules that incorporate **triggers, predicates, and enforcement mechanisms**.

**实验结果**：
- 阻止 >90% 代码 agent 的不安全执行
- 消除全部具身 agent 危险动作
- 自动驾驶 100% 合规
- 开销：毫秒级
- 用 LLM 自动生成规则：OpenAI o1 精确率 **95.56%**、召回 **70.96%**

**它证明**：「DSL + 运行时强制」这个组合有先例，且有量化效果。

### 1.3 收缩后的主张（r1）

**不能说**：
- ❌「过程审计是空白」
- ❌「无人占据治理位置」
- ❌「路径即治理对象是新的」

**能说（r1）**：

> **面向受治理的自主软件工程，研究可动态裁剪的 Agentic Workflow 如何保持授权不变量、验证要求与证据连续性。**

**为什么这个仍然成立**——三篇反例的覆盖范围：

| 论文 | 覆盖 | **没覆盖** |
|---|---|---|
| Auditable Agents | 审计能力的**度量框架**（五维）+ 机制分类 | **如何让流程裁剪后仍可审计** |
| Policies on Paths | 路径作为治理对象的**形式化** | **流程本身如何被定义与裁剪** |
| AgentSpec | 运行时约束的 **DSL 与强制** | **流程结构、阶段、剖面** |

**三篇的交集**：都假设「流程已存在」，讨论的是**在流程之上如何治理/审计/约束**。

**claw-workflow 的位置**：**定义流程本身，并让「裁剪」这件事不破坏前两者的前提**。

**具体说**：如果 claw-workflow 让 bugfix 走 Lite 剖面（跳过 5 个 stage），那 Auditable Agents 的五维框架还能满足吗？Policies on Paths 要的「partial path」还有意义吗？AgentSpec 的规则还挂得住吗？

**这个问题三篇都没回答，因为它们不定义流程。**

**这是一个可辩护的差异化——不是「空白」，是「相邻工作的前提条件」。**

### 1.4 相关工作章节（r1 新增，初版没有）

| 工作 | 与 claw-workflow 的关系 |
|---|---|
| **Auditable Agents** (2604.05485) | 提供审计能力的**目标函数**（五维）。claw-workflow 的 Profile 设计必须能论证「裁剪后五维仍成立」 |
| **Policies on Paths** (2603.16586) | 提供**路径治理的形式化**。claw-workflow 的 `Transition` 是路径的**生成器**，两者互补 |
| **AgentSpec** (2503.18666) | 提供**运行时约束 DSL**。claw-workflow 的 `WorkflowSpec` 是**结构 DSL**，两者层次不同 |
| **Open Workflow Specification** | 与执行引擎解耦的 workflow DSL 方向。**需评估是否已有可复用标准** |
| **Agentic Workflow Protocol v1** | 工作流 + 工具权限 + 审计事件 + 决策轨迹。**成熟度待评估** |
| **PayPal DSL** (2512.19769) | 声明式 spec 的生产级证据 |
| **Birmingham Failure Taxonomy** (2610.17418) | 失败分类 → 诊断需求 |
| **Sherlock** (2511.00330) | 选择性验证的成本优化 |

**r1 的立场**：claw-workflow **站在这些工作之上**，不声称替代它们。

---

## 2. R2：四分法（架构重写）

### 2.1 初版的混淆

初版把 `PolicyPort`（授权）和 M7「选择性验证」写在一起。**这是把治理授权与质量验证混为一谈。**

### 2.2 r1 的四层

| 层次 | 检查什么 | 责任归属 | 在 claw-workflow 中的体现 |
|---|---|---|---|
| **① Structural Validation** | 节点、边、可达性、循环上界、IO 类型 | **claw-workflow** | `WorkflowSpec` 静态校验 |
| **② Process Invariant Verification** | 必要步骤、版本与路径约束是否被遵守 | **claw-workflow + 宿主契约** | `Profile Invariants` 检查 |
| **③ Governance Authorization** | 主体是否有权执行具体动作 | **claw-gov / Role Gate**（**不是** claw-workflow） | 只发请求，不裁决 |
| **④ Result & Evidence Verification** | 产物是否正确、证据是否充分 | **claw-eva / 宿主验收 / 未来 claw-verify** | 只发引用，不裁决 |

### 2.3 核心设计不变量（r1 采纳自评审）

> **Mandatory Controls Are Invariant; Optional Verification Is Risk-Adaptive.**

翻译：**强制控制不可被优化掉；可选验证按风险调节。**

**具体到 claw-workflow**：

| 类型 | 能否因成本跳过 | 能否因 profile 跳过 |
|---|---|---|
| 结构校验 | ❌ | ❌ |
| 过程不变量 | ❌ | ❌ |
| 治理授权 | ❌ | ❌ |
| 结果验证（最低验收） | ❌ | ❌ |
| 额外质量检查（多模型交叉等） | ✅ | ✅ |

### 2.4 边界声明（r1 强化）

> **正确的 WorkflowSpec 不代表 Agent 产物正确。**

claw-workflow 只能保证：
- 流程结构合法
- 过程不变量成立
- 授权请求被正确发出（不对裁决负责）

**不能保证**：
- 产物正确
- 测试充分
- 证据真实

---

## 3. R3：新增 M10/M11/M12（核心能力补全）

### 3.1 初版的重大遗漏

初版 M1–M9 **完全没有 workflow profiles**。

**而项目负责人 2026-12-18 的原话**：

> 大里程碑版本走 9 stages 全流程，**bug 修复、增量开发走简化流程**

**⇒ 初版把重点放在「怎么定义 workflow」，忘了「不同任务走不同流程」——这是本项目的原始诉求。**

### 3.2 M10：Workflow Profiles

| Profile（候选） | 适用场景（候选） | 目标 |
|---|---|---|
| **Full** | 大里程碑 / 重大变更 | 完整生命周期（9 stage） |
| **Core** | 常规功能增量 | 保留主要交付环节 |
| **Lite** | 低风险小型变更 | 精简非必要流程 |

**重要**：`Full / Core / Lite` 是**候选命名**。实际剖面必须由 devclaw 当前代码、任务分类、治理规则确定。**不得视为已批准。**

### 3.3 M11：Profile Invariants & Escalation

**共享的强制不变量**（所有 profile 必须满足）：

1. **身份与授权** — 任何 profile 都要有授权边界
2. **必需验证** — 该任务类型的最低验收条件
3. **独立验收** — 不能自己验自己
4. **证据连续性** — 跨裁剪边界仍能证明「做了什么」
5. **风险升级** — 风险变化时自动升级到更严格 profile

**升级机制**：

- 记录**原剖面、触发原因、目标剖面、新增的必需约束**
- 升级后**不得回退到低剖面**（除非显式人工决定并留证）

### 3.4 M12：Incremental Migration & Conformance

**与现有 devclaw 流程的差异验证**：

| 要求 | 判据 |
|---|---|
| 差异清单 | 每个 stage 在新旧流程下的行为差异，逐项列出 |
| 等价性证据 | 对「不应变化」的部分，提供行为等价的自动化证据 |
| 安全回退 | 任一时点可切回旧流程，且不丢失已完成的工作 |
| 并行运行 | Shadow 模式下两套流程同时跑，对比结果 |

### 3.5 R7：`NOT_APPLICABLE` 不得伪造为 `COMPLETED`

**评审提出的硬约束，r1 采纳为不可协商项**：

> 对于不适用阶段，必须明确标记 `NOT_APPLICABLE` 及其依据，而**不是伪造 `COMPLETED`**。

**为什么重要**：Lite profile 跳过某个 stage 时，如果标成「完成」，下游的证据链会失真——后续读者无法区分「真的做了」与「跳过了」。

**实现要求**：

- `NOT_APPLICABLE` 必须附带**适用性判定依据**（谁判的、依据什么规则）
- 报告必须区分 `COMPLETED` / `NOT_APPLICABLE` / `SKIPPED`（后者是违规）
- 指标计算时，`NOT_APPLICABLE` **不计入成功率分母**，但**必须可查**

---

## 4. R4：M8 拆四类（安全边界）

### 4.1 初版的错误

初版 M8：**「验证失败能回滚到已验证状态」**

**评审的反驳**（正确）：

> Sherlock 的回滚主要是**计算结果**回滚。**这不等于撤销一个已经发生的 Git Commit、PR、部署或外部 API 副作用。**

**评审还指出一个我不知道的具体陷阱**：

> LangGraph 的 Interrupt/Resume 在特定情况下会**重新执行节点内 Interrupt 之前的代码**，不能把暂停恢复理解为从原代码行无副作用地继续。

### 4.2 r1 的四类

| # | 类型 | 语义 | 适用 |
|---|---|---|---|
| **M8a** | **计算状态回退** | 回滚到上一已验证快照 | 纯计算节点（Sherlock 适用） |
| **M8b** | **幂等重试** | 声明幂等键，重试不产生重复副作用 | 可幂等的工具调用 |
| **M8c** | **补偿动作** | 声明补偿策略（如撤销 PR），执行补偿而非回滚 | 有明确逆操作的外部动作 |
| **M8d** | **不可逆副作用** | **禁止自动重试**，必须人工介入 | 发送邮件、支付、删除数据 |

**每个 `ActivitySpec` 必须声明它属于哪一类。** 未声明的默认按 **M8d**（最保守）。

### 4.3 与 LangGraph Interrupt 的关系

**r1 要求**：在 `WorkflowEngineAdapter` 的契约里明确：

- `signal(resume)` 的语义是「从下一个安全点继续」，**不是**「从原代码行继续」
- 适配器必须能报告「恢复时可能重跑哪些前置代码」
- 对 M8d 类活动，**禁止用 Interrupt/Resume 恢复**

---

## 5. R5/R6：范围收敛与事实修正

### 5.1 R5：M1 改为「首发单引擎」

**初版矛盾**：M1 要求「同一 spec 在 ≥2 个 adapter 上产生等价行为」，X5 又说「一个 adapter 够」。

**r1**：

| 项 | r1 要求 |
|---|---|
| **v1 首发** | **一个**生产候选引擎（LangGraph），spec 必须**引擎无关** |
| **可移植性验证** | 独立兼容性门槛，**不阻塞首发** |
| **判据** | spec 不含任何引擎特有构造；适配器接口不泄漏引擎细节 |

### 5.2 R6：M4 与 M5 的事实修正

**M4**：初版写「9 个状态」，实际状态图有 **11 个**：

```
CREATED, VALIDATED, READY, RUNNING, SUCCEEDED,
WAITING_INPUT, WAITING_APPROVAL, RETRY_PENDING,
FAILED, CANCELLED, REJECTED
```

**r1 表述**：**11 个规范化状态**及其有效转换；**不要求每个状态在所有 profile 中实际可达**。

**M5**：初版写「7 个必填字段」，路线图列的是 **8 个**：

```
attemptId, idempotencyKey, actorRef, policyDecisionRef,
inputDigest, outputRef, traceRef, evidenceRefs[]
```

**r1 表述**（采纳评审更深的建议）：

> Workflow 保留**关联字段**（指向证据）；**证据原始内容与完整性由已有证据系统负责**（Ledger / claw-eva）。

即：claw-workflow 记录 `evidenceRefs[]`（引用），不复制证据本体。

---

## 6. R8：G0 的 A/B/C 三组对照（验证方法）

### 6.1 初版的问题

初版只有一个「DSL 试写」实验，**无法证明 claw-workflow 相对直接使用 LangGraph 有增量价值**。

### 6.2 r1 的三组（采纳评审）

| 组 | 实现 | 目的 | 测什么 |
|---|---|---|---|
| **A** | 当前 devclaw 专用 harness | 性能与可靠性基线 | 现状 |
| **B** | **直接用 LangGraph 构建相同流程** | 通用引擎自身贡献 | 引擎下限 |
| **C** | 用 claw-workflow 构建相同流程 | **抽象层的增量价值** | 我们要证明的 |

### 6.3 决定性判据（r1 明确写入）

> **如果 C 相比 B 没有可观察的架构收益，就应重新审视 claw-workflow 的独立 Core 有多少是必要的。**

**「可观察的架构收益」的测量维度**（r1 定义）：

| 维度 | 怎么测 |
|---|---|
| 新增 profile 的成本 | 加一个 Lite 剖面需要改多少文件 / 多少行 |
| 修改条件分支的成本 | 改一个 transition 的认知负荷与出错率 |
| 维护治理一致性 | 裁剪后不变量检查是否仍全绿 |
| 测试覆盖 | 新增流程需要写多少测试 |
| 升级/回滚成本 | 从 Lite 升 Full 的操作步骤数 |

**如果 C 只在「代码行数更少」上赢 B，那不算架构收益**——那只是 DSL 的表达力。

---

## 7. R9/R10：排期与发布解耦

### 7.1 R9：18–24 周的降级

**初版**：18–24 周 = 完整 GA。

**r1**：18–24 周 = **原型 + Core 集成**，且明确**不含**：

- 多引擎等价验证
- 完整故障注入矩阵
- A/B 生产试验
- 版本迁移全路径
- 安全验证全套

**GA 不按日期自动批准。** GA 由 Release Gate 决定。

### 7.2 R10：三层 Release Gate（采纳评审）

| 成熟度 | 条件 | 可以宣称什么 |
|---|---|---|
| **Core Stable** | Spec、静态验证、单后端、状态控制、独立运行稳定 | 「可用的独立 Core」 |
| **DevClaw Integration Ready** | 9-stage Reference Workflow、动态剖面、治理负测、Shadow/Canary 与回滚通过 | 「devclaw 可接入」 |
| **Family Validated** | 第二个真实宿主接入，证明跨域契约可复用 | 「跨宿主已验证」 |

**关键**：**即使第二宿主未接入，也可以为 Core + DevClaw 集成发布 GA**——但**不能**宣称「跨宿主已验证的 GA」。

### 7.3 路线图保留（不取消 v0.1–v0.3）

**r1 采纳评审**：不取消既有 v0.1.0–v0.3.0，而是让它们作为渐进验证：

| 版本 | 目标 |
|---|---|
| **G0** | Architecture & DSL Feasibility |
| **v0.1** | Workflow Composition（Spec + Profile + 单引擎 + Golden Trace） |
| **v0.2** | Adaptive & Reliable（DecisionPort + 风险升级 + 幂等补偿） |
| **v0.3** | Evaluated & Optimizable（A/B + 双轨评估 + 候选晋升） |
| **v1.0** | GA（冻结契约 + 真实案例 + Release Gate） |

---

## 8. R11：语料从 197 → 200

**已做的事**：

```
下载并读入：
  2026/2604.05485-Auditable Agents.pdf                          (25 页)
  2026/2603.16586-Runtime Governance for AI Agents Policies on Paths.pdf  (20 页)
  2025/2503.18666-AgentSpec Customizable Runtime Enforcement...pdf  (12 页)
```

**语料总数**：197 → **200**

**这改变了一件重要的事**：初版说「扫遍 197 篇没有」，r1 必须说「**在我原有的 197 篇语料里没有，但补入的 3 篇直接命中**」。

**这个区别我写在了 §1 里**，不回避。

---

## 9. R12：五层验证路线（采纳评审的分层）

### 9.1 初版

初版只有「编译期校验」一个概念。

### 9.2 r1 的五层

| 层 | 检查 | 技术手段 | 成本 |
|---|---|---|---|
| **L1 Schema Validation** | 结构、字段、类型、引用完整性 | JSON Schema / Zod | 极低 |
| **L2 Graph & State Validation** | 不可达节点、无界循环、非法转移、死锁候选 | 图遍历 | 低 |
| **L3 Invariant Checking** | 必需审批、验收、执行顺序约束 | 有限状态模型检查 | 中 |
| **L4 Trace Conformance Testing** | 真实流程轨迹 vs 模型一致性 | 用 devclaw 历史轨迹回归 | 中 |
| **L5 Optional Formal Verification** | 高危路径的强保证 | TLA+ / SMT / Lean4 | 高 |

**L1–L4 是 v1.0.0 必做。L5 是可选，按需评估。**

**评审建议的过程不变量示例**（r1 采纳）：

- 进入 RELEASE 前，必须满足该发布路径要求的测试与验收条件
- 某步骤标记为 `NOT_APPLICABLE` 时，必须具有有效的适用性判定依据
- 工作流暂停后重新执行受保护操作，**不能直接复用已经失效的授权**
- 自动选择的简化流程，**不得跳过该任务所需的强制验证**

**边界声明**（评审原话，r1 采纳）：

> 上述检查仅能在约定抽象与假设下保证流程结构和状态条件，**不能单靠流程图证明实际测试结果真实有效**。

---

## 10. 目标架构（r1，采纳评审的图）

```mermaid
flowchart TB
  P["WorkflowSpec / Profile\nfull · core · lite"] --> F
  subgraph F["claw-workflow"]
    SV[Structural Validator]
    IV[Invariant Checker]
    TC[Transition Controller]
    EA[Engine Adapter]
    SV --> IV --> TC --> EA
  end
  D["claw-decision\n路径/剖面建议"] -. advice .-> TC
  G["claw-gov\n政策授权"] -. authorization .-> TC
  V["claw-eva / claw-verify\n结果验证与质量反馈"] -. verification .-> TC
  L["Ledger / claw-graph / claw-obs\n证据、谱系与观测"] -. evidence / telemetry .-> F
  EA --> R["Runtime / 宿主受保护工具边界"]
  G -. mandatory enforcement .-> R
```

**关键点**：

- **claw-workflow 只做 SV → IV → TC → EA 这条链**
- decision / gov / eva **都是虚线（建议/授权/验证），不是内部组件**
- **最终执行强制在宿主 Runtime**，不在 claw-workflow 内部

---

## 11. 完整能力清单（M1–M12）

| # | 能力 | 来源 | 验收判据 |
|---|---|---|---|
| **M1** | WorkflowSpec 声明式定义（**引擎无关**） | 2512.19769 | spec 不含引擎特有构造 |
| **M2** | 结构校验 + 过程不变量检查 | 既有 + 评审 | 每类错误有独立错误码 + 反例 |
| **M3** | specHash + Activity/Predicate/依赖版本冻结 | 既有 + 评审 | 改动后旧 Run 不受影响 |
| **M4** | **11 个**规范化状态 + 有效转换 | 修正 | 转换有契约测试 |
| **M5** | ActivityAttempt **关联字段**（8 个） | 修正 | 证据本体归已有系统 |
| **M6** | 失败分类可诊断（允许 `UNKNOWN`/`INSUFFICIENT_EVIDENCE`） | 2610.17418 | 能定位阶段+能力+原因 |
| **M7a** | **Mandatory Authorization**（不可优化） | 评审拆分 | 治理负测全绿 |
| **M7b** | **Optional Quality Verification**（风险自适应） | 评审拆分 | 可按风险开关 |
| **M8a** | 计算状态回退 | 评审拆分 | 纯计算节点可回滚 |
| **M8b** | 幂等重试 | 评审拆分 | 幂等键生效 |
| **M8c** | 补偿动作 | 评审拆分 | 补偿策略可执行 |
| **M8d** | 不可逆副作用（禁止自动重试） | 评审拆分 | 自动化测试证明会拒绝 |
| **M9** | A/B 变体（先离线/Shadow） | 2512.19769 | 两版本并行可比较 |
| **M10** | **Workflow Profiles**（Full/Core/Lite） | **评审新增** | 至少两种 profile 可运行 |
| **M11** | **Profile Invariants & Escalation** | **评审新增** | 裁剪后不变量仍全绿 |
| **M12** | **Incremental Migration & Conformance** | **评审新增** | 可切回旧流程不丢工作 |

**共 17 项**（M1–M12，其中 M7/M8 各拆为 2/4 项）。

---

## 12. 明确不做（r1）

| # | 不做 | 理由 |
|---|---|---|
| X1 | Lean4 形式化（首发） | 学习成本 > 首发收益；列 L5 可选层 |
| X2 | 自动生成 workflow | 2026 最热方向，但 v1.0.0 先做「人写 spec」 |
| X3 | 跨宿主 GA 宣称 | 需第二宿主实证 |
| X4 | 替代 claw-gov / claw-eva | 治理与验证权威不是我们的 |
| X5 | 首发实现第二个执行引擎 | spec 引擎无关即可，多 adapter 是后续兼容性验证 |
| X6 | **声称「唯一」或「空白」** | **r1 新增：三篇反例已占据相邻位置** |

---

## 13. 三个我不知道的（r1 更新）

1. **`claw-verify` 仍然无任何信息** — 评审建议预留接口，但不代表其 API 已确认
2. **devclaw v11.9–v11.11 的细节** — 只知道三个非目标去向
3. **我读的是 3 篇新论文的前 5–8 页 + 全文摘要**，不是逐字全文

---

## 14. 给第二轮评审的问题

**第一轮评审的 11 个问题已逐条回应（见回应文档）。r1 提新的 8 个：**

### 14.1 关于 R1（叙事收缩）

**N1.** 我把主张收缩为「可动态裁剪的 workflow 如何保持授权不变量」，并论证三篇反例都假设流程已存在。**这个论证成立吗？还是我仍然高估了差异化？**

**N2.** Auditable Agents 的「五维审计能力」是否已经隐含了 profile 的概念？如果是，我的收缩还不彻底。

### 14.2 关于 R3（Profiles）

**N3.** Full/Core/Lite 三分是否够？还是有更适合 devclaw 的分类维度（如按风险等级、按变更规模）？

**N4.** M11 的「风险升级不得回退」是否过严？实践中可能需要降级（如评估后认为风险被高估）。

### 14.3 关于 R8（A/B/C）

**N5.** B 组（直接用 LangGraph）的实现工作量可能很大。**如果不做 B，还有什么办法证明 claw-workflow 的增量价值？**

**N6.** 「可观察的架构收益」我列了 5 个维度，是否漏了关键维度？

### 14.4 关于整体

**N7.** r1 从初版的 9 项能力扩到 17 项（M1–M12 拆分后）。**这是不是又回到了「范围过宽」的问题？** 是否应该砍掉一部分？

**N8.** 如果只能保留三项能力做出「可演示的最小闭环」，你会选哪三项？

---

## 15. 附录：r1 的改动痕迹

| 初版章节 | r1 状态 |
|---|---|
| §1 论文选择理由 | 保留三篇，**新增** 3 篇反例 + 2 个规范 |
| §2 与计划对比 | 保留，**新增** R10 三层成熟度 |
| §3 能力清单 M1–M9 | **重写为 M1–M12（17 项）** |
| §4 不可照搬 | 保留三节，**强化** 5.2 的措辞（不过度承诺） |
| §5 实施路径 | **改为 G0 + v0.1–v0.3 + v1.0** |
| §6 问题清单 | 保留（已回应），**新增** N1–N8 |
| §7 诚实声明 | 更新（语料 200 篇） |
| §8 文件锚点 | 更新 |
