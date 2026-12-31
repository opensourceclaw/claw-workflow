# claw-workflow v1.0.0-GA r3 增量说明（第四轮评审用）

> **致评审者**：第三轮评审（r2）尚未返回。本文是 **r3**，在 r2 基础上吸收了生产级工程指南 `2512.08769` 的 8 项实践。
>
> **本文只写 r3 相对 r2 的增量**，不重复 r2 已评审的内容。
>
> **请重点验证：R3-1（契约变更）与 R3-5（静态拒绝）是否成立，以及 R3-5 的豁免机制是否有漏洞。**

---

## 背景与 r2 摘要（若你是首次接触）

**claw-workflow**：面向自主 Agent 的可组合工作流定义与执行控制框架。

> **Flow orchestrates. Decision recommends. Governance authorizes. Runtime executes. Evidence verifies.**

它只负责：`WorkflowSpec` 定义、结构校验、过程不变量、迁移控制、引擎适配。
它不负责：决策（`claw-decision`）、治理授权（`claw-gov`）、结果验证（`claw-eva`）、证据本体（Ledger）。

### 问题背景

DevClaw 的 9-stage 流程是**硬编码单值链**（`nextSubStage`），实测「声明的 stage 比系统能履约的多 **44%**」。项目负责人要求：大里程碑走全流程，bug 修复和增量走简化流程。

### 评审历史

| 轮次 | 结论 | 主要问题 |
|---|---|---|
| 第一轮 | Conditional Go | 验证混淆、M1/X5 矛盾、回滚语义、缺 Profile、GA 范围、学术空白 |
| 第二轮 | Conditional Go | 3 P0 契约（Profile 领域无关化、Recovery 正交化、静态/运行时分层）+ 4 P1 |
| **r2 的修订** | 已提交，待评审 | Spec/Profile/RunBinding 三分；五维恢复 + `UNKNOWN_OUTCOME`；三重边界 |
| **r3（本文）** | 待评审 | **论文 2512.08769 的 8 项工程实践** |

---

## 1. 论文 2512.08769 的核心证据

**论文**: `A Practical Guide for Designing, Developing, and Deploying Production-Grade Agentic AI Workflows`
**arXiv**: 2512.08769v1（2025-12-09），44 页
**机构**: Old Dominion University / Deloitte / FIU / NTU / IcicleLabs.AI / AnaletIQ / Effectz.AI

### 1.1 关键实证：创建 PR 的三次返工

| 版本 | 做法 | 结果 |
|---|---|---|
| **1** | GitHub MCP server | 「ambiguous tool-selection decisions」「inconsistently inferred invocation parameters」「non-deterministic MCP responses」 |
| | 反复调 prompt | 「the behavior remained **unstable and exhibited flickering, non-reproducible failures**」——**调不好** |
| **2** | 直接 tool call（agent 调） | 「Despite improving determinism..., this still **required the agent to reason about tool parameters**」 |
| **3** | **完全移除 agent**，controller 直接调 | 「eliminated ambiguous tool formatting」「removed unnecessary LLM reasoning」「reduced token usage」「**significantly more stable**」 |

### 1.2 论文的判据

> For operations that **do not require language reasoning** — posting data to an API, committing a file to GitHub, database writes, generating timestamps — **tool calls are often unnecessary**. These steps can be handled directly in the orchestration layer using **pure function calls**.

> Pure functions—functions executed directly by the workflow **without involving the LLM**—are **deterministic, side-effect controlled, cheaper, faster, and fully testable**.

### 1.3 三条工程纪律

| # | 纪律 | 论文证据 |
|---|---|---|
| 1 | **一个 agent 一个工具** | 多工具导致「often invoke only one tool, invoke them in the wrong order, or fail to call them entirely」 |
| 2 | **单一职责** | JSON 生成 + 视频生成合一 → 「sometimes produce malformed JSON, sometimes mix natural language with JSON, sometimes 'hallucinate' file paths」 |
| 3 | **prompt 外置** | 「Externalizing prompts enables... review processes, version pinning, rollback, and controlled access」 |

### 1.4 KISS 与「agent 可维护性」

