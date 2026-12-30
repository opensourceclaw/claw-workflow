# claw-workflow v1.0.0-GA 独立架构评审意见

> **评审日期：** 2026-12-30  
> **评审结论：** **Conditional Go（有条件批准项目启动，要求修订 GA 方案）**  
> **评审对象：**《claw-workflow v1.0.0-GA 初步计划（送第三方评审版）》  
> **参考背景：** claw-flow v0.1.0–v0.3.0 路线图、claw-decision V1.1、DevClaw v12 动态流程剖面方向及 DevClaw × AI4SWE 交流材料  
> **文件性质：** 独立架构评审意见；属于建议与评审结论，不代表项目治理机构已正式批准相关 ADR、发布或排期。

---

## 一、总体评审结论

**项目方向正确，值得启动实施；但不建议按当前草案直接批准 v1.0.0-GA 范围与发布日期。**

这份方案最有价值的变化，是从抽象的 Workflow 框架设计转向解决 DevClaw 的真实问题：针对大里程碑、Bug 修复和小功能增量，允许选择不同的流程剖面，同时保留既有治理与证据约束。

但是，当前草案仍有几项关键缺陷：

1. 将流程定义的正确性、执行可靠性、治理合规和结果验证混为一谈。
2. 将研究论文提出的验证优化方法，过快上升为 GA 必须具备的产品能力。
3. 同时要求多引擎等价、又要求首期只实现一个执行引擎，验收条件相互冲突。
4. 试图用完整九阶段建模证明项目启动合理性，却没有优先定义真正需要的 `full / core / lite` 动态剖面机制。
5. 尚未为 v12 制定一个独立于 claw-workflow v1.0.0-GA 的最小集成门槛。

### 1.1 综合评审结果

| 评审维度 | 结论 | 说明 |
|---|---|---|
| 战略定位 | **认可** | 通用 Agentic Workflow 组合与执行控制 |
| 技术架构 | **需修订** | 需要收敛执行适配与权威边界 |
| 论文依据 | **部分成立** | 论文有价值，但部分推论超出证据 |
| v1.0.0-GA 范围 | **不批准当前范围** | 验收矛盾且高风险功能过多 |
| DevClaw v12 集成 | **支持先行试点** | 不必等待完整 GA |
| 开源成熟度 | **待证明** | 独立运行与跨宿主价值仍需实证 |

**推荐决议：** 批准独立项目的架构实施、WorkflowSpec 验证及 DevClaw Shadow/Canary；保留 v1.0.0-GA 作为目标，但以可验证的 Release Gates 决定何时发布，不将它与 v12 启动强行绑定。

---

## 二、最重要的六项问题

| 优先级 | 评审发现 | 修改要求 |
|---|---|---|
| **P0** | 将 Sherlock 的结果验证与 `PolicyPort` 授权混淆 | 拆分授权、质量验证和证据充分性 |
| **P0** | M1 要求两个 Adapter，X5 又认为一个足够 | 明确单后端首发与可移植性验证的不同成熟度 |
| **P0** | 认为“已验证输出”必然可以回滚 | 增加外部副作用、补偿和不可逆操作边界 |
| **P0** | 未定义动态流程剖面的核心不变量 | 建立 Profile Selection + Mandatory Invariants |
| **P1** | 将三阶段全部打包成一次 GA | 恢复递进发布和独立验收 |
| **P1** | 声称过程审计研究空白、部分论文具有唯一性 | 修正学术创新性表述，并扩充相关工作 |

这些不是单纯的文档措辞问题。其中前四项如果不解决，会直接影响安全边界、运行语义或产品能力设计。

---

## 三、三篇论文的独立核查结果

三篇核心论文均与 claw-workflow 相关，但草案对其工程价值的解释需要调整。

