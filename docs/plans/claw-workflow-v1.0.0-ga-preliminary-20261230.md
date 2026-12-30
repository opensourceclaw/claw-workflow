# claw-workflow v1.0.0-GA 初步计划（基于三篇最佳论文 + 既有 V1.0 计划对比）

**Date**: 2026-12-30
**Status**: **初步计划（pre-GA draft）** — 待 ChatGPT 第三方独立评审后形成 v1.0.0-GA 确认版
**范围**: claw-workflow v1.0.0-GA（**不是** 既有路线的 v0.1.0）
**依据**: 197 篇 workflow 论文（`~/Documents/papers/workflow/`）+ 既有三份路线图 + devclaw v12 纲领

---

## 0. 一句话结论

**既有 V1.0 计划解决「怎么定义 workflow」，但没解决「怎么证明这个定义没做错」。三篇论文正好补上后者。**

| 既有计划已覆盖 | 三篇论文新补 |
|---|---|
| WorkflowSpec / Activity / Transition / Run 状态机（§4.1–4.3） | — |
| 依赖倒置端口（Policy/Evidence/Telemetry） | — |
| 「不造引擎，复用 LangGraph」 | — |
| 版本化 + specHash 钉住 | — |
| **—** | **① 声明式 DSL 的生产级验证（PayPal 2512.19769）** |
| **—** | **② 失败分类学 → 证据需求的映射（2610.17418）** |
| **—** | **③ 有选择地验证哪些节点（Sherlock 2511.00330）** |

---

## 1. 三篇最佳论文的选择理由

从 197 篇里选 3 篇，标准是：**能否直接回答 claw-workflow v1.0.0-GA 的一个未解问题**。

### 论文 1：`2512.19769` — A Declarative Language for Building And Orchestrating LLM-Powered Agent Workflows

**机构**：PayPal ｜ **日期**：2025-11-10

**为什么选它**：

这是**唯一一篇在生产环境验证过声明式 workflow DSL 的论文**——日均百万级交互、60% 开发时间下降、3x 部署速度提升、<100ms 编排开销。

**它直接回答的问题**：claw-workflow 的 `WorkflowSpec` 该长什么样？

**关键设计可借鉴**：

| 它的做法 | 对 claw-workflow 的意义 |
|---|---|
| **spec 与 implementation 分离**，同一 pipeline 跨 Java/Python/Go 执行 | 正是 §4.3 `WorkflowEngineAdapter` 的设计目标，但它有生产数据证明可行 |
| **统一 DSL 表达常见模式**（序列化、过滤、RAG、API 编排） | 可用来检验我们的 `ActivityKind` 分类是否够用 |
| **改 pipeline 只需改 spec，不需重新部署代码** | 直接支撑 §4.1 的「版本固定 + specHash」 |
| **原生支持 A/B 测试多个策略变体** | **既有计划没有这一条**——但 v0.3.0 的「候选工作流试验」需要它 |
| 50 行 DSL 替代 500+ 行命令式代码 | 可作为 v1.0.0 的「表达力」验收基准 |

**它没回答的**：治理、证据、审计。**那正是 claw-workflow 的差异轴。**

### 论文 2：`2610.17418` — Why Agentic Workflows Fail: A Taxonomy Derived from Literature and Empirical Data

**机构**：University of Birmingham ｜ **日期**：2026-10

**为什么选它**：

**397 篇文献 + 1,196 条 GitHub 失败记录**，建了一个**双轴定位矩阵**：横轴是 workflow 阶段，纵轴是 agent 能力。

**它直接回答的问题**：claw-workflow 该记录哪些证据？

**关键发现**：

> literature-derived failures emphasize planning, reasoning, learning, perception, and knowledge-related mechanisms, whereas **GitHub-derived failures concentrate on execution-stage, actuation-related, tool, API, and infrastructure failures.**

> 主导热点是**迭代执行与 actuation**（iterative execution and actuation）。

