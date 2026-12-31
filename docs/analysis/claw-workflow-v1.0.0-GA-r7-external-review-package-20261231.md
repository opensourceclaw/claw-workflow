# claw-workflow v1.0.0-GA r7：六方联合评审 · 外部独立评审卷

> **致评审者**：这是第七版计划（r7），用于**最后一次六方联合评审**。
>
> 本文是**外部独立评审卷**，与其他五方（架构、实现、测试、发布、设计连贯性）的问题不同——**你被邀请从「一个陌生的开源使用者或投资人」角度看这份计划。**
>
> 四轮外部架构评审已经详细审过契约细节。**本卷不再重复审细节**，问的是更外层的问题。

---

## 0. 你已经看过的（四轮评审的结论）

| 轮次 | 结论 | 主要问题 |
|---|---|---|
| 1 | Conditional Go | 6 项 P0/P1（验证混淆、M1/X5 矛盾、回滚语义、缺 Profile、GA 范围、**学术空白叙事错误**） |
| 2 | Conditional Go | 3 项 P0 数据模型（Profile 领域无关化、Recovery 正交化、静态/运行时分层） |
| 3 | Conditional Go | C1–C4 四项 P0（Profile 维度、状态分层、授权绑定、Shadow 边界） |
| **4** | **G0 GO**（首次获准实施） | 5 处修正（E19 类型错误、必填字段、Hash 污染、E6 过度概括、**夸大完成度**） |

**⇒ r7 是第四轮的五处修正 + U3/U6 的答复。**

**现在的问题是：六轮之后，该不该开工？**

---

## 1. r7 在做什么（一段话）

**claw-workflow** 是一个面向自主 Agent 的**工作流定义与执行控制层**。

> **Flow orchestrates. Decision recommends. Governance authorizes. Runtime executes. Evidence verifies.**

它只做三件事：定义流程（`WorkflowSpec`）、按任务形态裁剪（`WorkflowProfile` → `EffectiveWorkflowPlan`）、保持不变量（36 条静态校验）。

它**不做**：决策、授权、结果验证、证据本体、执行引擎。

**要解决的真实问题**：DevClaw 的 9-stage 流程是硬编码单值链，无法让大里程碑走全流程、bug 修复走简化流程。

---

## 2. r7 的核心数据（用于判断定位是否可信）

### 2.1 行业定位依据

**综述 `2612.03811`（32 框架 × 30 标准 × 960 个评分）**：

| 维度 | 完整支持率 |
|---|---|
| 工作流建模 | 69.8% |
| 部署与生产 | 79.2% |
| **可观测性与可审计性** | **42.2%** |
| **评估与测试** | **35.9%** |

> 只有 **7 个框架**同时完整支持 Trace Logging 与 Dataset-Based Evaluation。

**我们的定位**：不是「填空」，是「**补最薄弱的一环**」。

### 2.2 编排价值的外部证据

**WorkflowArena `2611.12856`（145 任务 × 8 域）**：

> 固定执行模型，只换流程组织方式，workflows authored by Claude Opus 5.5 **substantially improve weaker executors**, by **6.41 points on average**.
>
> **Orchestration quality is thus a measurable source of performance that appears distinct from the ability to complete the task alone.**

### 2.3 我们在 30 项标准上的自评

| 定位 | 数量 | 占比 |
|---|---|---|
| ✅ 完整支持 | **7** | 23% |
| ⚠️ 部分 / 契约面 | **9** | 30% |
| ❌ 明确不做 | **14** | **47%** |

**7 项里 6 项集中在 D1（建模）+ D2（编排）+ D8 的 Trace Logging。**

---

## 3. r7 的关键契约（自包含摘要）

```ts
// 三层分离
WorkflowSpec          // 流程定义，无 profile 字段
WorkflowProfile       // 领域无关的选择条件
  selector: { namespace, schemaRef, attributes }
EffectiveWorkflowPlan // 编译后：content（进 Hash）+ 审计字段
  contentHash, mandatoryObligations（四源并集）

WorkflowRunBinding    // 运行冻结：specHash/profileHash/effectivePlanHash
  + promptVersions/handlerVersions
  + approvalRefs（必须可解析到宿主记录）
  authorizationScope: 'EVALUATED_PER_ACTION_AT_HOST_PEP'

// 五层状态分离
ActivityDisposition      // 设计时：REQUIRED/OPTIONAL/NOT_APPLICABLE/OMITTED_BY_PROFILE
ActivityExecutionStatus  // 运行时：PENDING/RUNNING/WAITING_*/SUCCEEDED/FAILED/...
ActivityAttemptOutcome   // 单次尝试：succeeded/failed/unknown_outcome
WorkflowRunStatus        // 11 状态
WorkflowViolationEvent   // 违规事件（独立流）

// 双轴（第四轮评审要求）
ExternalOperationFact      // 不可变：SUCCEEDED/FAILED_CONFIRMED/CONFIRMED_NOT_EXECUTED/UNKNOWN
InvestigationDisposition   // 可推进：OPEN/ESCALATED/CLOSED_UNRESOLVED
// CLOSED_UNRESOLVED 不得被读作 FAILED/NOT_EXECUTED

// 可信执行上下文（10 字段）
hostRef / securityDomainRef / principalRef / delegationRef / runId /
effectivePlanHash / activityId / toolRef / resourceRef / argumentDigest
provenance: 'host_asserted'   // 不是 Agent 自报
```