| 文献 | 评审意见 | 应如何使用 |
|---|---|---|
| [PayPal：A Declarative Language for Building And Orchestrating LLM-Powered Agent Workflows（arXiv:2512.19769）](https://arxiv.org/abs/2512.19769) | **适合借鉴 DSL 架构。** 论文报告了实际业务中的开发和部署效率收益，但没有证明其 DSL 可以直接覆盖 DevClaw 的复杂治理语义。 | 作为 Spec/Implementation 分离和 A/B 实验的参考 |
| [Birmingham：Why Agentic Workflows Fail: A Taxonomy Derived from Literature and Empirical Data（arXiv:2610.17418）](https://arxiv.org/abs/2610.17418) | **适合设计故障分类。** 它提供失败定位框架，不直接定义审计证据充分性的标准。 | 作为 Failure Taxonomy 与诊断覆盖率的依据 |
| [Sherlock：Reliable and Efficient Agentic Workflow Execution（arXiv:2511.00330）](https://arxiv.org/abs/2511.00330) | **适合研究选择性质量验证。** 其验证器不是治理授权引擎，推测执行与回滚也有适用边界。 | 作为验证成本优化的研究参考，不直接作为强制授权架构 |

### 3.1 PayPal 论文的日期与唯一性表述需要修订

论文正文标有 2025 年 11 月 10 日，arXiv 首次提交记录则为 2025 年 12 月 22 日，两者可以并存，但应明确日期口径。

论文报告的 60% 开发时间减少、3 倍部署速度提升和低于 100ms 的编排开销，是其特定实现与实验的结果，不能直接迁移为 claw-workflow 的性能验收目标。

此外，“唯一一篇在生产环境验证过声明式 Workflow DSL 的论文”属于无法由当前文献检索充分证明的排他性判断，建议删除。

### 3.2 Birmingham 的 397 不是 397 篇论文

原文是 **397 条文献来源的失败记录**，以及 **1,196 条 GitHub 来源的失败事件**。论文明确强调，两类样本的差异不能用来估计真实总体故障发生率。

因此，不能据此直接要求 claw-workflow 在执行阶段记录最多证据，或者用失败分类字典作为完整的证据充分性标准。

### 3.3 Sherlock 的“回滚”主要是计算结果回滚

论文通过撤销受错误上游结果影响的推测性节点结果并重新执行，实现性能与正确性的平衡。这并不等价于撤销一个已经发生的 Git Commit、PR、部署或外部 API 副作用。

在 DevClaw 的生产执行路径中，不能未经修改直接采用其推测执行和回滚方式。

### 3.4 草案关于学术空白的判断需要实质性修正

草案认为 197 篇样本中没有以过程审计和可信证据链为主要贡献的研究，进而将这一方向视为尚未被占据的空白。

**这个结论目前不能成立。** 已有相关工作包括：

- [Auditable Agents（arXiv:2604.05485）](https://arxiv.org/abs/2604.05485)：讨论 Agent 审计能力的多个维度，包括过程覆盖、政策可检查性、责任归属和证据完整性。
- [Runtime Governance for AI Agents: Policies on Paths（arXiv:2603.16586）](https://arxiv.org/abs/2603.16586)：将 Agent 执行路径视为治理对象。
- [AgentSpec（arXiv:2503.18666）](https://arxiv.org/abs/2503.18666)：研究基于 DSL 的运行时约束与强制执行。
- [Open Workflow Specification](https://open-workflow-specification.org/)：提供与执行引擎解耦的通用 Workflow DSL 方向。
- [Agentic Workflow Protocol v1](https://agenticworkflowprotocol.org/specification/v1/)：定义工作流、工具权限、审计事件与决策轨迹等内容；成熟度与采用情况需另行评估。

建议将创新性主张收敛为：

> **面向受治理的自主软件工程，研究可动态裁剪的 Agentic Workflow 如何保持授权不变量、验证要求与证据连续性。**

这个命题更具体，也更适合建立可证明的差异化。

---

## 四、最重要的架构修正：把四种验证分开

草案的一句话结论是：“既有计划解决怎么定义 Workflow，但没有解决怎么证明定义没做错。”

这一方向合理，但需要更精确地定义“没做错”的范围。

| 验证层次 | 主要检查什么 | 建议责任归属 |
|---|---|---|
| **Structural Validation** | 节点、边、可达性、循环上界、输入输出类型 | claw-workflow |
| **Process Invariant Verification** | 必要流程步骤、版本与路径约束是否被遵守 | claw-workflow + 宿主契约 |
| **Governance Authorization** | 主体是否有权执行具体动作 | claw-gov / DevClaw Role Gate |
| **Result & Evidence Verification** | 产物是否正确，测试与验收证据是否充分 | claw-eva、宿主验收与未来 claw-verify |

**正确的 WorkflowSpec 不代表 Agent 产物正确。** 静态检查只能证明在明确的模型和假设之下，流程符合结构及过程约束。

**授权检查不等于质量验证。** 授权是安全约束，质量验证可以依据风险、传播影响及业务需求选择不同的验证强度。

### 4.1 建议的目标架构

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

> **注意：** claw-verify 接口为未来预留，不代表其 API 或实现状态已确认。受保护工具的最终强制执行必须留在宿主/Runtime，不应仅依赖 Flow 内部状态。

---

## 五、对草案提出的 11 个问题逐条答复

### 5.1 文献选择与形式化验证（Q1–Q3）

**Q1：三篇论文是否最优？**

**答：合理，但不足以作为完整 GA 的理论基础。** 三篇分别覆盖 DSL、失败分类和验证成本，缺少对 Workflow 不变量、治理连续性和流程裁剪的直接研究。应保留三篇，再增加 Open Workflow Specification、Lean4Agent、Auditable Agents 和 AgentSpec 作为对照。

**Q2：排除 Lean4Agent 是否合理？**

**答：不引入 Lean4 作为首发强制依赖是合理的，但不应排除轻量形式化验证。** 可以先用图遍历、有限状态探索、属性测试及不变量检查完成第一层验证；Lean4 作为后续高保证场景的可选研究路线。

推荐分层验证路线：

1. **Schema Validation**：检查结构、字段、类型和引用完整性。
2. **Graph & State Validation**：检查不可达节点、无界循环、非法转移和死锁候选状态。
3. **Invariant Checking**：对有限状态模型检查必需审批、验收与执行顺序约束。
4. **Trace Conformance Testing**：用 DevClaw 的真实流程轨迹检验模型与执行的一致性。
5. **Optional Formal Verification**：复杂或高风险路径需要更强保证时，评估 TLA+、SMT 或 Lean4。

可以建立的过程不变量示例：

- 进入 RELEASE 前，必须满足该发布路径要求的测试与验收条件。
- 某步骤标记为 `NOT_APPLICABLE` 时，必须具有有效的适用性判定依据。
- 工作流暂停后重新执行受保护操作，不能直接复用已经失效的授权。
- 自动选择的简化流程，不得跳过该任务所需的强制验证。

上述检查仅能在约定抽象与假设下保证流程结构和状态条件，**不能单靠流程图证明实际测试结果真实有效**。

**Q3：是否遗漏同时覆盖 Spec、可靠性、治理的工作？**

**答：有。** Open Workflow Specification 提供通用流程语义；AgentSpec 与 Auditable Agents 关注运行时约束和审计；Lean4Agent 关注流程结构及语义一致性。它们不一定在单个系统中覆盖全部三者，但足以证明当前相关工作分析需要扩展。

### 5.2 计划结构与工期（Q4–Q6）

**Q4：是否合并 v0.1–v0.3 为 GA？**

**答：不建议直接合并发布。** 可以把 v0.1–v0.3 作为 GA 的能力来源，但必须保留独立 Release Candidate 和阶段性验证。GA 应是质量状态，而不是功能范围的简单合并。

建议区分三个成熟度层次：

| 成熟度 | 应满足的条件 |
|---|---|
| **Core Stable** | Spec、静态验证、单后端、状态控制和独立运行稳定 |
| **DevClaw Integration Ready** | 九阶段 Reference Workflow、动态剖面、治理负测、Shadow/Canary 与回滚通过 |
| **Family Validated** | 第二个真实宿主接入，证明跨域流程契约能够复用 |

若第二个宿主尚未接入，也可以为已验证的独立 Core 和 DevClaw 集成版本发布 GA，但不能宣传“跨宿主已验证的 GA”。

**Q5：DSL 试写是否足够早？**

**答：应当是正式 Core 实现之前的第一个架构实验。** 不需要先建立完整项目框架。先清点当前 DevClaw 的真实执行状态、分支和治理要求，再试写 WorkflowSpec，并用具体反例验证表达力。

**Q6：18–24 周是否现实？**

**答：作为 1–2 人完成原型与核心集成的粗估可以讨论；作为完整 GA 交付承诺偏乐观。** 多引擎等价、动态流程、故障注入、A/B、版本迁移与安全验证会显著扩大测试矩阵。建议改为按门槛逐阶段估算，不以时间自动批准 GA。

### 5.3 三个风险判断（Q7–Q9）

**Q7：PayPal 的 50 行替代 500 行是否不适用于 DevClaw？**

**答：怀疑合理，但不能事先判定不成立。** DevClaw 的流程异构性更强，不能直接照搬其简化比例。应比较声明式代码量、需要外部实现的逻辑量、修改步骤所需工作量及完整测试成本。

**Q8：失败观测偏差的解读是否过度？**

**答：部分过度。** 论文支持“不同来源的失败可见性有偏差”，但不能推出“规划失败不留痕迹”是主要原因。正确的工程要求是主动采集规划依据、候选路径、执行偏差和验证反馈，而不是声称可以捕获一切不可见失败。

**Q9：选择性验证与合规刚性如何平衡？**

**答：必须把授权检查与正确性验证分开。** 强制授权和必要验收不能因成本被跳过；可选的质量检查、重复验证和额外模型验证可以按风险与传播影响选择性执行。

建议原则：

> **Mandatory Controls Are Invariant; Optional Verification Is Risk-Adaptive.**

即强制控制不能被优化掉，但额外验证的覆盖范围和强度可以动态优化。

例如，低风险代码格式调整可能不需要多模型交叉检查；影响核心权限控制的修改可能需要更严格的验证。但两者都不能绕过各自适用的授权边界和最低验收条件。

Sherlock 的验证失败回滚机制应首先用于无不可逆副作用的计算节点。对于创建 PR、修改仓库、发送外部请求等行为，应使用明确的幂等、补偿或人工恢复策略。

特别注意：LangGraph 的 Interrupt/Resume 在特定情况下会重新执行节点内 Interrupt 之前的代码，不能把暂停恢复理解为从原代码行无副作用地继续。参考：[LangGraph Interrupts 文档](https://docs.langchain.com/oss/javascript/langgraph/interrupts)。

### 5.4 与 DevClaw v12 的关系（Q10–Q11）

**Q10：与 v12 时间线如何对齐？**

**答：应该并行研发、分阶段接入，而不是等待完整 GA。** 截至 2026 年 12 月 30 日，距离计划中的 2027 年 1 月启动非常近。除非 v11.9–v11.11 和 L3 实际已经完成，否则不能合理地假定它们会全部在 2027 年 1 月前验收通过。当前材料没有提供其最新仓库状态，因此不能给出完成日期结论。

**Q11：v12 L4 是否依赖 claw-workflow？**

**答：如果 L4 包含基于任务风险的自主流程选择及调整，那么它需要 claw-workflow 的一个最小、经过验证的能力子集，但不必依赖整个 v1.0.0-GA。** 由于 L4 的正式定义尚未在评审材料中完整给出，下述属于建议门槛，而非现有规格事实。

| DevClaw v12 最小集成能力 | 建议门槛 |
|---|---|
| Workflow 建模 | 可版本化、可校验的流程定义 |
| 流程剖面 | 至少支持 Full 与一个受控简化剖面 |
| Decision 协同 | claw-decision 提供建议，Flow 校验路径，Gov 授权 |
| 风险升级 | 风险变化时能升级到更严格的流程 |
| 治理连续性 | 不因剖面裁剪而削弱必需的权限、验收及证据条件 |
| 回归与回滚 | 旧 Harness 对照、无副作用 Shadow、受控切换和恢复 |

v12 启动时不必具备两个生产级 Workflow Engine、完整自动流程生成、反事实分析或跨宿主验证。它需要的是**有实际价值、可控的动态流程能力**。

---

## 六、v1.0.0-GA 必备能力 M1–M9 的修订意见

原能力清单除范围偏宽外，还有几处具体契约问题：

- M4 写“9 个状态全部可达”，但附录状态图实际上列出 **11 个状态**。
- M5 写“7 个必填字段”，与原路线图中的 `ActivityAttempt` 字段清单需要重新对齐。
- M1 要求两个 Adapter 等价，X5 又认为一个 Adapter 足够。
- M7 将选择性验证点直接绑定到 `PolicyPort`，容易削弱治理职责分离。
- M8 没有区分计算状态回退与外部副作用恢复。

建议修改如下：

| ID | 建议处理 | 修订要点 |
|---|---|---|
| M1 | 修改 | v1 首发一个生产候选引擎；多引擎可移植性通过后续独立兼容性门槛验证 |
| M2 | 保留并强化 | 增加过程不变量与非法流程剖面的检查 |
| M3 | 保留并强化 | 除 `specHash` 外，还需固定 Activity、Predicate 和依赖的适用版本 |
| M4 | 修正 | 明确 11 个规范化状态及其有效转换；不要求每个状态在所有流程中实际可达 |
| M5 | 修改 | Workflow 保留关联字段；证据原始内容与完整性仍由已有证据系统负责 |
| M6 | 保留 | 失败分类映射到过程、能力与原因；允许 `UNKNOWN` / `INSUFFICIENT_EVIDENCE` |
| M7 | 拆分 | Mandatory Authorization 与 Optional Quality Verification 分开 |
| M8 | 重写 | 计算状态回退、幂等重试、补偿动作、不可逆副作用分别定义 |
| M9 | 保留 | 先离线 / Shadow A/B，再考虑受控生产试验 |

### 6.1 建议新增三个必备能力

| 新增能力 | 必要性 |
|---|---|
| **M10：Workflow Profiles** | 支持 Full / Core / Lite 或等价的任务类型剖面 |
| **M11：Profile Invariants & Escalation** | 流程裁剪不影响安全、授权及必要验收；风险升高时自动升级 |
| **M12：Incremental Migration & Conformance** | 与现有 DevClaw 流程差异验证及安全回退 |

这三项比“首发支持两个引擎”或“首发实现 Sherlock 式验证优化”更符合 DevClaw v12 的当前需求。

---

## 七、最值得调整的产品目标：动态流程剖面

DevClaw 的已知问题不只是九阶段硬编码，而是**同一套严格流程对所有任务形态的适配能力有限**。

根据 2026-12-25 架构交流材料，大里程碑适合九阶段全流程；Bugfix、小增量和功能分支则需要不同复杂度的流程剖面。

因此，第一批 Reference Workflow 不应只有一个九阶段模板，而应是一组共享治理不变量的流程剖面。

### 7.1 建议的 Workflow Profile 模型

| Profile（候选） | 适用场景（候选） | 目标 |
|---|---|---|
| **Full** | 大里程碑与重大变更 | 完整适用的生命周期 |
| **Core** | 常规功能增量 | 保留主要交付环节 |
| **Lite** | 低风险小型变更 | 精简非必要流程 |

三者共同遵守以下 **Shared Mandatory Invariants**：

- 身份与授权；
- 必需验证；
- 独立验收；
- 证据连续性；
- 风险升级。

> **注意：** Full / Core / Lite 是候选设计。实际剖面应由 DevClaw 当前代码、任务分类和治理规则确定，不能直接视为已经获准的流程。

### 7.2 动态化不等于任意跳过阶段

对于不适用阶段，必须明确标记 `NOT_APPLICABLE` 及其依据，而不是伪造 `COMPLETED`。

对于风险升级任务，应记录原剖面、触发原因、目标剖面和新增的必需流程约束。

否则 Workflow 变得灵活时，过程证据和交付指标反而可能失真。

### 7.3 GA 首发最有说服力的实验

| 对照组 | 实现方式 | 目的 |
|---|---|---|
| **A** | 当前 DevClaw 专用 Harness | 建立性能与可靠性基线 |
| **B** | 直接使用 LangGraph 构建相同流程 | 测量通用引擎自身贡献 |
| **C** | 使用 claw-workflow 构建相同流程 | 证明 Claw Family 抽象层的增量价值 |

重点不只比较执行成功率，还要测量新增剖面、修改条件分支、维护治理一致性、测试覆盖以及升级回滚的实际工程成本。

如果 C 相比 B 没有可观察的架构收益，就应重新审视 claw-workflow 的独立 Core 有多少是必要的。

---

## 八、建议调整后的里程碑与发布安排

不建议取消现有 v0.1.0–v0.3.0 路线图，而是让它们继续发挥渐进验证的作用。

| Gate / 版本 | 目标 | 发布 / 准入条件 |
|---|---|---|
| **G0：Architecture & DSL Feasibility** | 核验最新 DevClaw 流程代码、试写 Full/Core/Lite、明确过程不变量、完成引擎选型 Spike | 证明候选 DSL 能表达真实流程，不依赖领域语义硬编码 |
| **v0.1：Workflow Composition** | WorkflowSpec、Profile、Transition、基础 Validator、单引擎、DevClaw Golden Trace 和 Shadow | 现有受保护路径行为等价，基础剖面与安全约束测试通过 |
| **v0.2：Adaptive & Reliable Workflow** | DecisionPort、风险升级、受限动态路由、暂停恢复、故障分类、幂等和补偿契约 | 动态路径和故障注入无法绕过现有治理与验收机制 |
| **v0.3：Evaluated & Optimizable Workflow** | A/B、过程与结果双轨评估、候选工作流版本、受控晋升，以及可选跨宿主验证 | 独立对照结果、可审计候选晋升与回滚流程 |
| **v1.0：General Availability** | 冻结公开契约、稳定支持范围、兼容性策略、安全声明、维护责任和真实案例 | 以实际稳定性与 Release Gate 为准，不按计划日期自动 GA |

v12 的开发可以在 v0.1 和 v0.2 验证期间并行推进，但生产级流程迁移必须使用通过对应安全和兼容性测试的版本。

这与 2027 年 1 月开始 v12 架构开发并不冲突，也不需要人为压缩 claw-workflow 的 GA 验收。

---

## 九、正式评审决议建议

### Architecture Review Decision — 2026-12-30

| 审议事项 | 建议结论 |
|---|---|
| 项目战略定位 | **Accept** |
| 独立开源项目启动 | **Conditional Go** |
| 三篇论文作为设计依据 | **Accept with Revision** |
| 当前 GA 必备能力 M1–M9 | **Request Changes** |
| 18–24 周 GA 交付承诺 | **Not Approved** |
| DevClaw v12 受控集成 | **Conditional Go** |
| v1.0.0-GA 正式发布 | **Deferred Pending Evidence** |

建议修订版草案至少落实四项架构变化：

1. **增加 Workflow Profile 与过程不变量作为核心功能。**
2. **拆分 PolicyPort 和质量验证接口。**
3. **调整单引擎与跨引擎可移植性的承诺。**
4. **以 DevClaw 真实流程对照作为各阶段的准入证据。**

### 9.1 最终评审意见

**claw-workflow 不应该成为另一套独立的可信治理和验证平台。** 它的责任是让流程灵活且保持正确的控制结构；claw-decision 提供决策建议，claw-gov 维持授权边界，claw-verify / claw-eva 提供验证能力，既有 Ledger 负责过程证据。

如果这一架构能够落地，DevClaw 有机会实现一个重要转变：

> **从“所有开发任务被同一条硬编码流水线驱动”，转向“不同任务由不同的、可验证的 Workflow Profile 驱动，而必要的治理与问责约束始终保持有效”。**

这比单纯发布一个 v1.0.0 Workflow 框架更有价值，也更贴近 DevClaw v12 的核心定位：

**Governed, Verifiable and Self-Improving Autonomous Software Engineering System**。

**最终结论：批准方向，要求修改 GA 计划；优先让动态流程剖面和不变量验证成为可运行、可测量的工程能力，再决定独立开源项目何时达到 GA。**

---

## 附录：评审依据与阅读资料

### A. 项目内部资料

1. `claw-workflow-v1.0.0-GA-preliminary-for-review-20261230.md`（本次送审稿）。
2. `2026-10-26-claw-flow-v0.1.0-to-v0.3.0-architecture-roadmap.md`（历史新架构路线图）。
3. `claw-decision-独立开源项目启动计划书-V1.1-Claw-Family-Workflow-Integration.md`（双仓契约与职责边界）。
4. `ai4swe-buaa-exchange-20261225.md`（DevClaw 现状与动态流程剖面需求）。
5. `2026-10-26-claw-family-overview-for-chatgpt.md`（早期家族组件职责与架构基线）。

### B. 论文与技术资料

- [PayPal：Declarative Agent Workflows — arXiv:2512.19769](https://arxiv.org/abs/2512.19769)
- [Birmingham：Why Agentic Workflows Fail — arXiv:2610.17418](https://arxiv.org/abs/2610.17418)
- [Sherlock：Reliable and Efficient Agentic Workflow Execution — arXiv:2511.00330](https://arxiv.org/abs/2511.00330)
- [Auditable Agents — arXiv:2604.05485](https://arxiv.org/abs/2604.05485)
- [Runtime Governance for AI Agents — arXiv:2603.16586](https://arxiv.org/abs/2603.16586)
- [AgentSpec — arXiv:2503.18666](https://arxiv.org/abs/2503.18666)
- [Open Workflow Specification](https://open-workflow-specification.org/)
- [Agentic Workflow Protocol v1](https://agenticworkflowprotocol.org/specification/v1/)
- [LangGraph Interrupts](https://docs.langchain.com/oss/javascript/langgraph/interrupts)

> **证据边界：** 本文中的项目现状依据提供的阶段性材料，未对最新私有仓库实施独立源代码审计。新能力、架构图、门槛和日程为评审建议；外部文献涉及的性能数字不应直接用作 claw-workflow 的产品承诺。