**对 claw-workflow 的直接含义**：

1. **证据字段应该按「阶段 × 能力」二维设计**，不是平铺一个字段列表；
2. **执行阶段的证据需求最高**（真实失败集中在那里），这正好对应 §4.2 的 `ActivityAttempt` 字段（`traceRef`、`evidenceRefs[]`）；
3. 它提供的失败类型字典，**可以直接作为 v1.0.0 的「证据充分性」验收清单**——每类失败都要能回答「需要什么证据才能诊断」。

**这是最有价值的一条**：既有计划说「记录 evidenceRefs」，但**没说记录什么才算够**。这篇论文给了依据。

### 论文 3：`2511.00330` — Sherlock: Reliable and Efficient Agentic Workflow Execution

**机构**：Microsoft Azure Research + UT Austin ｜ **日期**：2025-11

**为什么选它**：

**不是所有步骤都值得验证。** 它用反事实分析找出「最易错的节点」，只在那些节点挂验证器，其余靠 speculative execution + 后台验证 + 失败回滚。

**数据**：准确率 +18.3%、执行时间 −48.7%、验证成本 −26.0%。

**它直接回答的问题**：claw-workflow 的 `PolicyPort` / 验收点该放在哪里？

**关键设计**：

| 它的做法 | 对 claw-workflow 的意义 |
|---|---|
| **反事实分析定位易错节点** | 可作为 v0.2.0「有界动态路由」的实现参考 |
| **选择性挂验证器**（不是每步都验） | 直接反对「每步都加门禁」的过度设计 |
| **speculative execution + 后台验证** | 给「验证与执行解耦」提供了架构范式 |
| **验证失败回滚到最后一个已验证输出** | 对应 §4.2 的 `RETRY_PENDING` / 回滚语义 |
| 回滚点必须是「已验证」的 | **这是对 §4.2 的强化**：不能回滚到任意假设安全的状态 |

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
| `2606.06523` Lean4Agent | **最接近但风险最高**。用 Lean4 依赖类型做形式化验证，理论上最强（verification-passing workflows 比失败的 +11.94%）。但把 Lean4 引入 v1.0.0 = 团队要学依赖类型语言 + 工具链，**与「v1.0.0 要快」冲突**。建议列为 v2.x 方向。 |
| `2609.27263` GitHub gh-aw 实证 | 很好的实证（1,248 文件/276 仓库），但**发现的是现状问题**（只有 9.4% 提 prompt-injection 防御），不是设计范式。可作为 v1.0.0 的「为什么需要治理」的引用，不作基础。 |
| `2604.05278` Spec Kit Agents | 未见完整评测，证据强度弱于三篇入选者。 |
| `2605.20923` Causal Past Logic | 运行时验证方向对，但偏分布式系统，与 claw-workflow 的单 orchestrator 模型不匹配。 |

---

## 2. 与既有 V1.0 计划的对比

### 2.1 概念层级对齐

既有计划有三层：`v0.1.0 Composition → v0.2.0 Adaptive → v0.3.0 Optimizable`。

**v1.0.0-GA 应当是把这三层全部收口**——即 GA 版 = 既有 v0.3.0 的完成态。

| 既有版本 | 主题 | GA 中的位置 |
|---|---|---|
| v0.1.0 | Composition | **GA 的基线能力**（必须有） |
| v0.2.0 | Adaptive & Reliable | **GA 的可靠性层**（三篇论文的主要落点） |
| v0.3.0 | Evaluated & Optimizable | **GA 的评估层**（PayPal 的 A/B 能力 + 失败分类学的验收清单） |

**⇒ v1.0.0-GA 不是新增第四个版本，而是把 v0.1–v0.3 合并为一次可发布的完整能力。**

### 2.2 三篇论文补进既有计划的哪些位置

