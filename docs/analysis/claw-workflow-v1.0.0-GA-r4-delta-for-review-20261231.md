# claw-workflow v1.0.0-GA r4 增量说明（第五轮评审用）

> **致评审者**：本文只写 **r4 相对 r3 的增量**，不重复 r3 已评审的内容。
>
> **r4 是最小的一轮改动**：6 项，全部非 P0/P1。它不改变架构、不改变校验规则数量、不改变能力分层。
>
> **请重点判断：这 6 项是否值得单独一轮，还是可以直接并入 r3？** 我在文末给了自己的看法。

---

## 背景（若你是首次接触）

**claw-workflow**：面向自主 Agent 的可组合工作流定义与执行控制框架。

> **Flow orchestrates. Decision recommends. Governance authorizes. Runtime executes. Evidence verifies.**

只负责：`WorkflowSpec` 定义、结构校验、过程不变量、迁移控制、引擎适配。
不负责：决策（`claw-decision`）、治理授权（`claw-gov`）、结果验证（`claw-eva`）、证据本体（Ledger）。

### 评审历史

| 轮次 | 结论 | 主要问题 |
|---|---|---|
| 第一轮 | Conditional Go | 验证混淆、M1/X5 矛盾、回滚语义、缺 Profile、GA 范围、学术空白 |
| 第二轮 | Conditional Go | 3 P0 契约（Profile 领域无关、Recovery 正交、静态/运行时分层）+ 4 P1 |
| r2 | 已提交待评审 | Spec/Profile/RunBinding 三分；`UNKNOWN_OUTCOME`；三重边界 |
| r3 | 已提交待评审 | `ActivityKind` → `executor`；`PromptRef`；E6 静态拒绝；18 ERROR + 4 WARNING |
| **r4（本文）** | 待评审 | 论文 2410.07869 的实证依据 + 一个可选字段 |

---

## 1. 论文 2410.07869：它测量的是我们的核心对象

**论文**: `Benchmarking Agentic Workflow Generation`（WorfBench / WorfEval）
**arXiv**: 2410.07869 ｜ **ICLR 2025** ｜ 浙江大学 + 阿里巴巴

### 1.1 为什么这篇与前八篇不同

**前八篇**讨论「怎么设计 / 治理 / 审计 workflow」。
**这一篇**问「LLM 能不能正确生成这个图」。

而它测量的对象：

> G is a **Directed Acyclic Graph (DAG)** with nodes V being **subtasks** and edges E representing the **execution relationships**.

**与 claw-workflow 的 `WorkflowSpec`（activities + transitions）结构相同。**

### 1.2 关键实证：图规划比序列规划难约 15 分

论文 Table 1 的平均值（我逐项核实）：

| 模型 | f1_chain | f1_graph | 差距 |
|---|---:|---:|---:|
| GPT-4 | 67.32 | 52.47 | **14.85** |
| Claude-3.5 | 66.70 | 52.53 | **14.17** |
| O1-preview | 66.70 | 51.63 | 15.07 |
| Qwen-2-72B | 67.24 | 50.46 | 16.78 |
| Llama-3.1-70B | 64.60 | 49.59 | **15.01** |
| GLM-4-9B | 53.85 | 33.80 | **20.05** |

**最强的三个模型都损失约 15 分。**

### 1.3 更关键：给了正确节点链，只连边仍不理想

> We also explore what would happen if we provide the **gold node chains** to the agents and task it **solely with predicting the edges**. Despite the noticeable improvement..., the model's performance in graph planning is still **unsatisfactory**.

**⇒ 这排除了「只是节点分解错了」的解释。连边本身是独立的难点。**

### 1.4 错误四分类（论文手动检查 GPT-4 低分样本）

| 错误类 | 含义 | 我们能否静态发现 |
|---|---|---|
| **Format** | 输出不符合规定格式 | ✅ **完全**（E1–E18） |
| **Graph** | 子任务对，但图结构错 | ⚠️ 部分（可达性、环） |
| **Granularity** | 子任务未达最小可执行粒度 | ❌ **完全不能** |
| **Explicitness** | 子任务描述过于笼统 | ❌ **完全不能** |

**论文归因**：

> most of these errors can likely be attributed to the agent's **lack of environmental knowledge**.

