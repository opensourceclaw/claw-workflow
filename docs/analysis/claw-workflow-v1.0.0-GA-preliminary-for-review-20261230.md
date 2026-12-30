# claw-workflow v1.0.0-GA 初步计划（送第三方评审版）

> **请评审者注意**：本文是一份**初步计划（pre-GA draft）**，不是已批准的实现规格。作者已自行列出 §7「我不知道的」和 §6「请评审者回答的 11 个问题」。请**优先质疑，而非确认**。

- **日期**：2026-12-30
- **状态**：待第三方独立评审后形成 v1.0.0-GA 确认版
- **范围**：claw-workflow v1.0.0-GA
- **语料基础**：197 篇 agentic workflow 论文（2024:17 / 2025:14 / 2026:166）

---

## 0. 一句话结论

**既有 V1.0 计划解决「怎么定义 workflow」，但没解决「怎么证明这个定义没做错」。三篇论文正好补上后者。**

| 既有计划已覆盖 | 三篇论文新补 |
|---|---|
| WorkflowSpec / Activity / Transition / Run 状态机 | — |
| 依赖倒置端口（Policy/Evidence/Telemetry） | — |
| 「不造引擎，复用 LangGraph」 | — |
| 版本化 + specHash 钉住 | — |
| **—** | **① 声明式 DSL 的生产级验证（PayPal）** |
| **—** | **② 失败分类学 → 证据需求的映射（Birmingham）** |
| **—** | **③ 有选择地验证哪些节点（Microsoft Azure）** |

---

## 1. 项目背景（给不熟悉上下文的评审者）

### 1.1 claw-workflow 是什么

**Composable Agentic Workflow Framework for Autonomous Agents**
面向自主 Agent 的可组合工作流定义与执行控制框架

**核心主张**：

> Flow orchestrates. Decision recommends. Governance authorizes. Runtime executes. Evidence verifies.

**职责**：版本化 `WorkflowSpec` / `Activity` / `Transition` / `SubWorkflow` / `WorkflowRun` + 运行控制契约。

**明确不做**：

- 不造第二个执行引擎（v0.1.0 最多一个后端，首选 LangGraph JS/TS）
- 不复制 `claw-gov` 的治理权威
- 不复制 `claw-graph` / `claw-obs` / `claw-eva` / Run Ledger

### 1.2 它要解决的现实问题

**devclaw 当前的 9-stage / 27-substage 流程是硬编码单值链**（`nextSubStage`）。

实测证据（2026-12-10 审计）：

> 声明的 stage 比系统能履约的多 **44%**；DEPLOY/OPERATE/OBSERVE 目录从未创建。

**硬编码单值 `nextSubStage` 链无法表达「按任务形态选路径」**——rework/not-applicable/triage 等动态语义无处安放。

### 1.3 项目负责人的原始提案（2026-12-18）

> 目前 devclaw 9 stages 是一套比较全面和严格的体系化流程，对于迭代较大的里程碑版本，例如 V10、V11 和后面的 V12 等比较合适，但是过程中的 bug 修复、小功能增量开发或特定功能分支，是否该流程过重？由于现在流程控制是硬代码实现，后续如果我们在 V12 引入 claw-workflow 后将流程能力升级为动态可调整，例如大里程碑版本走 9 stages 全流程，bug 修复、增量开发走简化流程，并让 claw-decision 组件来进行决策和判断，是否会让这个 devclaw 变得更加灵活、智能和可扩展。

### 1.4 既有路线图的三个版本

| 版本 | 主题 | 新增能力 | 发布判据 |
|---|---|---|---|
| **v0.1.0** | Workflow Composition | 定义/校验、活动注册、依赖与条件分支、子流程、运行生命周期、单执行后端、治理/证据接入 | 与既有业务行为和治理约束**等价** |
| **v0.2.0** | Adaptive & Reliable | 有界动态路由/重规划、暂停/恢复契约、重试/补偿约束、变更审计、失败分类、可观测性 | 可控制、可回滚，失败与恢复不破坏政策和证据一致性 |
| **v0.3.0** | Evaluated & Optimizable | 工作流版本评估、过程+结果双轨度量、候选工作流试验与晋升、跨宿主模板复用 | 优化收益有对照证据；跨宿主未验证则不得标注 GA |

