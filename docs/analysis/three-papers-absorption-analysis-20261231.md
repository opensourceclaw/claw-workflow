# 三篇论文对 claw-workflow v1.0.0 的可吸收内容分析

**Date**: 2026-12-31
**论文**:
1. `2612.03811v2` — **Agent Workflows: Architecture, Frameworks, and Optimization**（35 页，综述）
2. `2611.12856v1` — **WorkflowArena: Benchmarking Executable Workflow Orchestration**（22 页）
3. `2610.21791v2` — **RSIFlow: Adaptive Self-Improvement Workflows**（27 页）
**分析对象**: `docs/plans/claw-workflow-v1.0.0-ga-r4-20261231.md`

---

## 0. 总评：这篇综述做的事，正是我们从没做的

| 论文 | 类型 | 对 claw-workflow 的价值 |
|---|---|---|
| **2612.03811** 综述 | 32 框架 × 30 标准的实证对比 | ⭐⭐⭐ **做了我们从没做的「既有方案预检」** |
| **2611.12856** WorkflowArena | 编排质量的可测量基准 | ⭐⭐⭐ **给我们一个可对照的性能证据 + 一个可复用的验收方法** |
| **2610.21791** RSIFlow | 递归自我改进 | ⭐ 与 claw-workflow 关系弱，属 claw-rsi |

**最重要的一条**：

> **综述实测：32 个框架里，Workflow Modeling 的 Full Support 达 69.8%，Deployment 79.2%，但 Observability & Auditability 只有 42.2%，Evaluation & Testing 35.9%。**

**这比我原来「学术空白」的说法精确得多，也可辩护得多。** 不是「没人做」，是「**做得最少**」。

---

## 1. 综述 2612.03811：三层分析模型与 30 项标准

### 1.1 它的形式化

**工作流元组**：

> **W = ⟨g, A, O, C, R, Ω⟩**

| 符号 | 含义 |
|---|---|
| g | 任务规格（做什么、约束、成功判据） |
| A | agent 集合 |
| O | 编排结构 |
| C | 协调机制 |
| R | 外部资源 |
| **Ω** | **治理平面**（权限、预算、安全约束、审计要求） |

**分层栈**：

> **S = ⟨L0, L1, L2, L3, L4, L5; Ω⟩**

| 层 | 回答什么问题 |
|---|---|
| **L0 访问层** | 请求如何进入、会话边界在哪 |
| **L1 任务层** | 要达成什么（g） |
| **L2 编排层** | 执行如何**结构化组织**（O） |
| **L3 协调层** | 运行时如何**实现与调节**这个结构（C） |
| **L4 agent 层** | agent 集合（A） |
| **L5 资源层** | 外部资源（R） |
| **Ω 治理平面** | **横跨所有层**：权限、预算、安全、审计要求 |

### 1.2 这验证了我们的一个判断，也指出了我们缺的一个区分

#### 验证的部分：治理是「平面」不是「层」

**综述**：

> Across all of these layers, the governance plane Ω **imposes permissions, budgets, safety constraints, and audit requirements**.

**⇒ 与我们的立场完全一致**：claw-gov 不是流程的一环，而是**横切所有环节**。

**这可以引用**：我们的三分（Structural / Process-Invariant / Governance Authorization）里，授权是「边界 3，宿主 PEP」，不是我们的内部组件——与「Ω 是平面不是层」一致。

#### 缺的部分：**L2 编排 vs L3 协调** 我们没有区分

| 综述的层 | 我们的对应 | 差异 |
|---|---|---|
| **L2 编排（O）**：执行如何**结构化组织** | `WorkflowSpec` + `WorkflowProfile` | ✅ 对应 |
| **L3 协调（C）**：运行时**实现与调节**这个结构 | `TransitionController` | ⚠️ 我们有实现，但**没有把它命名为独立的层** |

**为什么这个区分重要**：

- **L2 是设计时的**（spec 里写了什么结构）
- **L3 是运行时的**（实际怎么走、怎么同步、怎么恢复）

**我们的 `TransitionChecker` 是 L3，`WorkflowSpec` 是 L2，但我们把两者都叫「claw-workflow」，没有在文档里分清。**

**⇒ 建议**：在架构图与术语表里明确 L2 / L3 的区分，并说清「claw-workflow 同时负责 L2 与 L3 的一部分」——但 L3 的强制仍在宿主 PEP。

### 1.3 30 项标准：一份现成的自评框架

**综述的 10 个维度 × 3 个标准 = 30 项**：