**⇒ 我们的 18 条 ERROR 规则只覆盖 Format 与部分 Graph。Granularity 与 Explicitness 必须由人在设计评审阶段检查。**

---

## 2. R4-1：X2 从「保守」变成「有据」

### 2.1 r3 的原表述

> | X2 | 自动生成 workflow | 先做「人写 spec」 |

**这句话读起来像「我们能力不够」或者「以后再说」。**

### 2.2 r4 的表述

> | X2 | 自动生成 workflow | **实证依据（2410.07869）**：最强的模型（GPT-4 / Claude-3.5 / O1）图规划 F1 比序列规划低约 15 分；即使提供正确的节点链只让模型连边，表现仍不理想。⇒ spec 的图结构必须由人写。**重评条件**：当该基准的 f1_graph 接近 f1_chain 时重开（见 §13.5）。 |

### 2.3 为什么这个改动重要

**它是「对外解释项目范围」的核心论据。**

如果有人问「为什么不让 AI 自动生成 workflow？」，r3 的答案只能是「先做人写的」；r4 的答案是「**有实测表明现在不可靠**」。

---

## 3. R4-5：把「不做」变成可复检的判据

### 3.1 新增 §13.5

| 项 | 内容 |
|---|---|
| **当前判断** | spec 的图结构必须由人写 |
| **依据** | 2410.07869：图规划比序列低约 15 分 |
| **重评触发条件** | 在该基准（或等价基准）上，**`f1_graph` 接近 `f1_chain`**（差距 < 5 分，暂定） |
| **重评时看什么** | ① 是否仍达不到；② 若能达到，人写 spec 是否仍是成本瓶颈；③ 生成 + 校验 是否优于人写 |

**同理适用于 X1（Lean4 形式化）**：当形式化工具链入门成本显著下降时重评。

### 3.2 为什么写这个

**把「不做」变成可复检的判据，而不是一个随时间变成教条的结论。**

**我自己就有过这个教训**：r1 说「学术空白」，r2 被三篇反例推翻。**如果当时写的是「在 200 篇语料内未见」，就不会错。**

---

## 4. R4-2：可选的 `granularity` 字段

### 4.1 契约

```ts
export interface ActivitySpec {
  // ...（r3 的全部字段）

  // ── R4-2：可选，供设计评审使用
  granularity?: {
    justification: string;              // 为何这个活动达到了最小可执行粒度
    requiredDomainKnowledge?: string[]; // 它依赖哪些环境/领域知识
  };
}
```

### 4.2 关键设计：**不强制必填**

**理由**：

1. 强制必填 = 所有现有 spec 都要改，代价大
2. 「粒度够不够」是**判断**，不是**事实**，静态无法验证
3. 但某些 profile 可能想要这个纪律

**⇒ 由 `WorkflowProfile.requiredInvariants` 决定**：

```ts
requiredInvariants: [
  "all_activities_declare_granularity",   // 可选，profile 自己选
  // ...
]
```

**这是「能力可选、纪律可配」，不是「一刀切」。**

### 4.3 不填会影响什么

**什么都不影响。** 不填 `granularity` 的 spec 照常通过 E1–E18 全部校验。

**⇒ 这保证了 r4 不破坏 r3 的任何已有约束。**

---

## 5. R4-3：spec 作者指南——先链后图

### 5.1 论文的策略

> To accommodate the generation habits of language models, we introduce the **node chain C(V) before graph G(V, E)**. Here node chain C is one of the **Topological Sequences** of graph G... Thus, the workflow graph generation can be reformulated by **first creating a node chain and then establishing edges**.

### 5.2 对「人写 spec」同样有效

**虽然是让 LLM 生成的技巧，但它揭示了一个认知事实**：

> **图的拓扑序比图本身更容易表达。**

**⇒ 建议的写作步骤（写入 authoring guide）**：

| 步 | 做什么 | 产出 |
|---|---|---|
| 1 | 列出活动（按大致执行顺序，**不画边**） | 有序活动列表 |
| 2 | 标出哪些可并行、哪些有依赖 | 依赖草图 |
| 3 | 转成 `transitions`（边） | 图结构 |
| 4 | 跑 `workflow-validate` 查 Format + Graph | 校验报告 |
| 5 | **人工检查 Granularity 与 Explicitness** | 评审记录 |