**本计划提议**：v1.0.0-GA = 把 v0.1.0–v0.3.0 三层合并为一次可发布的完整能力，**不是新增第四个版本**。

---

## 2. 三篇最佳论文的选择理由

从 197 篇里选 3 篇，标准是：**能否直接回答 claw-workflow v1.0.0-GA 的一个未解问题**。

### 论文 1：`2512.19769` — A Declarative Language for Building And Orchestrating LLM-Powered Agent Workflows

**机构**：PayPal ｜ **日期**：2025-11-10

**摘要要点**：

> Building deployment-ready LLM agents requires complex orchestration of tools, data sources, and control flow logic, yet existing systems tightly couple agent logic to specific programming languages and deployment models. We present a declarative system that **separates agent workflow specification from implementation**, enabling the same pipeline definition to execute across multiple backend languages (Java, Python, Go) and deployment environments.
>
> Our key insight is that most agent workflows consist of common patterns—data serialization, filtering, RAG retrieval, API orchestration—that can be expressed through a unified DSL rather than imperative code.
>
> Results demonstrate **60% reduction in development time**, and **3x improvement in deployment velocity**. The language's declarative approach enables non-engineers to modify agent behaviors safely, while maintaining **sub-100ms orchestration overhead**.
>
> Complex workflows ... can be expressed in **under 50 lines of DSL compared to 500+ lines of imperative code**.

**为什么选它**：

这是**唯一一篇在生产环境验证过声明式 workflow DSL 的论文**——日均百万级交互。

**它直接回答**：claw-workflow 的 `WorkflowSpec` 该长什么样？

**关键设计可借鉴**：

| 它的做法 | 对 claw-workflow 的意义 |
|---|---|
| spec 与 implementation 分离，同一 pipeline 跨 Java/Python/Go | 正是我们 `WorkflowEngineAdapter` 的设计目标，但它有生产数据证明可行 |
| 统一 DSL 表达常见模式 | 可用来检验我们的 `ActivityKind` 分类是否够用 |
| 改 pipeline 只需改 spec，不需重新部署代码 | 直接支撑「版本固定 + specHash」 |
| **原生支持 A/B 测试多个策略变体** | **既有计划没有这一条**——但 v0.3.0 的「候选工作流试验」需要它 |
| 50 行 DSL 替代 500+ 行命令式代码 | 可作为 v1.0.0 的「表达力」验收基准 |

**它没回答的**：治理、证据、审计。**那正是 claw-workflow 的差异轴。**

### 论文 2：`2610.17418` — Why Agentic Workflows Fail: A Taxonomy Derived from Literature and Empirical Data

**机构**：University of Birmingham ｜ **日期**：2026-10

**摘要要点**：

> Agentic workflows combine large language models with planning, memory, tools, execution environments, and iterative feedback. Their failures are difficult to diagnose because **the same user-visible symptom may originate from model behavior, workflow orchestration, external tools, infrastructure, or their interaction**.
>
> This paper presents a **source-aware taxonomy** of agentic workflow failures ... The taxonomy combines source attribution with three empirical dimensions: a concrete failure-type dictionary, **workflow-stage localization**, and **agent-capability localization**. Its central structure is a **two-axis localization matrix**: workflow stages form the horizontal process axis and agent capabilities form the vertical functional axis.
>
> Analysis of **397 literature-derived and 1,196 GitHub-derived failure records** ... shows that literature-derived failures emphasize planning, reasoning, learning, perception, and knowledge-related mechanisms, whereas **GitHub-derived failures concentrate on execution-stage, actuation-related, tool, API, and infrastructure failures**. The dominant hotspot in the collected GitHub evidence is **iterative execution and actuation**.
>
> These source-specific observations, **which may also reflect reporting and observability differences**, indicate that agentic workflow reliability should be treated as a **systems problem rather than only a model-output problem**.

**为什么选它**：

