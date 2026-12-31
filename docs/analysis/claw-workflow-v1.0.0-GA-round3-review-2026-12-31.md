# claw-workflow v1.0.0-GA 第三轮独立架构评审结论

> **评审日期**：2026-12-31  
> **评审轮次**：Round 3  
> **评审对象**：`claw-workflow-v1.0.0-GA-r2-contract-revision-for-review-20261231.md`  
> **文档性质**：第三方独立架构评审意见（设计评审，不代表生产安全认证）  
> **最终结论**：**Conditional Go — 允许 G0 与受约束的 MVP；核心契约需继续修订；暂缓 API Freeze、GA 和生产迁移。**

---

## 0. 执行摘要

r2 将第二轮提出的三个关键问题纳入了明确修订：

1. **P0-1：** 从 `WorkflowSpec.profile = full | core | lite` 调整为 `WorkflowSpec / WorkflowProfile / WorkflowRunBinding` 三分模型。
2. **P0-2：** 将恢复语义拆成副作用类型、重试策略、幂等键、补偿与结果核对，增加 `UNKNOWN_OUTCOME`。
3. **P0-3：** 明确编译期校验、运行时 Transition 检查、宿主受保护执行点（PEP）三重边界。

**总体判断：三个 P0 的修订方向正确，但只有 P0-3 的架构分层基本可以接受；P0-1 和 P0-2 仍存在影响实际工程安全和跨宿主复用的语义缺口。**

本次建议进入工程验证，而非继续无边界地扩写设计。然而，在冻结公共 API 前，必须完成四项阻断性修订（C1–C4）：

- **C1：** Profile 真正领域无关；区分定义图与有效执行计划。
- **C2：** 将 Activity 适用性、执行状态、Attempt 结果与 WorkflowRun 生命周期分开；重新定义结果未知的核对协议。
- **C3：** 明确 Spec/Profile/有效执行计划版本与授权校验的绑定关系；防止伪造与过期授权。
- **C4：** 区分 Mock/Shadow 的验证边界与宿主真实 PEP 的安全保障范围。

### 0.1 决议矩阵

| 评审项 | 第三轮结论 | 说明 |
|---|---|---|
| 战略定位 | **ACCEPTED** | 聚焦可组合 Workflow 与过程约束保持 |
| P0-1：Spec / Profile / RunBinding | **原则通过，要求修改** | Profile 公共模型仍隐含 DevClaw 三轴 |
| P0-2：Recovery / UNKNOWN_OUTCOME | **原则通过，要求修改** | 不同状态层级混用、结果核对语义未闭合 |
| P0-3：三重安全边界 | **架构通过，契约需实测** | 不等于完整威胁模型或生产安全证明 |
| G0 架构实验 | **GO** | 允许采用共享 Fixture 的最小实验 |
| 三项 MVP | **CONDITIONAL GO** | 全部真实副作用 Mock，保留安全底线 |
| 核心 API Freeze | **REQUEST CHANGES** | C1–C4 完成后再评审 |
| DevClaw 生产迁移 | **另行验收** | 不随 G0/MVP 自动获批 |
| v1.0.0-GA | **DEFERRED** | 依据 Release Gates，而非日历发布 |

---

## 1. P0-1：WorkflowSpec / WorkflowProfile / WorkflowRunBinding

### 1.1 三分模型应保留

三种对象分别解决不同问题：

- **WorkflowSpec**：通用、版本化的活动与流转声明。
- **WorkflowProfile**：在特定宿主/领域中对流程进行选择、配置与受约束裁剪。
- **WorkflowRunBinding**：固定一次运行实际采用的流程、活动、谓词与约束版本，便于重放、审计和状态关联。

`WorkflowRunBinding` **不是多余抽象**，但必须避免与底层 Workflow Engine 的 Checkpoint/Run State 双写。它记录版本与引用，而不成为第二份执行状态权威。

### 1.2 仍未彻底领域无关

r2 虽去掉了核心中的 `full | core | lite` 枚举，但公共 `WorkflowProfile.appliesTo` 仍固定要求：

```ts
taskShape: string;
riskLevel: string;
coverage: string;
```

这些字段的**值**是开放的，**维度**却仍反映 DevClaw 的具体需求。WorkClaw/SciClaw 不应为使用 Core 而被迫伪造任务形态、风险等级或覆盖程度。