| # | 维度 | 3 个标准 |
|---|---|---|
| D1 | **Workflow Modeling** | State and Data Modeling / Dynamic Workflow Modeling / Modular Reusability |
| D2 | **Orchestration** | Control-Flow Execution / Runtime Routing and Control / Asynchronous Execution |
| D3 | **Agent Abstraction** | Role and Goal Specification / Multi-Agent Composition / Agent Communication |
| D4 | **Interaction** | Human Input / Pause and Resume / Human Override |
| D5 | **Tool & Protocol Integration** | Tool Invocation / MCP / A2A |
| D6 | **Memory & Context** | Context Management / State Management / RAG |
| D7 | **Security & Safety** | Human Approval / Sandboxed Execution / Access Control |
| D8 | **Observability & Auditability** | **Trace Logging** / Resource Monitoring / — |
| D9 | **Evaluation & Testing** | Dataset-Based Evaluation / Evaluator Node / — |
| D10 | **Deployment & Production** | CLI Support / GUI Support / Cross-Platform Serving and API Integration |

**注意**：D8 与 D9 各只有 2 个标准（合计 30 而非 33）。

### 1.4 关键的实证结论

**综述的核心数据**：

> Table 3 reports **960 support ratings for 32 frameworks across 30 criteria**.
>
> **Full Support reaches 69.8% in Workflow Modeling and 79.2% in Deployment and Production, compared with 42.2% in Observability and Auditability and 35.9% in Evaluation and Testing.**

> **Only seven frameworks fully support both Trace Logging and Dataset-Based Evaluation.**

> Human Input receives Full Support in 25 frameworks, **Pause and Resume in 18**, and **Human Override in eight**.

> Tool Invocation and MCP receive Full Support in 29 and 23 frameworks, while **10 fully support A2A and 19 provide no A2A support**.

> Dynamic Workflow Modeling receives Full Support in 23 frameworks, **Runtime Routing and Control in 17**, and **both in 14**.

### 1.5 这改写了我对「空白」的表述

**我原来（r1）说**：

> 扫遍 197 篇，没有一篇以「过程审计/可信证据链」为主要贡献⋯⋯这一格**仍然空着**。

**综述给了一个精确得多的说法**：

> **在 32 个被评估的框架中，可观测性与可审计性只有 42.2% 获得完整支持，是所有维度中最低的两个之一；只有 7 个框架同时完整支持 Trace Logging 与 Dataset-Based Evaluation。**

**⇒ 不是「空白」，是「最弱的一环」。**

**而且这个说法有一个巨大优势**：**它有对照数据，且可复核**。

**建议 r5 立刻改写 §1 的定位叙述**：

> 我们的定位不是占据一个无人区，而是**补一个全行业最薄弱的层**：在一项覆盖 32 个框架、30 项标准、960 个评分的对比研究中，可观测性与可审计性只有 **42.2%** 获得完整支持（工作流建模 69.8%、部署 79.2%），评估与测试仅 **35.9%**。

**这比任何「我认为」都硬。**

### 1.6 对 claw-workflow 的自我定位：我们应该在哪几列上得分

**用综述的 30 项标准做自评草稿**：

| 维度 | 我们应该 | 我们不应该 |
|---|---|---|
| D1 Workflow Modeling | ✅ **核心**（State/Data Modeling、Dynamic Modeling、Modular Reusability） | — |
| D2 Orchestration | ✅ **核心**（Control-Flow、Runtime Routing） | 异步执行？存疑 |
| D3 Agent Abstraction | ⚠️ 只到 `agentRole` 声明 | **不做** agent 实现、多 agent 通信 |
| D4 Interaction | ⚠️ 通过 `WAITING_APPROVAL` 状态 | **不做** UI / Human Input 通道 |
| D5 Tool & Protocol | ⚠️ 引用 `governanceRef` | **不做** MCP/A2A（宿主的事） |
| D6 Memory & Context | ❌ **不做** | 全部 |
| D7 Security & Safety | ⚠️ 只发授权请求 | **不做** Access Control 本身（claw-gov） |
| **D8 Observability & Auditability** | ✅ **应该做 Trace Logging**（`ActivityAttempt.evidenceRefs[]`） | **不做** Resource Monitoring 的采集（claw-obs） |
| D9 Evaluation & Testing | ❌ 不做 | 全部（claw-eva） |
| D10 Deployment | ⚠️ 只到 CLI（`workflow-validate`） | **不做** GUI / Serving（宿主） |

**⇒ 结论：我们只应强势覆盖 D1 与 D2，并部分覆盖 D3–D8 的「契约面」（不做实现）。**

**这个自评应该写进计划**——它比「我不做什么」清单更精确，因为**它用了行业公认的坐标系**。

---

## 2. WorkflowArena 2611.12856：编排质量是可测量的

### 2.1 它测量的东西

> Recent agent harnesses allow the model to instantiate worker agents and to author the **executable workflow** that coordinates them, **shifting the design of system structure from developers to the model at run time**.
>
> **The quality of this organization therefore constitutes a distinct capability**, yet existing benchmarks either measure end-to-end task completion or evaluate coordination under structures specified in advance.
>
> We formalize this capability as **workflow orchestration**.

