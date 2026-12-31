# claw-workflow v1.0.0-GA r5 增量说明（第六轮评审用）

> **本文只写 r5 相对 r4 的增量。**
>
> **r5 只有一件真正的事：把项目的定位从「我的判断」换成「可复核的行业数据」。** 其余七项都是它的支撑。
>
> **请重点验证：§1 的量化定位是否成立，以及 §3 的自评表是否诚实。**

---

## 背景（若你是首次接触）

**claw-workflow**：面向自主 Agent 的可组合工作流定义与执行控制框架。

> **Flow orchestrates. Decision recommends. Governance authorizes. Runtime executes. Evidence verifies.**

只负责：`WorkflowSpec` 定义、结构校验、过程不变量、迁移控制、引擎适配。
不负责：决策（`claw-decision`）、治理授权（`claw-gov`）、结果验证（`claw-eva`）、证据本体（Ledger）。

### 问题背景

DevClaw 的 9-stage 流程是**硬编码单值链**（`nextSubStage`），实测「声明的 stage 比系统能履约的多 **44%**」。项目负责人要求：大里程碑走全流程，bug 修复和增量走简化流程。

### 评审历史

| 轮次 | 结论 | 主要问题 |
|---|---|---|
| 第一轮 | Conditional Go | 验证混淆、M1/X5 矛盾、回滚语义、缺 Profile、GA 范围、**学术空白叙事** |
| 第二轮 | Conditional Go | 3 P0 契约 + 4 P1 |
| r2 | 已提交 | Spec/Profile/RunBinding 三分；`UNKNOWN_OUTCOME`；三重边界 |
| r3 | 已提交 | `ActivityKind` → `executor`；`PromptRef`；E6 静态拒绝；18 ERROR + 4 WARNING |
| r4 | 已提交 | WorfBench 实证；可选 `granularity` |
| **r5（本文）** | 待评审 | **量化定位 + 30 项自评 + L2/L3 分层** |

---

## 1. R5-1：定位叙述从「判断」变成「数据」

### 1.1 我之前的三种说法

| 版本 | 说法 | 问题 |
|---|---|---|
| **r1** | 「这一格**仍然空着**」 | **错**。被三篇反例（Auditable Agents / Policies on Paths / AgentSpec）推翻 |
| **r4** | 「在检索的 **200 篇**语料内，没有一篇以过程审计为主要贡献」 | 对，但**弱**——只是「我的语料里没有」，别人无法复核 |

### 1.2 r5 的说法：一组可复核的数据

**来源**：`2612.03811` **Agent Workflows: Architecture, Frameworks, and Optimization**（35 页综述，港科大广州 + 川大 + 东南 + 耶鲁 + 斯坦福 + 港中文）

**数据规模**：

> Table 3 reports **960 support ratings for 32 frameworks across 30 criteria**.

**结论**：

> **Full Support reaches 69.8% in Workflow Modeling and 79.2% in Deployment and Production, compared with 42.2% in Observability and Auditability and 35.9% in Evaluation and Testing.**

> **Only seven frameworks fully support both Trace Logging and Dataset-Based Evaluation.**

| 维度 | 完整支持率 |
|---|---|
| 工作流建模 | **69.8%** |
| 部署与生产 | **79.2%** |
| **可观测性与可审计性** | **42.2%** |
| **评估与测试** | **35.9%** |

### 1.3 为什么这是更好的说法

| 维度 | 「空白」 | 「42.2%」 |
|---|---|---|
| **可复核** | ❌ 无法验证 | ✅ 有对照数据、可查原文 |
| **诚实** | ❌ 暗示没人做 | ✅ **承认一半框架做得不错** |
| **定位** | 「无人区」 | 「**最薄弱的一环**」 |
| **风险** | 说错就被打脸（已被打脸一次） | 数据对就站得住 |

**⇒ 我们的定位不是占据无人区，而是补一个全行业最薄弱的层。**

**42.2% 不是空白——意味着一半框架做得不错。我们不是唯一，但这是最弱的地方。**

### 1.4 另一条更硬的证据：编排质量独立影响性能

**来源**：`2611.12856` **WorkflowArena**（22 页，145 个长程任务，8 个专业域，Navers Lab + Einsia.AI + 清华）