**建议**：公共 Core 使用可扩展的 `selectorRef`，或者具有命名空间与 Schema 的属性约束；DevClaw Adapter 再定义 `taskShape / riskLevel / coverage`。

### 1.3 定义图、有效执行图和强制约束必须分离

r2 一方面认为 Profile 不能改变活动集合，另一方面引入 `NOT_APPLICABLE` 和 `OMITTED_BY_PROFILE`。这可以成立，但前提是明确三个不同对象：

1. **Definition Graph**：原始 WorkflowSpec 声明的活动和流转。
2. **Effective Execution Graph / Plan**：某个获准 Profile 编译后，当前运行实际可执行的活动、路径和终止条件。
3. **Mandatory Obligations**：不能被 Profile 消除的强制控制，如适用的身份、授权、最低验收和证据义务。

建议生成不可变的 **`EffectiveWorkflowPlan` + `effectivePlanHash`**，并写入 RunBinding。Profile 的 `requiredInvariants` 只能追加约束，不能替换掉基础 Spec/宿主强制义务。

### 1.4 P0-1 结论

**模型分层成立，尚不能 API Freeze。** 核验标准是：一个非 DevClaw 领域的 Profile 无须增加 Core 专用字段即可描述；编译后的有效计划可追溯、不可裁剪强制活动。

---

## 2. P0-2：Recovery 正交维度与 UNKNOWN_OUTCOME

### 2.1 正交化方向正确

将副作用性质、重试安全性、幂等保护、补偿和状态核对分开，比 r1 单个 `recoveryClass` 更准确。

但必须强调：

- 幂等键声明**并不自动证明**下游工具能够消除重复副作用；
- 补偿动作不等于历史副作用没有发生；
- 纯计算状态可回退，并不意味着已执行的 PR、部署、外部 API 等副作用可回退；
- 在网络超时等情况下，`FAILED` 与 `UNKNOWN_OUTCOME` 不能等同。

### 2.2 关键缺陷：状态层级混用

r2 把 `UNKNOWN_OUTCOME` 同时作为 ActivityOutcome、状态机中的节点，并映射到 `BLOCKED`，但六态 ActivityStatus 和 11 态 WorkflowRun 并没有一致定义这些状态。建议拆成：

| 模型 | 负责表达 | 举例 |
|---|---|---|
| `ActivityDisposition` | Profile 对活动的适用性/处置 | REQUIRED / OPTIONAL / NOT_APPLICABLE |
| `ActivityExecutionStatus` | 活动的执行生命周期 | PENDING / RUNNING / WAITING_RECONCILIATION / SUCCEEDED / FAILED |
| `ActivityAttemptOutcome` | 一次实际执行尝试的观测结果 | SUCCEEDED / FAILED / UNKNOWN_OUTCOME |
| `WorkflowRunStatus` | 整个运行的生命周期 | READY / RUNNING / WAITING / FAILED 等 |
| `WorkflowViolationEvent` | 违规尝试或安全异常 | UNAUTHORIZED_SKIP / STALE_APPROVAL |

不应把 `UNKNOWN_OUTCOME`、`BLOCKED`、`WAITING_RECONCILIATION` 无区别地塞入同一枚举。

### 2.3 结果未知应先核对，再决定动作

建议语义：

```text
ActivityAttempt → UNKNOWN_OUTCOME
    → WAITING_RECONCILIATION / RECONCILING
       ├─ 确认操作已完成 → 核验其实际结果 → SUCCEEDED / FAILED
       ├─ 确认操作未发生 → 按授权与重试策略决定是否可重新执行
       └─ 仍不能确认 → 暂停 + 超时升级责任人 + 人工核对
```

**自动升级通知可以执行；未知副作用的自动重复执行不可以执行。** 超时本身不能将“未知结果”转化为“未执行”或“失败”。

建议记录 `reconciliationRef`、`reconciliationDeadline`、`responsiblePartyRef`、`lastObservedExternalStateRef` 等可验证引用。`mustReconcileBefore: retry | compensate | abort` 不宜表示尚未核对时预定的动作，应该由核对结果与获准策略共同决定下一步。

### 2.4 LangGraph Interrupt/Resume 的边界