| 既有计划的空白 | 论文 | 补什么 |
|---|---|---|
| §4.1 `WorkflowSpec` 字段是「伪 TypeScript，待 ADR 确认」 | **2512.19769** | 给出生产验证过的 DSL 形状参考（ActivityKind 是否需要扩展、limits 该有哪些） |
| §4.2 `ActivityAttempt` 有 `evidenceRefs[]` 但没说「记录什么算够」 | **2610.17418** | 给出「阶段 × 能力」双轴证据矩阵 + 失败类型字典 |
| §4.3 `PolicyPort` 只说「评估政策」，没说「评估点设在哪」 | **2511.00330** | 给出反事实定位法 + 选择性验证策略 |
| §2.1 非目标写「不造引擎」 | **2512.19769** | **强化**：PayPal 证明「声明式 + 多后端适配」可以在不造引擎的前提下做到 |
| 全篇未提「验证成本」 | **2511.00330** | **新增维度**：验证不能无限加，要用反事实找边际收益最高的点 |
| 全篇未提「A/B 测试 workflow 变体」 | **2512.19769** | **新增能力**：v0.3.0 的「候选工作流试验」需要它 |

### 2.3 既有计划需要修正的地方

**① 「不造引擎」的表述要更精确**

既有 §0.2 第 2 条：

> 不造第二个通用执行引擎。先完成 TypeScript 后端选型验证，原则上优先验证 LangGraph JS/TS

**PayPal 的论文说明**：真正的价值不在「用哪个引擎」，而在「**spec 与引擎解耦**」。同一 spec 跨 Java/Python/Go 执行，这才是可移植性。

**修正建议**：把「优先 LangGraph」改为「**引擎可替换，spec 必须跨引擎可移植**」——LangGraph 只是第一个 adapter。

**② 「v0.1.0 允许影子验证启动」的触发条件要重写**

既有 README 说「实现随 WorkClaw v0.2 启动」——**这是死锁**（我在对比摘要里已经指出）。

ADR-0001 也记录过这个死锁，但新定位没解决启动条件。

**修正建议**：v1.0.0-GA 的启动条件应该是「**devclaw 现有 9-stage 能被完整建模且行为等价**」——这是可验证的、不依赖第三方的。

**③ 「跨宿主验证」的判据要保留但降级**

既有路线图：

> 只有第二个实际接入运行闭环的宿主出现后，才能宣称「跨宿主共享内核已被验证」

**这个判据是对的**，但它不该阻塞 v1.0.0-GA。**建议**：GA 可以发布，但 README 必须写明「跨宿主未验证」，不得用「框架」自我描述而暗示已验证多宿主。

---

## 3. v1.0.0-GA 能力清单（三篇论文驱动）

### 3.1 必备能力（Must have）

| # | 能力 | 来源 | 验收判据 |
|---|---|---|---|
| M1 | **WorkflowSpec 声明式定义** | 2512.19769 | 同一 spec 在 ≥2 个 adapter 上产生等价行为 |
| M2 | **编译期校验**（唯一 ID、引用完整、可达性、循环上界） | 既有 §4.1 | 每类错误有独立错误码 + 可执行反例 |
| M3 | **specHash 冻结 + Run 钉住** | 既有 §4.1 | 改动 spec 后旧 Run 不受影响（测试可证） |
| M4 | **Run 状态机完整** | 既有 §4.2 | 9 个状态全部可达，转换有契约测试 |
| M5 | **ActivityAttempt 证据字段** | 2610.17418 | 每条 attempt 含 7 个必填字段；**按「阶段 × 能力」矩阵能定位失败** |
| M6 | **失败分类可诊断** | 2610.17418 | 给定一次失败，能从证据回答「哪个阶段、哪类能力、什么失败类型」 |
| M7 | **选择性验证点** | 2511.00330 | 能标出「高风险节点」并只在那里挂 PolicyPort（不是每步都挂） |
| M8 | **验证失败可回滚** | 2511.00330 | 回滚目标必须是「已验证」状态，不能是任意状态 |
| M9 | **A/B 变体支持** | 2512.19769 | 同一 spec 的两个版本可并行运行并比较指标 |