> Introducing **multiple indirections, deep inheritance, or microservice-like decomposition** often leads to **brittleness rather than clarity**.

> KISS-aligned workflows integrate more naturally with modern **AI-assisted development tools** such as Claude Code, GitHub Copilot, or OpenAI Codex. These tools excel when the project structure is **intuitive** and the codebase is **concise**.

**对 claw-workflow 的意义**：我们的代码就是 agent 在改。**结构复杂到 agent 也改错，就是在给自己制造障碍。**

### 1.5 论文的空白（对我们有利）

**九条实践里，没有一条讲「怎么证明做过」。**

可靠性讲怎么不出错，工程讲怎么维护——**「谁在什么权限下做了什么怎么证明」仍然空着**。这印证了 claw-workflow 的定位不是被覆盖的领域。

---

## 2. R3-1：`ActivityKind` 契约变更（P0）

### 2.1 r2 的错误

```ts
export type ActivityKind = 'agent' | 'tool' | 'function' | 'subworkflow';   // ❌
```

**混淆两个维度**：谁决策（LLM/代码）与做什么（工具/计算/子流程）。

**后果**：一个「创建 PR」的活动可以标 `tool`（agent 调）或 `function`（纯函数），**但可靠性差一个量级，契约无法区分。**

### 2.2 r3 的契约

```ts
export interface ActivitySpec {
  id: string;

  // ── 维度 1：谁决策
  executor: 'llm_agent' | 'deterministic';

  // ── 维度 2a：executor = 'llm_agent' 时必填
  agentRole?: {
    responsibility: string;        // R3-4：必填且单一职责
    tools: AgentToolRef[];         // R3-3：长度 ≤ 1
    promptRef: PromptRef;          // R3-2：必填，外置
  };

  // ── 维度 2b：executor = 'deterministic' 时必填
  handlerRef?: { id: string; version: string; hash: string };

  // ── 维度 3：副作用与恢复
  effect: ActivityEffect;

  // ── 维度 4：子流程
  subworkflowRef?: { specId: string; version: string };

  inputSchemaRef?: string;
  outputSchemaRef?: string;
  timeout?: string;
  retryPolicyRef?: string;
  governanceRef?: string;
  acceptanceRef?: string;
}

export interface AgentToolRef {
  id: string;
  version: string;
  multiToolJustification?: { rationaleRef: string; approvedBy: string };
}
```

### 2.3 互斥规则

| 规则 | 等级 |
|---|---|
| `executor='llm_agent'` ⇒ `agentRole` 必填 | ERROR |
| `executor='deterministic'` ⇒ `handlerRef` 必填 | ERROR |
| `agentRole` 与 `handlerRef` 不能共存 | ERROR |
| `subworkflowRef` 与 `executor` 互斥 | ERROR |

**⇒ 原来的枚举被拆成四个可校验的约束，而不是一个标签。**

---

## 3. R3-5：静态拒绝「不该用 LLM」（最强的一条）

### 3.1 规则

**若一个活动满足以下全部条件，而 `executor='llm_agent'` ⇒ 静态校验拒绝**：

1. `effect.effectKind = 'pure_computation'`
2. 无子流程
3. `agentRole.tools.length === 0`

### 3.2 为什么这是合法的硬规则

| 条件 | 含义 |
|---|---|
| 纯计算 | 无外部副作用 |
| 无工具 | 不访问外部世界 |
| ⇒ | **不需要语言推理 → 不需要 LLM** |

**一个「纯计算、无工具」的步骤还要 LLM，是在用概率系统做确定性的工作。**

### 3.3 豁免：新增 `llm_classification`

有些活动确实需要语言理解但无副作用，例如：

- 「把这段描述归类为 bug / feature / doc」
- 「判断这个 commit message 是否符合规范」

**处理**：这类不应标 `pure_computation`，而应标第三类：

```ts
export type EffectKind =
  | 'pure_computation'        // 确定性计算，无需语言理解
  | 'llm_classification'      // 需要语言理解，无外部副作用（R3-5 豁免）
  | 'external_side_effect';
```

### 3.4 **但豁免类本身必须有约束**（否则 E6 是空的）