**关键实验**：

> When the executing model is **held fixed** on a challenging subset of tasks, **workflows authored by Claude Opus 5.5 substantially improve weaker executors**, by **6.41 points on average** in the static mode.

> **Orchestration quality is thus a measurable source of performance that appears distinct from the ability to complete the task alone.**

**⇒ 这是 claw-workflow 存在理由的最强外部证据。**

**如果流程组织方式能在执行模型固定的情况下提升 6.41 分，那「做流程」就不是包装，而是独立的性能来源。**

### 1.5 还有两条支持我们设计的发现

**① 没有单一配置在所有域都最好**

> **no configuration performs best across all domains**
>
> The strongest configuration... resolves only **36.95%** of tasks on average.

**⇒ Profile 概念不是过度设计，是必要。**

**② 不同系统有不同委派策略**

> at high effort, Claude models in Claude Code **invoke workflows less frequently but with larger worker groups**, whereas GPT models in Codex **delegate more frequently in smaller units**.

**⇒ 编排风格是系统特征，不是通用最优——强化「Profile 必须由宿主定义」。**

---

## 2. R5-2：L2 编排 vs L3 协调（我们一直混用）

### 2.1 综述的分层

> **S = ⟨L0, L1, L2, L3, L4, L5; Ω⟩**

| 层 | 回答什么 |
|---|---|
| L0 访问层 | 请求如何进入、会话边界 |
| L1 任务层 | 要达成什么 |
| **L2 编排层** | 执行如何**结构化组织** |
| **L3 协调层** | 运行时如何**实现与调节**这个结构 |
| L4 agent 层 | agent 集合 |
| L5 资源层 | 外部资源 |
| **Ω 治理平面** | **横跨所有层** |

### 2.2 映射到我们

| 综述的层 | claw-workflow 的对应 | 强制在谁 |
|---|---|---|
| **L2 编排（O）** | `WorkflowSpec` + `WorkflowProfile` + 静态校验 | claw-workflow |
| **L3 协调（C）** | `TransitionController` + `TransitionChecker` | claw-workflow（检查）+ 引擎（执行） |
| **Ω 治理平面** | 不实现，只发请求 | **claw-gov / 宿主 PEP** |

### 2.3 为什么必须分清

| 原因 | 说明 |
|---|---|
| **责任边界** | 把 L3 笼统叫「workflow」会模糊**宿主的强制点从哪里开始** |
| **可验证性** | L2 可以**完全静态验证**；L3 只能运行时检查 |
| **与三重边界对齐** | 编译期 → L2；运行期 → L3；PEP → Ω |

**⇒ 我们的三重边界与综述的分层是对齐的，只是之前没用同一套术语。**

### 2.4 综述还验证了我们的一个立场

> Across all of these layers, **the governance plane Ω** imposes permissions, budgets, safety constraints, and audit requirements.

**⇒ 治理是「平面」不是「层」——与「claw-gov 横切所有环节」一致。**

---

## 3. R5-3：用 30 项标准做自评

### 3.1 自评表（节选，共 30 项）

| 维度 | 标准 | 我们 |
|---|---|---|
| **D1 Workflow Modeling** | State and Data Modeling | ✅ 完整 |
| | Dynamic Workflow Modeling | ✅ 完整 |
| | Modular Reusability | ✅ 完整 |
| **D2 Orchestration** | Control-Flow Execution | ✅ 完整 |
| | Runtime Routing and Control | ✅ 完整 |
| | Asynchronous Execution | ⚠️ 部分 |
| D3 Agent Abstraction | Role and Goal Specification | ⚠️ 契约面 |
| | Multi-Agent Composition | ❌ 不做 |
| | Agent Communication | ❌ 不做 |
| D4 Interaction | 三项 | ⚠️ 部分 / ❌ |
| D5 Tool & Protocol | 三项 | ⚠️ 契约面 / ❌ |
| D6 Memory & Context | 三项 | ⚠️ 部分 / ❌ |
| D7 Security & Safety | 三项 | ⚠️ 契约面 / ❌ |
| **D8 Observability** | **Trace Logging** | ✅ **应完整（核心价值）** |
| | Resource Monitoring | ❌ 不做（claw-obs） |
| D9 Evaluation | 两项 | ❌ 不做（claw-eva） |
| D10 Deployment | 三项 | ✅ CLI / ❌ GUI / ❌ Serving |