正确的安全条件是：不可逆副作用**不能无保护重放**，但不必禁止所有含不可逆活动的暂停与恢复。

- 副作用**之前**暂停等待审批：可以，恢复时必须重查权限。
- 副作用**之后**在独立安全节点恢复：可以，前提是副作用完成记录可信且不被重放。
- 副作用**期间**中断、状态不明：进入核对流程。
- 未记录或未经授权重新执行外部副作用：禁止。

技术参考：<https://docs.langchain.com/oss/javascript/langgraph/interrupts>

### 2.5 P0-2 结论

**恢复原则成立，但状态分层和核对协议尚未闭合；需完成契约修订及故障注入测试。**

---

## 3. P0-3：三重边界与安全模型

r2 的三重架构值得认可：

1. **编译期 StaticValidator**：拒绝结构错误、非法引用及明显违反约束的裁剪。
2. **运行期 TransitionChecker**：检查当前状态、候选路径、预算、版本、证据引用及动态约束。
3. **宿主受保护工具执行点 PEP**：由 claw-gov/DevClaw 的权威政策和工具边界实施强制执行；Flow 本身不签发授权。

但这**不是完整威胁模型**。还应覆盖：

- Agent 绕过 Flow 直接访问受保护工具；
- 未经授权更换 Profile 或运行时 Spec；
- 伪造 `approvedBy` / `approvedAt` / `rationaleRef` 等字段；
- 授权后的调用参数变化（TOCTOU）；
- 异步 claw-decision Advice 过期、候选集合变化；
- 重复回调、事件乱序及重放；
- 恶意 Predicate / 外部 Spec 引用与不可信输入；
- 跨租户/跨宿主身份、上下文和凭据混淆。

`approvedBy` 是声明字段，**不是审批事实**；必须关联宿主可验证审批记录。`authorizationScope` 的说明字符串也不能代替 PEP 的运行时校验。

**P0-3 结论：三重边界逻辑架构通过；生产安全仍需当前宿主受保护工具边界的独立负向测试。**

---

## 4. R2-1 ～ R2-8：第二轮后续八问的正式答复

| 问题 | 评审结论 | 可执行要求 |
|---|---|---|
| **R2-1** 三分模型是否成立？ | **成立，RunBinding 必要** | Profile 选择条件领域无关；补 `EffectiveWorkflowPlan` 与 Hash |
| **R2-2** UNKNOWN_OUTCOME 如何处置？ | **可自动提醒/升级，不可自动重试未知副作用** | 独立核对状态、超时升级及人工接管 |
| **R2-3** 三重边界够吗？ | **不够作为完整攻击面覆盖** | 补充 TOCTOU、Profile 篡改、审批伪造、重复投递、旁路工具等测试 |
| **R2-4** Activity 六态够吗？ | **不够作为完整运行状态机** | 将 Profile 处置、执行状态、Attempt 结果、违规事件分离 |
| **R2-5** MVP 4–6 周可行吗？ | **严控范围时有条件可行** | 不承诺完整九阶段迁移、生产副作用恢复或 GA |
| **R2-6** B-lite 是否能再缩小？ | **可以** | 一个共同子流程、同一组 Mock/输入/政策 Fixture 即可 |
| **R2-7** 五条安全底线完整吗？ | **不完整** | 补有效计划版本、执行时授权、Shadow 隔离与副作用禁止重放 |
| **R2-8** C 不优于 B 如何处理？ | **按预设否证机制收缩或终止** | 不为独立仓库而保留没有增量价值的 Core |

### 4.1 R2-4：状态与度量的进一步要求

r2 的六态混合了活动处置、执行结果与违规事件。例如 `UNAUTHORIZED_SKIP` 更适合被记录为违规尝试，而非代替活动的主执行状态。

建议保留 `NOT_APPLICABLE` 和 `OMITTED_BY_PROFILE` 的不同原因：

- `NOT_APPLICABLE`：按实际任务语义，活动不适用；
- `OMITTED_BY_PROFILE`：活动可能有价值，但获准 Profile 允许省略；**不能用于删除强制控制**。

指标方面：