**397 篇文献 + 1,196 条 GitHub 失败记录**，建了一个双轴定位矩阵。

**它直接回答**：claw-workflow 该记录哪些证据？

**对 claw-workflow 的直接含义**：

1. **证据字段应该按「阶段 × 能力」二维设计**，不是平铺一个字段列表；
2. **执行阶段的证据需求最高**（真实失败集中在那里），正好对应 `ActivityAttempt` 字段（`traceRef`、`evidenceRefs[]`）；
3. 它提供的失败类型字典，**可以直接作为 v1.0.0 的「证据充分性」验收清单**。

**这是最有价值的一条**：既有计划说「记录 `evidenceRefs`」，但**没说记录什么才算够**。这篇论文给了依据。

### 论文 3：`2511.00330` — Sherlock: Reliable and Efficient Agentic Workflow Execution

**机构**：Microsoft Azure Research + UT Austin ｜ **日期**：2025-11

**摘要要点**：

> Agentic workflows ... are increasingly replacing traditional applications. However, such workflows are **inherently error-prone: incorrect or partially correct output at one step can propagate or even amplify** through subsequent stages.
>
> Recent work proposes integrating verifiers that validate LLM output or actions ... Yet, **verifying every step introduces significant latency and cost overheads**. In this work, we seek to answer three key questions: **which nodes in a workflow are most error-prone** and thus deserve costly verification, **how to select the most appropriate verifier** for each node, and **how to use verification with minimal impact to latency**?
>
> Our solution, Sherlock, addresses these using **counterfactual analysis** on agentic workflows to identify error-prone nodes and **selectively attaching cost-optimal verifiers only where necessary**. At runtime, Sherlock **speculatively executes downstream tasks** to reduce latency overhead, while verification runs in the background. If verification fails, **execution is rolled back to the last verified output**.
>
> Compared to the non-verifying baseline, Sherlock delivers an **18.3% accuracy gain** on average across benchmarks. Sherlock reduces workflow execution time by **up to 48.7%** over non-speculative execution and lowers verification cost by **26.0%**.

**为什么选它**：

**不是所有步骤都值得验证。** 它用反事实分析找出「最易错的节点」，只在那些节点挂验证器。

**它直接回答**：claw-workflow 的 `PolicyPort` / 验收点该放在哪里？

**关键设计**：

| 它的做法 | 对 claw-workflow 的意义 |
|---|---|
| 反事实分析定位易错节点 | 可作为 v0.2.0「有界动态路由」的实现参考 |
| **选择性挂验证器**（不是每步都验） | 直接反对「每步都加门禁」的过度设计 |
| speculative execution + 后台验证 | 给「验证与执行解耦」提供架构范式 |
| 验证失败回滚到**最后一个已验证输出** | 强化 `RETRY_PENDING` / 回滚语义：不能回滚到任意假设安全的状态 |

**它没回答的**：治理授权（它是性能/正确性视角，不是合规视角）。

### 三篇的互补关系

```
2512.19769 (PayPal)     →  Spec 该怎么写、能不能跨后端
2610.17418 (Birmingham) →  会怎么失败、该留什么证据
2511.00330 (MSR)        →  哪里该验、验证太贵怎么办
```

**三者无重叠，各答一个独立问题。**

### 我排除了什么（以及为什么）

| 论文 | 排除理由 |
|---|---|
| `2606.06523` Lean4Agent | **最接近但风险最高**。用 Lean4 依赖类型做形式化验证。实验显示 verification-passing workflows 比失败的 **+11.94%**，LeanEvolve 再提升 SWE 性能 7.47%。**理论最强**。但把 Lean4 引入 v1.0.0 = 团队要学依赖类型语言 + 工具链，**与「v1.0.0 要快」冲突**。建议列为 v2.x 方向。 |
| `2609.27263` GitHub gh-aw 实证 | 很好的实证（1,248 文件 / 276 仓库 / 20,841 commit 事件），但**发现的是现状问题**（只有 9.4% 提 prompt-injection 防御），不是设计范式。可作为「为什么需要治理」的引用，不作基础。 |
| `2604.05278` Spec Kit Agents | 未见完整评测，证据强度弱于三篇入选者。 |
| `2605.20923` Causal Past Logic | 运行时验证方向对，但偏分布式系统，与 claw-workflow 的单 orchestrator 模型不匹配。 |