**校验规则：36 条 ERROR + 5 条 WARNING。**
**G0 四段：A 契约一致性 → B 安全负测 → C 增量价值 → G1 公共 API。**

---

## 4. 我的自我审计（这是本文最重要的一节）

**我是这份计划的作者。前四轮评审反复纠正我，我把错误模式整理如下：**

### 4.1 三种重复的失败模式

| 模式 | 表现 | 例子 |
|---|---|---|
| **A：把「我看到的」当「事实」** | 空间的过度外推 + 完成度的过度外推 | r1「我的语料里没有 → 领域空白」；r6「我写了规则 → 契约完成」 |
| **B：为精确而制造不可实现的精确** | 把多维压成枚举；写了类型错误的规则 | r2/r3 压维度；r6 的 E19 拿 `string[]` 比 `object[]` 超集 |
| **C：只在被指出后修正，从不自查发现** | 七轮**零次**自查发现 | 全部由外部评审指出 |

### 4.2 我认为最该改的：G0-C 的顺序

**现在的顺序是 A（契约）→ B（安全）→ C（价值）。**

**但 C 是唯一能回答「这东西该不该存在」的环节。**

**⇒ 如果 C 判 No-Go，A 和 B 的工作全部作废。而 A 是最重的部分（36 条规则 + 确定性编译 + 义务合成 + 五层状态）。**

**我建议在 A 之前加一个 3–5 天的「廉价价值探针」（G0-0）**：

| 做什么 | 目的 |
|---|---|
| 用 LangGraph 直接写那个子流程（B-lite） | 成本基线 |
| 用**手写 YAML**（不写编译器）表达同一流程，人工检查不变量 | 检验「声明式 spec 是否真的更清楚」 |
| 对比认知负荷与改一个分支的成本 | 粗判 C 是否有增量 |

**逻辑**：如果连手写 spec 都不比直接写 LangGraph 清楚，写编译器也不会让它清楚。

### 4.3 我从没核实过项目动机的数字

**七轮文档都基于「2026-12-10 审计说声明的 stage 比履约多 44%」。**

**我没读过那份审计报告。如果那个数字错了，整个动机基础动摇。**

---

## 5. 请你回答的问题（外部视角，与内部席位不同）

### M1. 定位是否可信

- 「42.2% 最薄弱的一环」是否足以支撑一个独立开源项目？**还是只足以支撑一个内部库？**
- 自评表说 **47% 明确不做**——**一个只覆盖 23% 标准的项目，凭什么叫「框架」？**
- 如果你是一个要选型的使用者，看到这份自评，**会选它还是选某个覆盖更多项的框架？**

### M2. 开源可行性

- 一个只有 7 项完整支持的层，**有没有可能形成社区**？（贡献者要改什么？）
- **36 条校验规则**对一个开源项目是资产还是负担？（加第 37 条要谁批？）
- 与 Open Workflow Specification、Agentic Workflow Protocol v1 等既有标准相比，**它有没有独立存在的理由？**（还是应该做成某个标准的插件？）

### M3. 顺序判断

- 我的建议是「**先做 G0-0 廉价探针，再做 G0-A**」——**这个顺序对吗？**
- 还是「先做完 G0-A，用真实编译器验证」更有说服力？
- **如果一个项目需要用 3–5 天探针才能判断该不该做，这是不是本身就说明价值主张不够强？**

### M4. 六轮还没收敛，说明什么

**四轮外部评审 + 七版文档，问题数：6 → 3 → 4 → 5（无新 P0）。**

- 这是**正常的设计收敛过程**，还是**方法有问题的信号**？
- **什么时候应该停止评审、开始写代码？** 有没有客观判据？
- 如果是你，**第六轮会怎么处理？**

### M5. 最大风险是什么

**不是问「r7 有什么 bug」，是问：这件事最可能以什么方式失败？**

候选：
- 做出来发现 C 不比 B 好（价值风险）
- 做出来但 devclaw 接不上（集成风险）
- 做出来但没人用（采用风险）
- 36 条规则维护不动（复杂度风险）
- **其它我没看到的**

**请排序，并说明为什么。**

### M6. 如果你只能给一条建议

**一句话，给 Peter。**

---

## 6. 输出格式

请给：

1. **M1–M6 逐条回答**
2. **总判定**：`继续 G0` / `先做探针` / `收缩范围` / `停止`
3. **最不同意的一条**（本卷或 r7 里你认为最错的地方）

---

## 7. 诚实声明

1. **r7 有 36 条规则、5 层状态、4 类义务来源、10 个上下文字段**——我自己怀疑过是否过度，在 V5 问过
2. **4–6 周是七轮重复的未验证估算**——我已建议停止重复这个数字
3. **我没核实过「44%」那个动机数字**
4. **11 篇核心论文里 5 篇读全文，6 篇只读摘要 + 关键段**
5. **`claw-verify` 无任何信息**——它是 v12 三组件之一，但没有仓库、没有计划、没有定位文档

---

**文档结束。**

> **如果六轮之后这堆东西已经变成了缝合怪，请直接说。**
>
> **内部席位的价值在于「能不能做」，你的价值在于「该不该做」。**