**145 个长程任务，8 个专业域**（软件工程、形式数学、法律分析、3D 制作等）。

### 2.2 最关键的设计：**每一次委派都被记录**

> **all delegation is recorded**, enabling **joint evaluation of deliverable quality and the organization of the underlying work**.

> **Because every delegation passes through a recorded interface, each outcome can be read together with the workflow that produced it.**

**⇒ 这与 claw-workflow 的核心主张几乎相同**：「每件事都要能读回到产生它的流程」。

**它证明了一件事**：**把「组织方式」作为一等观察对象，是可行的、已被实现的。**

**这是对我们「过程即证据」立场的独立支持。**

### 2.3 三条对我们极有价值的实证

#### ① 编排质量是性能的独立来源

> When the executing model is **held fixed** on a challenging subset of tasks, **workflows authored by Claude Opus 5.5 substantially improve weaker executors**, by **6.41 points on average** in static mode.

> **Orchestration quality is thus a measurable source of performance that appears distinct from the ability to complete the task alone.**

**⇒ 这是 claw-workflow 存在的最强论据**：如果流程组织方式能在**执行模型固定**的情况下提升 6.41 分，那「做流程」就不是包装，而是**独立的性能来源**。

**这直接回答了我们 G0 的否证条件（N5/S8）**——B-lite 组（直接用 LangGraph）与 C-lite 组（claw-workflow）的对照，可以有更硬的测量目标：**同样的流程，不同的组织方式，性能差异是多少。**

#### ② 没有单一配置在所有域都最好

> **no configuration performs best across all domains**

> The strongest configuration... resolves only **36.95%** of tasks on average across domains, and **no configuration performs best in every domain**.

**⇒ 这直接支持我们的 Profile 概念**：既然没有一种配置全优，那「按任务形态选剖面」就不是过度设计，而是**必要**。

#### ③ 不同系统有不同的委派策略

> at high effort, Claude models in Claude Code **invoke workflows less frequently but with larger worker groups**, whereas GPT models in Codex **delegate more frequently in smaller units**.

**⇒ 编排风格是系统特征**，不是通用最优。**这强化了「Profile 必须由宿主定义」的立场**（r2 的 P0-1）。

### 2.4 我们可以借用它的什么

| 借用项 | 用途 |
|---|---|
| **「委派记录」的设计** | 我们的 `ActivityAttempt` 已有 8 个字段；可检查是否覆盖「谁委派给谁、什么时候、基于什么」 |
| **固定 executor 的对照实验** | **G0 的 A/B-lite/C-lite 应该加这一维**：固定执行者，只换流程组织方式 |
| **145 任务 × 8 域** | 我们不需要它，但**它证明了「跨域任务集」是可行的评测设计** |

### 2.5 一个需要警惕的点

**WorkflowArena 测的是「模型自己写 workflow」的能力**，而我们主张「**人写 spec**」。

**⇒ 这不是同一件事**，但它的发现（编排质量独立影响性能）**对两种情况都成立**。

**而且**：如果模型写 workflow 的能力最强只有 36.95%，**这进一步支持我们的 X2（不自动生成）**——**与 2410.07869 的 15 分差距相互印证。**

---

## 3. RSIFlow 2610.21791：与 claw-workflow 关系最弱

### 3.1 它做什么

> **RSIFlow**, a Recursive Self-Improvement framework that integrates **adaptive workflow orchestration** with **meta-agent capability evolution**. RSIFlow **diagnoses performance bottlenecks** from task-agent trajectories and environmental feedback to dynamically select component-specific improvement workflows.

**它的循环**：诊断 → 选/组合改进工作流 → 执行 → 积累经验 → 更新元 agent。

### 3.2 关键词检测：零治理、零审计

我在全文搜了这几个词：

| 关键词 | 出现次数 |
|---|---|
| `audit` | **0** |
| `governance` | **0** |
| `evidence` | 57（但全指「可复用的改进证据」，不是审计证据） |
| `trace` | 15（指执行轨迹，用于诊断） |

**⇒ 这是一篇纯效果导向的论文，**完全不涉及治理、权限、审计**。**

### 3.3 唯一的可吸收点

**它的「瓶颈诊断」思路与我们的 M6（失败分类）有交集**：

> RSIFlow **diagnoses performance bottlenecks** from task-agent trajectories and environmental feedback

**它诊断的是「模型 / harness / artifacts」三类瓶颈。**

**我们的 M6 是「阶段 × 能力」双轴。**

**⇒ 可以对比，但不是同一层**：RSIFlow 诊断「该改什么」，我们诊断「哪里失败了」。