**第 5 步不能省**——见 §1.4：这两类错误静态校验**完全查不到**。

### 5.3 一个重要的限制

**论文明确说**：即使给了正确节点链，只预测边**仍然不理想**。

**⇒ 先链后图降低了写作难度，没有消除图的困难。**

**对我们是「写起来更顺」，不是「写对了」。**

---

## 6. R4-4：M12 的结构等价检查

**WorfEval 用两个算法**：

| 结构 | 算法 |
|---|---|
| 节点链（序列） | Longest Increasing Subsequence 匹配 |
| 工作流图 | **Maximum Common Subgraph** 匹配 |

**对 M12（迁移基线与 Golden Trace）的用处**：

M12 要求「两个 spec / profile 的结构等价性验证」（例如：profile 裁剪后，剩下的子图是否仍是原图的合法子图）。

**「最大公共子图」是一个可用的思路。**

**但这是实现参考，不是契约要求。**

---

## 7. R4-6：措辞修正——「学术空白」的正确说法

### 7.1 原表述的问题

r1 说：

> 扫遍 197 篇，**没有一篇以「过程审计/可信证据链」为主要贡献**⋯⋯这一格**仍然空着**。

**错在外推**：从「我的语料里没有」推到「领域空着」。

### 7.2 r4 的表述

> **在检索的 200 篇 agentic workflow 论文中，没有一篇以过程审计为主要贡献。**

**这是关于语料的事实陈述，不是关于领域的全称判断。**

### 7.3 现在是第 9 篇论文，仍然印证

**九篇里没有一篇涉及治理 / 授权 / 证据。**

**语料内的判断是成立的。** 而语料外的三篇反例（Auditable Agents / Policies on Paths / AgentSpec）已经占据相邻位置。

**⇒ 正确的表述**：claw-workflow **不是**占据空白，而是**站在相邻工作之上，补它们不定义流程这件事**。

---

## 8. 汇总：r4 的 6 项改动

| # | 改动 | 级别 | 是否影响架构 |
|---|---|---|---|
| R4-1 | X2 补实证依据 | 文档 | ❌ |
| R4-2 | 可选 `granularity` 字段 | 契约（可选） | ❌ 不填即无影响 |
| R4-3 | 先链后图作者指南 | 文档 | ❌ |
| R4-4 | M12 参考最大公共子图 | 实现参考 | ❌ |
| R4-5 | 重评条件记录 | 监控 | ❌ |
| R4-6 | 「学术空白」措辞修正 | 措辞 | ❌ |

**校验规则仍 18 ERROR + 4 WARNING（与 r3 一致）。能力分层未变。**

---

## 9. 我的自我评估：r4 最弱的一轮

**前几轮的改动都是结构性的**：

- r2 修三个 P0 契约
- r3 修 `ActivityKind` + 加 `PromptRef` + E6

**r4 主要是论据补强和一个可选字段。**

**但两件事值得做**：

1. **X2 从「保守」变成「有据」**——影响对外解释的说服力
2. **承认校验器的边界**（只覆盖 Format + 部分 Graph）——比假装全覆盖可靠

### 9.1 我的问题

**这 6 项是否值得单独一轮评审？还是直接并入 r3 即可？**

**我的倾向**：**并入 r3**。理由：

- 没有契约破坏性变更
- `granularity` 是可选的，不填即无影响
- 其余五项是文档

**但这该由你判断。** 如果 r3 的评审还没回来，把 r4 当作 r3 的补丁可能更清晰。

---

## 10. 诚实声明

1. **`claw-verify` 无任何信息** — 无仓库、无计划
2. **论文 2410.07869 我读了全文 25 页**（这是第 2 篇读完全文的）
3. **另外三篇反例只读了前 5–8 页 + 摘要**
4. **200 篇语料中 191 篇依赖既有导读**，未读原文
5. **「f1_graph 差距 < 5 分」这个重评阈值是我暂定的**，无依据，需讨论
6. **论文的任务域是 function call / embodied / problem-solving / open-grounded，不是软件工程**——对 devclaw 的适用性是外推

---

**文档结束。**

> **请回答 §9.1：r4 是否值得单独一轮，还是并入 r3？**