**问题**：任何想绕过 R3-5 的活动，只要标成 `llm_classification` 就行。

**⇒ 给这个类自己的约束**：

| # | 约束 | 等级 |
|---|---|---|
| C1 | `llm_classification` ⇒ `executor` 必须为 `llm_agent` | ERROR |
| C2 | `llm_classification` ⇒ `outputSchemaRef` 必填 | ERROR |
| **C3** | **`outputSchemaRef` 指向的 schema 必须是枚举或有限集合** | ERROR |
| C4 | `llm_classification` ⇒ `reconciliationRef` 允许为空 | — |
| C5 | `llm_classification` 占比 > 30% ⇒ 计划级 WARNING | WARNING |

**C3 是关键**：「分类」意味着输出落在有限集合里（`bug`/`feature`/`doc`）。**如果输出是自由文本，那就不是 classification，而是 generation——不该豁免。**

**C5 的理由**：如果 30% 以上活动都需要语言理解，说明流程语言依赖过高，值得审视。

### 3.5 这条规则的位置

**它在编译期**，不需要运行。**如果写错了，`workflow-validate` 会当场拒绝。**

**这也是 claw-workflow 唯一能「改善稳定性」的地方**——不是靠运行时监控，是靠**不让错误的设计通过编译**。

---

## 4. R3-2：`PromptRef` 与版本冻结

### 4.1 契约