---

## 3. 与既有 V1.0 计划的对比

### 3.1 概念层级对齐

| 既有版本 | 主题 | GA 中的位置 |
|---|---|---|
| v0.1.0 | Composition | **GA 的基线能力**（必须有） |
| v0.2.0 | Adaptive & Reliable | **GA 的可靠性层**（三篇论文的主要落点） |
| v0.3.0 | Evaluated & Optimizable | **GA 的评估层**（PayPal 的 A/B 能力 + 失败分类学的验收清单） |

**⇒ v1.0.0-GA 不是新增第四个版本，而是把 v0.1–v0.3 合并为一次可发布的完整能力。**

### 3.2 三篇论文补进既有计划的哪些位置

| 既有计划的空白 | 论文 | 补什么 |
|---|---|---|
| `WorkflowSpec` 字段是「伪 TypeScript，待 ADR 确认」 | **2512.19769** | 生产验证过的 DSL 形状参考 |
| `ActivityAttempt` 有 `evidenceRefs[]` 但没说「记录什么算够」 | **2610.17418** | 「阶段 × 能力」双轴证据矩阵 + 失败类型字典 |
| `PolicyPort` 只说「评估政策」，没说「评估点设在哪」 | **2511.00330** | 反事实定位法 + 选择性验证策略 |
| 非目标写「不造引擎」 | **2512.19769** | **强化**：PayPal 证明「声明式 + 多后端适配」可以在不造引擎的前提下做到 |
| 全篇未提「验证成本」 | **2511.00330** | **新增维度**：验证不能无限加 |
| 全篇未提「A/B 测试 workflow 变体」 | **2512.19769** | **新增能力**：v0.3.0 的「候选工作流试验」需要它 |

### 3.3 既有计划需要修正的地方

**① 「不造引擎」的表述要更精确**

既有计划：

> 不造第二个通用执行引擎。先完成 TypeScript 后端选型验证，原则上优先验证 LangGraph JS/TS

**PayPal 论文说明**：真正的价值不在「用哪个引擎」，而在「**spec 与引擎解耦**」。

**修正建议**：把「优先 LangGraph」改为「**引擎可替换，spec 必须跨引擎可移植**」。

**② 「启动条件」的死锁要解开**

既有 README：

> 实现随 WorkClaw v0.2 启动

而 ADR-0001 记录：

> 价值依赖第二个消费方，而第二消费方依赖 claw-flow 成熟，**形成死锁**

**⇒ 新定位解决了「做什么」，但没解决「何时启动」。**

**修正建议**：启动条件改为「**devclaw 现有 9-stage 能被完整建模且行为等价**」——可验证、不依赖第三方。

**③ 「跨宿主验证」判据保留但降级**

既有路线图：

> 只有第二个实际接入运行闭环的宿主出现后，才能宣称「跨宿主共享内核已被验证」

**这个判据是对的**，但不该阻塞 v1.0.0-GA。**建议**：GA 可发布，但 README 必须写明「跨宿主未验证」。

---

## 4. v1.0.0-GA 能力清单

### 4.1 必备能力（Must have）

| # | 能力 | 来源 | 验收判据 |
|---|---|---|---|
| M1 | **WorkflowSpec 声明式定义** | 2512.19769 | 同一 spec 在 ≥2 个 adapter 上产生等价行为 |
| M2 | **编译期校验**（唯一 ID、引用完整、可达性、循环上界） | 既有计划 | 每类错误有独立错误码 + 可执行反例 |
| M3 | **specHash 冻结 + Run 钉住** | 既有计划 | 改动 spec 后旧 Run 不受影响 |
| M4 | **Run 状态机完整** | 既有计划 | 9 个状态全部可达，转换有契约测试 |
| M5 | **ActivityAttempt 证据字段** | 2610.17418 | 每条 attempt 含 7 个必填字段；按「阶段 × 能力」矩阵能定位失败 |
| M6 | **失败分类可诊断** | 2610.17418 | 给定一次失败，能从证据回答「哪个阶段、哪类能力、什么失败类型」 |
| M7 | **选择性验证点** | 2511.00330 | 能标出「高风险节点」并只在那里挂 PolicyPort |
| M8 | **验证失败可回滚** | 2511.00330 | 回滚目标必须是「已验证」状态 |
| M9 | **A/B 变体支持** | 2512.19769 | 同一 spec 的两个版本可并行运行并比较指标 |