### 3.2 自评总账

| 定位 | 数量 | 占比 |
|---|---|---|
| ✅ **完整支持** | **7** | 23% |
| ⚠️ **部分/契约面** | **9** | 30% |
| ❌ **明确不做** | **14** | **47%** |

### 3.3 这个自评的三个意义

**① 证明我们不是「什么都做一点」**

**47% 明确不做**——这是可辩护的收敛。

**② 证明核心价值是 D1 + D2 + D8 的一部分**

**7 项完整支持里，D1（3）+ D2（2）+ D8（1）+ D10（1）= 6 项集中在建模 + 编排。**

**⇒ 这就是「Flow orchestrates」的准确含义。**

**③ 与综述的短板正好对齐**

综述说 Observability & Auditability 只有 42.2%，**而我们恰好把 D8 的 Trace Logging 作为核心价值之一。**

**注意精确性**：D8 只有两项（Trace Logging / Resource Monitoring），**我们只做第一项**。这比声称「做可观测性」更准确。

### 3.4 一个我可能被质疑的地方

**我们声称 D8 的 Trace Logging 是「应完整」，但 MVP 还没做。**

**⇒ 这是「设计意图」，不是「已实现」。**

**如果评审认为自我评价应只写已实现的，那我们的完整支持是 0 项。** 这是一个需要澄清的口径问题。

---

## 4. R5-4：G0 实验加「固定 executor」维度

### 4.1 WorkflowArena 的方法

**核心是「固定执行者，只换流程组织方式」**——如此才能把「流程的贡献」与「执行者的能力」分开。

### 4.2 加到我们的 A/B-lite/C-lite

| 项 | 要求 |
|---|---|
| **固定什么** | 执行任务的模型（executor） |
| **变什么** | 流程组织方式（原 Harness / 直接 LangGraph / claw-workflow） |
| **测什么** | 同样的 executor + 同样的任务，**不同组织方式下的性能差异** |

**⇒ 这把 A/B-lite/C-lite 从「工程成本对比」升级为「性能贡献对比」。**

### 4.3 但仍然有一个实际问题

**我们的 MVP 是 Shadow 模式（无真实副作用、活动全 mock）。**

**在 mock 环境下，性能差异怎么测？**

**可能的方向**：
- 测 token 消耗
- 测编排开销（毫秒）
- 测「需要改多少东西才能加一个 profile」

**⇒ 但这些都不是 WorkflowArena 那种「任务得分」。**

**这是我们的实验设计与它最大的差距，我在 §7 问了评审。**

---

## 5. R5-5~R5-8 的其余三项

### 5.1 R5-6：「无单一配置全优」支持 Profile 必要性

已并入 §1.5。

### 5.2 R5-7：`ActivityAttempt` 的委派语义

**WorkflowArena 记录每一次委派**，使结果能与产生它的流程一起读。

**我检查了我们的 8 个字段**：

| 现有字段 | 覆盖 |
|---|---|
| `attemptId` / `idempotencyKey` / `actorRef` / `policyDecisionRef` / `inputDigest` / `outputRef` / `traceRef` / `evidenceRefs[]` | 执行者、授权依据、输入输出、证据 |

**缺的**：**「谁委派的」**——`actorRef` 是执行者，不是委派者。

**⇒ 预留可选字段**：

```ts
delegatedBy?: {
  actorRef: string;   // 谁委派的
  at: string;         // 何时
  basisRef: string;   // 依据什么
};
```

**注意**：**v1.0.0 的 MVP 不做多 agent 委派**（自评表 D3 Multi-Agent Composition = 不做）。**所以这是预留，不是必填。**

### 5.3 R5-8：RSIFlow 记给 claw-rsi

**`2610.21791` RSIFlow（27 页，北航 + 智源 + 清华）**

**我在全文搜了**：

| 关键词 | 次数 |
|---|---|
| `audit` | **0** |
| `governance` | **0** |

**⇒ 纯效果导向，与 claw-workflow 关系弱。**