```ts
export interface PromptRef {
  id: string;
  version: string;
  hash: string;          // prompt 内容 raw bytes 的 sha256
  storage: 'external';   // 明确要求外置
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

### 4.3 为什么必须

**如果 prompt 内联在代码里**，`RunBinding` 冻结的是「代码版本」，**不是模型实际收到的指令**——**重放不成立**。

**论文列的四项能力正是 `RunBinding` 存在的理由**：

| 论文 | claw-workflow |
|---|---|
| review processes | 设计/代码门禁 |
| version pinning | `RunBinding` |
| rollback | `RunBinding` 冻结 |
| A/B testing | M9（v0.3） |

### 4.4 一个我拿不准的问题

**`PromptRef.storage = 'external'` 是硬约束。但「外置」到哪？**

- git 仓库？
- 配置服务？
- 宿主提供的 prompt registry？

**这是框架该决定的，还是宿主该决定的？**

**我的倾向**：框架只要求「不在 spec 内联」，具体存储由宿主定义（`storage: 'external'` + 一个 `resolverRef` 指向宿主的解析器）。**但这需要评审判断。**

---

## 5. R3-3 / R3-4：单工具与单一职责

### 5.1 R3-3：工具数量 ≤ 1

**规则**：`agentRole.tools.length` ≤ 1，超出须 `multiToolJustification`（rationaleRef + approvedBy）。

**论文证据**：

> the agent would **often invoke only one tool, invoke them in the wrong order, or fail to call them entirely**.

**⇒ 多工具不是「能力」，是「不确定性来源」。**

### 5.2 一个可能的过严问题

**如果每个多工具 agent 都需要 `approvedBy`，会不会导致大量人工审批？**

我在 §15 的 S5 提出了这个问题，但**没有好答案**。

**可能的缓解**：允许在 **Profile 层**做批量豁免（「这个 profile 下所有 agent 可用最多 2 个工具」），而不是每个活动单独批。

**但这也可能让豁免变成形式。需要评审判断。**

### 5.3 R3-4：单一职责

**规则**：`agentRole.responsibility` 必填，且不得包含多职责连接词。

**静态检测**（WARNING 级，非硬阻断）：

```
/(并且|同时|以及|然后|and then|as well as|plus)/i
```

**为什么只是 WARNING**：自然语言判断不可能完全准确。

**论文证据**：Veo agent 同时做 JSON 生成与视频生成 →

> sometimes produce malformed JSON, sometimes mix natural language with JSON, sometimes "hallucinate" file paths or status messages about video generation that had **not actually occurred**.

**⇒ 多职责的典型失败是「幻觉出不存在的状态」。**

---

## 6. R3-6：KISS 作为设计原则

### 6.1 判据

**每条设计决策必须通过**：

> **这个抽象是否让 agent 更容易正确修改？**

**理由**：

> These tools excel when the project structure is **intuitive** and the codebase is **concise**. A clean and simple workflow makes it significantly **easier for AI-assisted coding tools to generate correct patches, refactor logic, or suggest improvements**.

### 6.2 具体的「不要」

| 不要 | 论文依据 |
|---|---|
| 深层继承 | 「deep inheritance ... leads to brittleness」 |
| 多层间接 | 「multiple indirections」 |
| 微服务式拆分 | 「microservice-like decomposition」 |
| 为抽象而抽象 | 「architectural patterns that add little value」 |

### 6.3 与评审 N7 的独立重叠

**第二轮评审**：17 项能力过宽 → 分层。
**论文**：避免不必要的结构复杂度。

**两者从不同路径得出同一结论。**

---

## 7. R3-7 / R3-8：测量与证据

### 7.1 R3-7：成本归因加一维

G0 测量从 10 项增至 **11 项**：

| # | 维度 |
|---|---|
| **11** | **LLM 调用占比**（走 LLM 的活动数 / 总活动数） |

**为什么**：论文证明「去掉不必要的 LLM 调用」同时改善**成本、延迟、稳定性**。

**⇒ 这个指标能区分「claw-workflow 让流程更规范」与「claw-workflow 让流程更简单」。**

### 7.2 R3-8：`evidenceRefs[]` 预留

**论文的推理 agent 做**：conflict resolution、logical consistency checking、factual alignment、deduplication、relevance filtering。

**这些属于 `Result & Evidence Verification`（claw-eva），不是我们的职责。**

**但我们的证据引用要能支撑它们**：

```ts
export interface EvidenceRef {
  kind: 'artifact' | 'trace' | 'approval' | 'metric';
  ref: string;
  hash: string;
  correlationId?: string;      // 供下游一致性检查关联
  comparisonGroup?: string;    // 多源比对时同组的其他 ref
}
```

**不实现检查，只预留字段。**

---

## 8. 校验规则全表（18 ERROR + 4 WARNING）

### 8.1 ERROR

| # | 规则 |
|---|---|
| E1 | 唯一 ID、引用存在、可达性、循环上界 |
| E2 | `executor='llm_agent'` ⇒ `agentRole` 必填 |
| E3 | `executor='deterministic'` ⇒ `handlerRef` 必填 |
| E4 | `agentRole` 与 `handlerRef` 不能共存 |
| E5 | `subworkflowRef` 与 `executor` 互斥 |
| **E6** | **`pure_computation` + 无工具 + `llm_agent` ⇒ 拒绝** |
| E7 | `agentRole` ⇒ `promptRef` 必填 |
| E8 | `promptRef.storage` 必须 `'external'` |
| E9 | `tools.length > 1` ⇒ 必须有 `multiToolJustification` |
| E10 | `agentRole.responsibility` 必填非空 |
| E11 | Profile 裁剪不得删除 `REQUIRED` 活动 |
| E12 | `NOT_APPLICABLE` / `OMITTED_BY_PROFILE` 必须有 rationaleRef + approvedBy |
| E13 | `external_side_effect` ⇒ `reconciliationRef` 必填 |
| E14 | `retryMode='idempotent_auto'` ⇒ `idempotencyKeyRef` 必填 |
| E15 | 重放时 prompt / handler hash 必须与冻结值一致 |
| **E16** | **`llm_classification` ⇒ `executor` 必须为 `llm_agent`** |
| **E17** | **`llm_classification` ⇒ `outputSchemaRef` 必填** |
| **E18** | **`llm_classification` 的 `outputSchemaRef` 必须是枚举或有限集合** |

### 8.2 WARNING

| # | 规则 |
|---|---|
| W1 | `responsibility` 含多职责连接词 |
| W2 | `tools.length === 1` 但可被纯函数替代（启发式） |
| W3 | 活动数 > 20 且无子流程拆分 |
| **W4** | **`llm_classification` 占比 > 30%** |

### 8.3 「不能证明」清单（r2 保留）

| 问题 | 静态检查能回答吗 |
|---|---|
| 流程结构合法吗 | ✅ |
| Profile 裁剪合法吗 | ✅ |
| 运行时会不会违反不变量 | ❌ |
| **Agent 会不会绕过 Flow 直接调工具** | ❌ **完全不能** |
| 产物正确吗 | ❌ |
| 证据真实吗 | ❌ |
| 流程一定终止吗 | ❌ |

---

## 9. 能力分层（r2 五层，r3 安全底线增一条）

### 层 0：MVP（3 项）

| # | 能力 | r3 变化 |
|---|---|---|
| MVP-1 | Profile-aware Workflow Definition | **含 R3-1 新契约** |
| MVP-2 | Invariant-preserving Workflow Control | **含 R3-5 静态拒绝** |
| MVP-3 | DevClaw Shadow Execution & Conformance | 不变 |

### 跨层安全底线（6 条，不可砍）

1. 结构校验
2. 必需不变量
3. 授权请求
4. `UNAUTHORIZED_SKIP` 检测
5. `UNKNOWN_OUTCOME` 不自动重试
6. **`pure_computation` + `llm_agent` 静态拒绝** ← r3 新增

---

## 10. 明确不做（r3 增四条）

| # | 不做 | 理由 |
|---|---|---|
| X11 | **容器化部署 / K8s** | 我们是库，部署是宿主责任 |
| X12 | **多模型共识 + 推理审计 agent** | 属于 claw-decision / claw-eva |
| X13 | **内联 prompt** | R3-2 必须外置 |
| X14 | **多工具 agent（无豁免）** | R3-3 不确定性来源 |

（X1–X10 见 r2，未变）

---

## 11. 请评审回答的问题

### 11.1 关于 r3 新增

**S1.** `executor` + `agentRole` / `handlerRef` 的三分是否解决了 `ActivityKind` 的混淆？有没有更简的表达？

**S2.** **R3-5（`pure_computation` + `llm_agent` 拒绝）是否过严？** `llm_classification` 这个豁免类是否够用？

**S3.** **`llm_classification` 的约束（C1–C5，尤其 C3「输出必须是枚举或有限集合」）是否堵住了后门？** 有没有更彻底的防滥用方式？

**S4.** `PromptRef.storage = 'external'` 是硬约束，但「外置到哪」该由框架定还是宿主定？我倾向框架只要求「不内联」，存储由宿主解析器负责——这个分层对吗？

**S5.** `agentRole.tools.length ≤ 1` 是否过严？**在 Profile 层做批量豁免（而非每活动单独批）是否能避免审批疲劳，还是会变成形式？**

**S6.** `agentRole.responsibility` 的多职责检测只是 WARNING（自然语言判断不可能完全准确）。**是否应该升级为 ERROR？**

### 11.2 延续 r2 的未答

**S7.**（原 R2-2）`UNKNOWN_OUTCOME` 的「仍不明 → BLOCKED」是否应超时后自动 escalation？

**S8.**（原 R2-6）A/B-lite/C-lite 的 B 组工作量不小，有没有更轻的对照？

**S9.**（原 R2-8）**如果 MVP 做完发现 C 相对 B 没有明显价值，正确处置是什么？**

---

## 12. 诚实声明

1. **`claw-verify` 无任何信息** — 无仓库、无计划
2. **三篇反例论文只读了前 5–8 页 + 摘要**；`2512.08769` 读了全文 44 页
3. **200 篇语料中 191 篇依赖一份既有导读**，未读原文
4. **`UNKNOWN_OUTCOME` 的 reconciliation 能否覆盖所有外部系统** — 需 G0 实测
5. **R3-5 的豁免面**：`llm_classification` 是否够？会不会有第四类需求？
6. **MVP 4–6 周估算**基于 1–2 人全职，未验证
7. **论文 2512.08769 是单一案例**（内容生成域），未跨领域验证；九条实践的普适性未经对照实验

---

**文档结束。**

> **请优先看 §3.4（豁免类约束）与 §11 的 S3、S5。** 这两个地方是我最没把握的：**任何「拒绝某类设计」的规则，都必须防止被一个更宽的分类绕过。**