### 4.2 明确不做（v1.0.0-GA 不做）

| # | 不做 | 理由 |
|---|---|---|
| X1 | 形式化验证（Lean4） | 学习成本 > v1.0.0 收益；列 v2.x |
| X2 | 自动生成 workflow | 2026 最热方向（72 篇），但 v1.0.0 先做「人写 spec，机器执行」 |
| X3 | 跨宿主 GA 宣称 | 需第二宿主实证 |
| X4 | 替代 claw-gov | 治理权威留在 claw-gov |
| X5 | 实现第二个执行引擎 | 一个 adapter 够；多 adapter 是兼容性验证，不是功能 |

---

## 5. 三篇论文的「不可直接照搬」之处

**这一节是本文最重要的部分——论文是参考，不是处方。**

### 5.1 PayPal DSL 不能直接照搬

**它的前提**：e-commerce 场景，常见模式高度重复（序列化、过滤、RAG、API 编排），所以统一 DSL 收益巨大。

**claw-workflow 的前提不同**：devclaw 的 9 stage / 27 substage 是**高度异构**的——每个 stage 的证据需求、门禁语义、角色都不同。

**⇒ 不能假设「50 行 DSL 替代 500 行代码」在 devclaw 场景成立。** 需要先做一次「devclaw 9-stage 用 DSL 表达的试写」，测量表达力够不够。

**这应该是 v1.0.0 的第一个实验，不是最后一个。**

### 5.2 失败分类学的数据偏差

**它自己承认**：

> These source-specific observations, **which may also reflect reporting and observability differences**

文献失败偏 planning/reasoning，GitHub 失败偏 execution/tool——**这可能是因为 GitHub 上能看到 execution 失败，而 planning 失败不留下痕迹**。

**⇒ 不能简单结论「执行阶段最容易失败」**。可能是「执行阶段失败最容易被观测到」。

**对 claw-workflow 的含义**：**证据设计要能捕捉「不留痕迹的失败」**——不能只记录「工具调用失败」，还要记录「计划本身是否合理」。

**这反而强化了 claw-workflow 的必要性**：如果只有 GitHub 那种「执行日志」，planning 类失败永远不可见。

### 5.3 Sherlock 的成本模型不适用

**它的场景**：单一 benchmark，验证器可选（self-reflection / debate / LLM-as-judge）。

**claw-workflow 的场景**：验证 = 门禁（PolicyPort），**门禁不能「选择性跳过」**——合规要求是刚性的。

**⇒ 可借鉴的是「反事实定位高风险节点」，不能借鉴「只在便宜的地方验证」**。

具体说：Sherlock 说「验证太贵就少验」，claw-workflow 的立场应该是「**验证成本是设计约束，但不能因成本放弃合规**」。可以在高风险节点用贵的验证、低风险节点用便宜的，**但不能不验**。

---

## 6. 实施路径（v1.0.0-GA）

### 阶段 0：启动前置（2 周）

| # | 事 | 产出 |
|---|---|---|
| 0.1 | **devclaw 9-stage DSL 试写** | 用 2512.19769 的风格写一遍现有流程，测表达力缺口 |
| 0.2 | **证据矩阵草案** | 按 2610.17418 的双轴，列出 devclaw 每个 stage 该记录什么 |
| 0.3 | **ADR-0001 转 ACCEPTED** | 补「启动条件 = devclaw 建模等价」 |