- 任务级成功率分母必须包含全部任务，不得因为采用 Lite Profile 排除任务；
- 适用活动完成率分母应覆盖该次计划应完成的活动，包括失败、等待、取消和阻断等，不仅统计完成与违规；
- 将 `NOT_SELECTED`、`NOT_APPLICABLE`、`OMITTED_BY_PROFILE` 分别报告，避免流程裁剪造成虚高完成率；
- 违规跳过事件应有独立计数和证据引用。

### 4.2 R2-5：4–6 周估算的适用边界

该周期仅可视为**未经工时实测的有限原型估算**，前提包括：

- 真实 DevClaw 子流程与对照轨迹已经可获取；
- 只做至少两个 Profile，而非完整覆盖所有九阶段路径；
- 只接一个引擎，所有外部副作用使用 Mock；
- 优先实现非法裁剪拒绝、风险升级、Shadow 差异和基本 Trace；
- 不纳入完整 Saga、跨引擎等价、生产恢复、真实外部系统副作用。

若源代码审计显示九阶段实际执行状态、门禁或 Golden Traces 不完整，应重新估算、收缩范围，不能通过削弱验收维持排期。

### 4.3 R2-6：最小 A/B-lite/C-lite 对照

| 组别 | 测试对象 | 工作量原则 |
|---|---|---|
| A | 现有 DevClaw Harness | 既有基线与可核验轨迹 |
| B-lite | 直接使用 LangGraph 实现一个含条件分支、审批和失败路径的子流程 | 仅最小必要功能 |
| C-lite | 用 claw-workflow 实现**同一**子流程 | 与 B 共享 Mock / 输入 / 政策 Fixture |

如果 C 只在 DSL 行数方面优于 B，不能据此声明公共 Core 具有可验证的架构增量价值。应比较维护、契约重用、治理一致性与实际运行成本。

### 4.4 R2-8：Go / Pivot / No-Go

- **Go**：C 在安全一致性、可维护性、契约复用等方面有可复现的增量收益，继续独立 Core。
- **Pivot**：优势局限在 DevClaw 领域集成，保留轻量 SDK / DevClaw Adapter，停止扩大通用抽象层。
- **No-Go**：没有可识别收益或长期负担反而更重，停止独立引擎包装项目，保留 Spec、Fixtures、研究成果。

---

## 5. r3 冻结前的四项必要修订（C1–C4）

| ID | 优先级 | 修改内容 | 验收门槛 |
|---|---|---|---|
| **C1** | **P0** | Profile Selection 领域无关；定义图、有效执行计划、强制义务分离 | WorkClaw 式非 DevClaw Profile 无须扩 Core 字段；任何剖面均不能裁剪强制活动 |
| **C2** | **P0** | ActivityDisposition、ExecutionStatus、AttemptOutcome、WorkflowRun 状态分离；结果未知核对协议闭合 | `UNKNOWN_OUTCOME` 后无法误触发重试；核对不明可升级人工 |
| **C3** | **P0** | Spec/Profile/EffectivePlan 版本绑定与实时授权防篡改 | 修改审批引用、执行参数或未批准 Profile 时受保护动作拒绝 |
| **C4** | **P0** | Mock/Shadow 安全边界与真实 PEP 保障分离 | Shadow 零真实副作用；Mock PEP 负测通过；不据此宣称生产 PEP 已验证 |

**说明**：完成 C1–C4 只意味着具备冻结首批核心契约的评审条件，不自动意味着 DevClaw 生产迁移或 GA 获批。

---

## 6. r3 建议的最小工程架构

```text
WorkflowSpec + Domain Profile
    ↓
Profile Compiler + Invariant Validator
    ↓
EffectiveWorkflowPlan + immutable Hash
    ↓
RunBinding + Transition Controller
    ↓
Engine Adapter / LangGraph
    ↓
DevClaw Shadow Conformance Report
    ├─ Golden Traces
    ├─ Governance Negative Fixtures
    └─ A / B-lite / C-lite comparison
```

**横切约束**：

- claw-decision 输出建议，不生成执行授权；
- claw-gov/宿主治理持有政策决定与受保护工具执行边界；
- claw-eva/未来 claw-verify 持有结果评价与验证能力；
- DevClaw Ledger/Receipt 保持原始证据权威；
- Workflow Engine 保持实际 Run 状态权威，claw-workflow 只提供规范化视图与版本引用。

### 6.1 MVP 三能力保持不变

