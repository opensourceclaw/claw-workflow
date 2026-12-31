# claw-workflow v1.0.0-GA 计划 r4

**Date**: 2026-12-31
**Status**: **r4 — 待评审 / G0 实施基线候选**
**前序**: `claw-workflow-v1.0.0-ga-preliminary-20261230.md`（初版）→ `-r1-` → `-r2-` → `-r3-`
**评审依据**:
- 第一轮：`docs/analysis/claw-workflow-v1.0.0-GA-独立架构评审意见-2026-12-30.md`（Conditional Go）
- 第二轮：`docs/analysis/claw-workflow-v1.0.0-GA-第二轮独立评审结论-2026-12-30.md`（Conditional Go，3 P0 + 4 P1）
**论文依据**: 9 篇核心论文（含 workflow 生成基准 `2410.07869`）
**r3 新增**: 论文 `2512.08769` 的 8 项工程实践吸收
**r4 新增**: 论文 `2410.07869` 的实证依据与错误分类（见 §1.6）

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

**r2 的全部内容保留不变**（三个 P0 契约、四个 P1 修正、五层能力、MVP 三件套、A/B-lite/C-lite）。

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
  schemaVersion: '0.3';
  id: string;
  version: string;
  specRef: { id: string; version: string };
  appliesTo: {
    taskShape: string;    // 宿主定义
    riskLevel: string;    // 宿主定义
    coverage: string;     // 宿主定义
  };
  disposition: ActivityDisposition[];
  requiredInvariants: string[];
  approvedBy: string;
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
  schemaVersion: '0.3';
  runId: string;
  specHash: string;
  profileHash: string;
  invariantSetVersion: string;
  activityVersions: Record<string, string>;
  predicateVersions: Record<string, string>;
  promptVersions: Record<string, { version: string; hash: string }>;   // R3-2
  handlerVersions: Record<string, { version: string; hash: string }>;  // R3-2
  authorizationScope: 'NOT_INCLUDED — evaluated per action at the host PEP';
}
```

### 8.4 结果与状态

```ts
export type ActivityOutcome =
  | { kind: 'succeeded'; outputRef: string }
  | { kind: 'failed'; reason: string }
  | { kind: 'unknown_outcome';
      mustReconcileBefore: 'retry' | 'compensate' | 'abort';
      reconcileRef: string };

export type ActivityStatus =
  | 'COMPLETED'
  | 'NOT_APPLICABLE'
  | 'NOT_SELECTED'
  | 'OMITTED_BY_PROFILE'
  | 'BLOCKED'
  | 'UNAUTHORIZED_SKIP';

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

## 9. 完整校验规则清单（r3）

### 9.1 ERROR 级（阻断）

| # | 规则 | 来源 |
|---|---|---|
| E1 | 唯一 ID、引用存在、可达性、循环上界 | 既有 |
| E2 | `executor='llm_agent'` ⇒ `agentRole` 必填 | R3-1 |
| E3 | `executor='deterministic'` ⇒ `handlerRef` 必填 | R3-1 |
| E4 | `agentRole` 与 `handlerRef` 不能共存 | R3-1 |
| E5 | `subworkflowRef` 与 `executor` 互斥 | R3-1 |
| **E6** | **`effectKind='pure_computation'` + 无工具 + `llm_agent` ⇒ 拒绝** | **R3-5** |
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

### 跨层安全底线（不可砍，r3 增一条）

1. 结构校验（M2a）
2. 必需不变量（M2b）
3. 授权请求
4. `UNAUTHORIZED_SKIP` 检测
5. `UNKNOWN_OUTCOME` 不自动重试
6. **`pure_computation` + `llm_agent` 静态拒绝（R3-5）** ← 新增

---

## 12. G0 实验（A / B-lite / C-lite）

| 组 | 实现 | 工作量 |
|---|---|---|
| **A** | DevClaw 原 Harness | 0 |
| **B-lite** | 直接用 LangGraph 实现一个有分支+审批的子流程 | 中 |
| **C-lite** | 用 claw-workflow 实现同一个子流程 | 中 |

**必须相同**：活动 Mock / 任务输入 / 治理 Fixture。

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
| 8 | **`2410.07869` WorfBench / WorfEval** | **R4-1~R4-5 的实证依据；错误四分类；最大公共子图** |
| 9 | Open Workflow Specification | 标准对照 |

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