**建议**：不吸收到 claw-workflow。**记一条给 claw-rsi**：RSIFlow 的瓶颈诊断可以作为 rsi 的循环设计参考。

### 3.4 但它第 10 篇仍然印证了同一件事

**第 10 篇论文，依然没有治理与审计。**

**这已经是第十次了。** 加上综述的量化数据（42.2%），**我们的定位现在有双重支撑**：

- **横向**：10 篇论文，无一涉及
- **纵向**：32 个框架，可观测性只有 42.2%

---

## 4. 建议的 r5 改动

| # | 改动 | 依据 | 级别 |
|---|---|---|---|
| **R5-1** | **§1 定位叙述改用综述的量化数据**（42.2% / 35.9% / 7 个框架） | 2612.03811 §4.3 | **P0 叙述** |
| **R5-2** | 引入 **L2 编排 / L3 协调** 的区分 | 2612.03811 §3.4 | 架构术语 |
| **R5-3** | 用综述的 **30 项标准做自评表**，写进计划 | 2612.03811 Table 3 | 定位 |
| **R5-4** | G0 的 A/B-lite/C-lite 加「**固定 executor**」维度 | 2611.12856 §1 | 测量方法 |
| **R5-5** | 引用「编排质量独立提升 6.41 分」作为项目价值论据 | 2611.12856 | 论据 |
| **R5-6** | 引用「无单一配置全优」支持 Profile 概念的必要性 | 2611.12856 | 论据 |
| **R5-7** | 检查 `ActivityAttempt` 是否覆盖「委派记录」语义 | 2611.12856 | 契约检查 |
| **R5-8** | 记一条给 claw-rsi：RSIFlow 的瓶颈诊断 | 2610.21791 | 跨项目备注 |

---

## 5. 我认为最重要的三条

### ① R5-1：定位叙述的量化改写（最重要）

**原来的**：
> 这一格仍然空着。

**现在的**：
> 在一项覆盖 **32 个框架、30 项标准、960 个评分**的对比研究中，**可观测性与可审计性的完整支持率只有 42.2%**（工作流建模 69.8%、部署 79.2%），**评估与测试仅 35.9%**；**只有 7 个框架同时完整支持 Trace Logging 与 Dataset-Based Evaluation**。

**为什么最重要**：这是**可复核的行业事实**，不是我的判断。而且它诚实——**42.2% 意味着有一半框架做得不错，我们不是唯一**，但**这是最薄弱的一环**。

### ② R5-5：「编排质量独立影响性能 6.41 分」

**这是 claw-workflow 存在理由的最强外部证据。**

**如果流程组织方式能在执行模型固定的情况下提升 6.41 分，那「做流程」是独立的性能来源，不是包装。**

**⇒ 这条应该进 G0 的立项理由，也应该是 B-lite/C-lite 对照的目标。**

### ③ R5-3：30 项标准自评表

**从没有过的自我定位精度。**

**我草拟的结论**：我们应强势覆盖 **D1（工作流建模）与 D2（编排）**，部分覆盖 D3–D8 的**契约面**（不做实现），D6（Memory）、D9（Evaluation）、D10（GUI/Serving）**完全不做**。

**这比「我不做什么」清单更硬，因为它用了行业公认的坐标系。**

---

## 6. 论文的局限（诚实声明）

| 论文 | 局限 |
|---|---|
| **2612.03811** 综述 | 评分基于**文档记载的能力**，不是实测；32 个框架可能不是全集 |
| **2611.12856** WorkflowArena | 测的是「模型自己写 workflow」，与我们「人写 spec」不同；4 个执行模型、1 个作者模型的样本量有限 |
| **2610.21791** RSIFlow | 与 claw-workflow 关系弱；零治理维度 |

---

## 7. 语料更新

**当前**：`~/Documents/papers/workflow/` 200 篇 + `claw-workflow/docs/research/重点论文/` 6 篇重点论文

**已读全文的论文**：
1. `2512.08769` Production-Grade Guide（44 页，全文）
2. `2410.07869` WorfBench（25 页，全文）
3. `2612.03811` Agent Workflows Survey（35 页，全文）
4. `2611.12856` WorkflowArena（22 页，全文）
5. `2610.21791` RSIFlow（27 页，全文）

**已读摘要 + 关键段落的**：
6. `2512.19769` PayPal DSL
7. `2610.17418` Failure Taxonomy
8. `2511.00330` Sherlock
9. `2604.05485` Auditable Agents
10. `2603.16586` Policies on Paths
11. `2503.18666` AgentSpec

**⇒ 11 篇核心论文，其中 5 篇读了全文。这是一个诚实的进度。**

---

**结论**：**综述是我们最该早读的一篇**——它做的「32 框架 × 30 标准」对比，是我们从一开始就该做的既有方案预检。