### 3.2 明确不做（v1.0.0-GA 不做）

| # | 不做 | 理由 |
|---|---|---|
| X1 | 形式化验证（Lean4） | 学习成本 > v1.0.0 收益；列 v2.x |
| X2 | 自动生成 workflow | 2026 年最热方向（72 篇），但 v1.0.0 先做「人写 spec，机器执行」 |
| X3 | 跨宿主 GA 宣称 | 需第二宿主实证 |
| X4 | 替代 claw-gov | 治理权威留在 claw-gov |
| X5 | 实现第二个执行引擎 | 一个 adapter 够；多 adapter 是兼容性验证，不是功能 |

---

## 4. 三篇论文的「不可直接照搬」之处

**这一节很重要——论文是参考，不是处方。**

### 4.1 PayPal DSL 不能直接照搬

**它的前提**：e-commerce 场景，常见模式高度重复（序列化、过滤、RAG、API 编排），所以统一 DSL 收益巨大。

**claw-workflow 的前提不同**：devclaw 的 9 stage / 27 substage 是**高度异构**的——每个 stage 的证据需求、门禁语义、角色都不同。

**⇒ 不能假设「50 行 DSL 替代 500 行代码」在 devclaw 场景成立。** 需要先做一次「devclaw 9-stage 用 DSL 表达的试写」，测量表达力够不够。

**这应该是 v1.0.0 的第一个实验，不是最后一个。**

### 4.2 失败分类学的数据偏差

**它自己承认**：

> These source-specific observations, **which may also reflect reporting and observability differences**

文献失败偏 planning/reasoning，GitHub 失败偏 execution/tool——**这可能是因为 GitHub 上能看到 execution 失败，而 planning 失败不留下痕迹**。

**⇒ 不能简单结论「执行阶段最容易失败」**。可能是「执行阶段失败最容易被观测到」。

**对 claw-workflow 的含义**：**证据设计要能捕捉「不留痕迹的失败」**——不能只记录「工具调用失败」，还要记录「计划本身是否合理」。

**这反而强化了 claw-workflow 的必要性**：如果只有 GitHub 那种「执行日志」，planning 类失败永远不可见。

### 4.3 Sherlock 的成本模型不适用

**它的场景**：单一 benchmark，验证器可选（self-reflection / debate / LLM-as-judge）。

**claw-workflow 的场景**：验证 = 门禁（PolicyPort），**门禁不能「选择性跳过」**——合规要求是刚性的。

**⇒ 可借鉴的是「反事实定位高风险节点」，不能借鉴「只在便宜的地方验证」**。

具体说：Sherlock 说「验证太贵就少验」，claw-workflow 的立场应该是「**验证成本是设计约束，但不能因成本放弃合规**」。可以在高风险节点用贵的验证、低风险节点用便宜的，但不能不验。

---

## 5. 实施路径（v1.0.0-GA）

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

**出口**：两个 spec 版本能并行跑并比较；过程指标与结果指标双列（对齐 devclaw 的十连跑口径）。

**总计**：约 18–24 周（不含阶段 0）。

---

## 6. 给 ChatGPT 第三方评审的具体问题

**这一节是给评审者的，请逐条回答。**

### 6.1 论文选择

1. 从 197 篇里选这三篇（2512.19769 / 2610.17418 / 2511.00330）是否最优？
2. **我排除 Lean4Agent（2606.06523）的理由是「学习成本 > v1.0.0 收益」——这个判断对吗？** 有没有更低成本的「形式化」路径被漏掉？
3. 有没有我漏掉的论文，能同时覆盖「spec 定义 + 可靠性 + 治理」？

### 6.2 计划结构