1. **Profile-aware Workflow Definition**：用一个规范化 Spec 表达多个合法 Profile。
2. **Invariant-preserving Workflow Control**：非法裁剪被拒绝，已批准风险升级得到正确处理。
3. **DevClaw Shadow Execution & Conformance**：无副作用的同任务对照及差异报告。

完整 `UNKNOWN_OUTCOME` 生产恢复协议可进入 v0.2.0，但**MVP 必须拒绝未知副作用的危险自动重试**。

### 6.2 必须区分现状与规范

DevClaw 2026-12-10 审计所述“声明阶段比实际履约能力多 44%”属于项目材料中的历史审计报告，本评审**没有再次核验当前仓库**。G0 必须重新清点现行状态，并分别记录：

- `ObservedBehaviorBaseline`：实际旧 Harness 如何运行；
- `NormativeProcessContract`：审批通过后应当如何运行。

不应以“和旧行为等价”固化已知缺陷；也不能为了修复旧缺陷，未经批准就改写制度要求。

### 6.3 回退承诺的准确表述

仅承诺**在明确定义、可验证的安全切换点**切回旧路径；对于已完成的不可逆副作用，不承诺任意时点的无损回滚。

---

## 7. 建议的立即行动清单

- [ ] **G0-1**：核查 DevClaw 当前子阶段、受保护工具入口、Golden Traces 和可供 Shadow 使用的真实样本。
- [ ] **G0-2**：完成 C1，确定 `EffectiveWorkflowPlan` 生成、Hash 与版本钉住语义。
- [ ] **G0-3**：完成 C2，建立 Unknown Outcome / Reconciliation 的分层状态契约及故障 Fixture。
- [ ] **G0-4**：完成 C3，编写审批伪造、过期授权、调用参数改变、未批准剖面切换的负向测试。
- [ ] **G0-5**：完成 C4，证明 Shadow 模式无真实工具副作用且不向权威 Ledger 写入伪执行事实。
- [ ] **G0-6**：选择一个具有条件分支、审批和失败路径的真实子流程，建立 A/B-lite/C-lite 同输入对照。
- [ ] **G0-7**：依据对照数据完成 Go / Pivot / No-Go 评审，决定 Core 的独立抽象规模。

---

## 8. 最终评审意见

> **第三轮结论：批准 G0 与有边界的 MVP，要求修改核心契约，暂缓 API Freeze、GA 冻结和 DevClaw 生产迁移。**

r2 已足够成熟，可以转入受控工程实验，而不是继续增加论文、新的架构层或过多高级功能。下一轮 r3 应专注 **C1–C4** 的契约精确化和端到端测试。

**claw-workflow 的核心价值是让 Agentic Workflow 随任务和风险进行受控调整，同时保持必要的过程不变量、授权边界和证据连续性，而不是重新实现通用执行引擎、治理平台或结果验证系统。**

这一定位与 DevClaw v12 的目标一致：**Governed, Verifiable and Self-Improving Autonomous Software Engineering System**。

---

## 参考资料与核验范围

### 项目文件

1. `claw-workflow-v1.0.0-GA-r2-contract-revision-for-review-20261231.md`（本次直接评审对象）。
2. `claw-workflow-v1.0.0-GA-r1-for-review-20261230.md`（第二轮评审对象）。
3. `claw-workflow-v1.0.0-GA-第二轮独立评审结论-2026-12-30.md`（上一轮结论）。
4. `claw-decision-独立开源项目启动计划书-V1.1-Claw-Family-Workflow-Integration.md`（Decision/Flow/Governance 权威分离背景）。
5. `ai4swe-buaa-exchange-20261225.md`（DevClaw v12 动态流程剖面及截至当时的事实基线）。

### 技术参考

- LangGraph Interrupts: <https://docs.langchain.com/oss/javascript/langgraph/interrupts>
- LangGraph JS/TS: <https://docs.langchain.com/oss/javascript/langgraph/thinking-in-langgraph>

### 评审限制

本文件是依据所提交的设计材料及前述评审形成的**架构评审意见**；并未针对 DevClaw、claw-workflow 或 claw-gov 当前代码完成独立安全审计、运行基准复测或实际工时验证。因此不把文档描述的预期能力视为当前生产事实，也不将 4–6 周视为已审批的交付承诺。