**0.1 是关键**：如果 DSL 表达不了 devclaw 的复杂性，整个 v1.0.0 的形态要重新考虑。

### 阶段 1：Composition（对应既有 v0.1.0，6-8 周）

M1–M4 + 一个 adapter（LangGraph）。

**出口**：devclaw 9-stage 能被完整建模，行为与现行代码等价。

### 阶段 2：Reliability（对应既有 v0.2.0，6-8 周）

M5–M8。

**出口**：给定一次失败，能从证据定位到「阶段 + 能力 + 失败类型」；验证失败能回滚到已验证状态。

### 阶段 3：Evaluation（对应既有 v0.3.0，4-6 周）

M9 + 指标口径。

**出口**：两个 spec 版本能并行跑并比较；过程指标与结果指标双列。

**总计**：约 18–24 周（不含阶段 0），假设 1–2 人全职。

---

## 7. 请评审者回答的 11 个问题

**请逐条回答。如果某条判断错了，请直接说错在哪。**

### 7.1 论文选择

**Q1.** 从 197 篇里选这三篇（`2512.19769` / `2610.17418` / `2511.00330`）是否最优？

**Q2.** 我排除 Lean4Agent（`2606.06523`）的理由是「学习成本 > v1.0.0 收益」——**这个判断对吗？有没有更低成本的「形式化」路径被漏掉？**

**Q3.** 有没有我漏掉的论文，能同时覆盖「spec 定义 + 可靠性 + 治理」？

### 7.2 计划结构

**Q4.** 把 v0.1–v0.3 合并为 v1.0.0-GA 是否合理？还是应该保持分版本发布？

**Q5.** 阶段 0.1 的「devclaw 9-stage DSL 试写」作为第一个实验，是否够早？还是应该在写任何代码前做？

**Q6.** 18–24 周的估算是否现实？（假设 1–2 人全职）

### 7.3 风险判断

**Q7.** 我判断「PayPal 的 50 行替代 500 行在 devclaw 场景不成立」——**这个判断对吗？**

**Q8.** 失败分类学的观测偏差（§5.2）——我的解读「证据要能捕捉不留痕迹的失败」**是否过度推论？**

**Q9.** Sherlock 的「选择性验证」与合规刚性之间的张力（§5.3）——我主张「可以选贵的/便宜的，但不能不验」，**这个折中成立吗？**

### 7.4 与 devclaw v12 的关系

**Q10.** claw-workflow v1.0.0-GA 与 devclaw v12 的时间线如何对齐？

已知的 v11 剩余路线：

- v11.9.0 ← EVP 本体 + WI-26（需重新提案）
- v11.10.0 ← Adversarial Benchmark
- v11.11.0 ← Harness Adapter

而 devclaw v12 计划 2027-01 启动。

**问题**：v11.9–v11.11 三个版本 + L3 里程碑，能否在 2027-01 前完成？如果不能，v12 与 claw-workflow v1.0.0-GA 是并行还是有先后？

**Q11.** **v12 的 L4 目标是否需要 claw-workflow 达到某个能力门槛？** 如果需要，是哪个？

---

## 8. 我不知道的（诚实声明）

1. **`claw-verify` 完全没有信息** —— 项目负责人提到它是 v12 三个核心组件之一，但本机无仓库、无计划、无定位文档。本计划不涉及它。
2. **devclaw v11.9.0 / v11.10.0 / v11.11.0 的具体内容** —— 只知道三个非目标去向（EVP / Adversarial Benchmark / Harness Adapter），细节不明。
3. **团队规模与可用工时** —— 18–24 周的估算假设 1–2 人全职。
4. **197 篇论文我只读了 6 篇全文摘要** —— 其余靠 2026-10-26 的既有导读（一份由另一个 AI Agent 整理的 196 篇摘要分析）。**可能漏掉重要论文。**

---

## 9. 附：既有 WorkflowSpec 契约草案（供评审参考）