**唯一可吸收**：它的「瓶颈诊断」（模型 / harness / artifacts 三类）可作 **claw-rsi** 的循环设计参考。

**不吸收到 claw-workflow。**

---

## 6. 第十篇印证：11 篇论文里仍无治理

**加上这三篇，共 11 篇核心论文。**

| 论文 | 有治理/审计维度吗 |
|---|---|
| PayPal DSL | ❌ |
| Failure Taxonomy | ❌（诊断失败，不管治理） |
| Sherlock | ❌ |
| Auditable Agents | ✅ **有**（但它是审计框架，不定义流程） |
| Policies on Paths | ✅ **有**（但它是治理形式化，不定义流程） |
| AgentSpec | ✅ **有**（但它是约束 DSL，不定义流程） |
| Production Guide | ❌ |
| WorfBench | ❌ |
| **Survey** | ⚠️ **有评估维度**（D7/D8），但是**评分**不是设计 |
| **WorkflowArena** | ❌（记录委派，但不治理） |
| RSIFlow | ❌ **零次** |

**⇒ 精确的说法**：**有治理/审计概念的论文存在（3 篇），但没有一篇把它们与「流程定义」结合起来。**

**这正是 claw-workflow 的位置**：**定义流程，并让治理与证据在流程被裁剪时仍然成立。**

---

## 7. 需要评审回答的问题

### 7.1 关于自评口径（我认为最重要）

**T1.** 自评表里我说 D8 Trace Logging「应完整」，但 **MVP 还没实现**。**这是「设计意图」还是「虚假宣称」？** 如果评审要求只写已实现，那我们的完整支持是 **0 项**——这个口径该怎么定？

### 7.2 关于量化定位

**T2.** 用「42.2% 最薄弱的一环」替代「空白」，是否足够诚实？**有没有可能这个数据被我过度解读？**（例如：42.2% 是否因为很多框架根本不打算做可观测性，而不是「做不好」？）

**T3.** 综述是「文档记载的能力」评分，**不是实测**。用它做定位依据，风险有多大？

### 7.3 关于实验设计

**T4.** G0 是 Shadow 模式（活动全 mock），**在 mock 环境下如何测「编排质量对性能的贡献」？** WorkflowArena 用的是真实任务得分，我们做不到。有没有替代方案？

### 7.4 关于 L2/L3

**T5.** 引入 L2/L3 的区分，是否只是术语游戏？**它是否真的改变了我们的设计或实现？**

### 7.5 延续未答

**T6.**（原 S7）`UNKNOWN_OUTCOME` 的「仍不明 → BLOCKED」是否应超时后自动 escalation？

**T7.**（原 S9/R2-8）**如果 MVP 做完发现 C 相对 B 没有明显价值，正确处置是什么？**

---

## 8. 诚实声明

1. **自评表的口径问题**（T1）我自己没想清楚
2. **5 篇读全文**（Production Guide / WorfBench / Survey / WorkflowArena / RSIFlow），**6 篇只读摘要 + 关键段**
3. **`claw-verify` 无任何信息**
4. **综述的评分基于文档，不是实测**
5. **WorkflowArena 测的是「模型自己写 workflow」，我们主张「人写 spec」**——两者的适用性有差距
6. **MVP 4–6 周估算**未验证

---

## 9. 我自己的判断：r5 的价值在哪

**r5 没有改契约、没有加规则、没有动分层。**

**它只做了一件事**：**把「为什么做这个项目」从我的判断，换成一组可复核的数字。**

| 之前的论据 | r5 的论据 |
|---|---|
| 「我认为这一格空着」 | 「32 个框架里，可观测性只有 42.2%」 |
| 「流程很重要」 | 「固定 executor 下，编排质量独立提升 6.41 分」 |
| 「Profile 不是过度设计」 | 「无单一配置在所有域都最优」 |
| 「不要用 LLM 生成 spec」 | 「图规划比序列低 15 分」 |

**如果这些数据是对的，那项目成立；如果其中一条被推翻，对应的判断就要改。**

**这比 r1–r4 的任何论证都更可检验。**

---

**文档结束。**

> **请优先回答 T1（自评口径）与 T2（42.2% 是否被过度解读）。** 这两个直接关系到我们的定位是否诚实。