4. 把 v0.1–v0.3 合并为 v1.0.0-GA 是否合理？还是应该保持分版本发布？
5. 阶段 0.1 的「devclaw 9-stage DSL 试写」作为第一个实验，是否够早？还是应该在写任何代码前做？
6. 18–24 周的估算是否现实？（需要说明：这是单人或小团队估算）

### 6.3 风险

7. **我判断「PayPal 的 50 行替代 500 行在 devclaw 场景不成立」——这个判断对吗？**
8. **失败分类学的观测偏差（4.2 节）——我的解读「证据要能捕捉不留痕迹的失败」是否过度推论？**
9. **Sherlock 的「选择性验证」与合规刚性之间的张力（4.3 节）——我主张「可以选贵的/便宜的，但不能不验」，这个折中成立吗？**

### 6.4 与 devclaw v12 的关系

10. claw-workflow v1.0.0-GA 与 devclaw v12 的时间线如何对齐？
    **实测到的 v11 剩余路线**（`docs/plan/iteration-planning-v11.8.0.md:64-65`）：
    - v11.9.0 ← EVP 本体 + WI-26（需重新提案）
    - v11.10.0 ← Adversarial Benchmark
    - v11.11.0 ← Harness Adapter
    ⇒ **不止两个版本，是三个**。而 Peter 说 v12 在 2027-01 启动，v12 前要完成 L3。
    **问题**：v11.9–v11.11 三个版本 + L3 里程碑，能否在 2027-01 前完成？如果不能，v12 与 claw-workflow v1.0.0-GA 是并行还是有先后？
11. **v12 的 L4 目标是否需要 claw-workflow 达到某个能力门槛？** 如果需要，是哪个？

---

## 7. 我不知道的（诚实声明）

1. **`claw-verify` 完全没有信息**——Peter 提到它是 v12 三个核心组件之一，但本机无仓库、无计划。本计划不涉及它。
2. **devclaw v11.9.0 / v11.10.0 / v11.11.0 的具体内容**——从 `iteration-planning-v11.8.0.md:64-65` 只看到三个非目标去向（EVP / Adversarial Benchmark / Harness Adapter），细节不明。这影响 v1.0.0-GA 能与哪些能力并行开发。
3. **团队规模与可用工时**——18–24 周的估算假设 1–2 人全职。
4. **197 篇论文我只读了 6 篇全文摘要**——其余靠 2026-10-26 的既有导读（Friday 整理）。**可能漏掉重要论文。**

---

## 8. 文件锚点

| 内容 | 路径 |
|---|---|
| 既有 v0.1→v0.3 路线图 | `~/workspace/osprojects/claw-workflow/docs/roadmaps/2026-10-26-claw-workflow-v0.1.0-to-v0.3.0-architecture-roadmap.md` |
| 既有 V1.0 启动计划书 | `~/workspace/osprojects/claw-workflow/docs/roadmaps/claw-workflow-独立开源项目启动计划书-V1.0.md` |
| ADR-0001 重定位 | `~/workspace/osprojects/claw-workflow/docs/adr/0001-workflow-repositioning.md` |
| 197 篇论文导读 | `~/Documents/papers/workflow/agentic-workflow-摘要与趋势-2026-10-26.md` |
| 论文 1 | `~/Documents/papers/workflow/2025/2512.19769-A Declarative Language for Building And Orchestrating LLM-Powered Agent Workflows.pdf` |
| 论文 2 | `~/Documents/papers/workflow/2026/2610.17418-Why Agentic Workflows Fail A Taxonomy Derived from Literature and Empirical Data.pdf` |
| 论文 3 | `~/Documents/papers/workflow/2025/2511.00330-Sherlock Reliable and Efficient Agentic Workflow Execution.pdf` |
| devclaw v12 纲领 | `~/workspace/osprojects/devclaw/docs/roadmaps/v12-plan/devclaw-v12-core-positioning.md` |