```ts
export type ActivityKind = 'agent' | 'tool' | 'function' | 'subworkflow';
export type RouteKind = 'always' | 'condition';

export interface ActivitySpec {
  id: string;
  kind: ActivityKind;
  uses: string;                     // 注册标识；不嵌入可执行代码
  inputSchemaRef?: string;
  outputSchemaRef?: string;
  timeout?: string;                 // 规范化时长值；由后端验证可用性
  retryPolicyRef?: string;          // 指向获准策略，不内联危险默认重试
  governanceRef?: string;           // 外部政策名/引用，不复制规则
  acceptanceRef?: string;           // 外部验收契约引用
}

export interface TransitionSpec {
  from: string;
  to: string;
  route: RouteKind;
  conditionRef?: string;            // 注册谓词，不允许 YAML 中执行任意 JS
}

export interface WorkflowSpec {
  schemaVersion: '0.1';
  id: string;
  version: string;
  activities: ActivitySpec[];
  transitions: TransitionSpec[];
  entry: string;
  exit: string[];
  limits?: { maxTransitions?: number; maxRunDuration?: string };
}
```

**Run 状态机**：

```text
CREATED → VALIDATED → READY → RUNNING ───────────────→ SUCCEEDED
                              │  │                      ↗
                              │  ├→ WAITING_INPUT ──resume
                              │  ├→ WAITING_APPROVAL ──resume
                              │  ├→ RETRY_PENDING ───retry
                              │  ├→ FAILED
                              │  └→ CANCELLED
                              └→ REJECTED (校验/准入失败)
```

**集成端口**：

```ts
interface ActivityRegistry {
  resolve(activityKey: string): ActivityHandler | undefined;
}
interface PolicyPort {
  evaluate(request: PolicyRequest): Promise<PolicyDecision>;
}
interface EvidencePort {
  publishReference(event: WorkflowLifecycleEvent): Promise<void>;
}
interface TelemetryPort {
  onLifecycle(event: WorkflowLifecycleEvent): void | Promise<void>;
}
interface WorkflowEngineAdapter {
  readonly capabilities: ReadonlySet<string>;
  validate(spec: WorkflowSpec): Promise<ValidationReport>;
  start(spec: WorkflowSpec, input: unknown, opts: RunOptions): Promise<RunHandle>;
  get(runId: string): Promise<WorkflowRunView>;
  signal(runId: string, signal: WorkflowSignal): Promise<void>;
  cancel(runId: string, reason: string): Promise<void>;
}
```

---

## 10. 附：语料统计（供评审判断论文选择是否偏颇）

**197 篇论文的主题分布**（一篇可入多主题，下界口径）：

| 主题 | 2024 | 2025 | 2026 | 总计 |
|---|--:|--:|--:|--:|
| 基准/评估 | 13 | 8 | 125 | 146 |
| 代码/软件工程应用 | 12 | 10 | 104 | 126 |
| 可靠性/容错/安全 | 5 | 7 | **112** | 124 |
| 成本/效率/路由 | 6 | 6 | 103 | 115 |
| 微调/训练 workflow | 9 | 6 | 96 | 111 |
| 多智能体协作/编排 | 8 | 5 | 82 | 95 |
| 自动生成/搜索 workflow | 7 | 10 | 72 | 89 |
| 记忆/状态/上下文 | 7 | 4 | 55 | 66 |
| 领域应用 | 6 | 5 | 49 | 60 |
| 人机协作/交互 | 9 | 3 | 47 | 59 |
| 图/拓扑结构 | 4 | 1 | 46 | 51 |

**一句话读数**：2024 问「workflow 能不能行」，2025 问「怎么搭」，2026 同时在问四个更难的问题——**怎么自动造、怎么跑得省、怎么不出错、怎么证明行**。

**关键空白（本语料的推断）**：扫遍 197 篇，**没有一篇以「过程审计/可信证据链」为主要贡献**。可靠性研究在测失败，评估研究在测效果，「谁在什么权限下做了什么怎么证明」这一格**仍然空着**。

**请评审者验证这个推断**——如果这是错的，claw-workflow 的差异轴定位要重做。

---

**文档结束。**

**请评审者注意**：本文的所有「修正建议」「风险判断」「不可照搬」都是作者主张，不是既定事实。请优先质疑。
