# claw-workflow v1.0.0-GA 第二轮独立架构评审结论（摘要版）

> **评审日期**：2026-12-30  
> **评审对象**：`claw-workflow-v1.0.0-GA-r1-for-review-20261230.md`  
> **评审性质**：第二轮独立技术与架构评审，重点审查第一轮意见的落实情况、剩余风险与 GA 范围  
> **评审结论**：**Conditional Go — 批准 G0 与最小原型，要求修订核心契约后再冻结实施规格；不批准直接发布 v1.0.0-GA。**  
> **状态说明**：本文为评审意见总结，不代表项目 ADR 已批准、代码已实现或生产迁移已获授权。

## 1. 执行摘要

**r1 的方向正确，而且较初版有实质性提升，但仍需要 r2 修订。**

第一轮提出的关键问题已得到正面回应：区分流程结构检查、过程不变量、治理授权及结果验证；首发采用一个引擎；区分计算回退、幂等重试、补偿与不可逆副作用；引入 Workflow Profiles、渐进迁移与分层 Release Gate；收缩“学术空白”“唯一性”等未经证实的创新叙事。

第二轮评审发现，新的主要风险已经从**定位与职责混乱**转移到**通用模型是否成立、语义是否精确、运行时边界是否可靠、GA 范围是否可控**。

**核心判断：** claw-workflow 应当保持为“小而稳定的 Workflow 语义、组合及执行控制层”；以 DevClaw 动态流程剖面为首个参考场景，依赖 claw-decision 的决策建议、claw-gov/宿主的授权与强制执行、claw-eva/未来 claw-verify 的质量与结果验证、既有 Ledger/graph/obs 的证据与观测，避免建设重复权威。

## 2. 第二轮正式评审决议

| 评审项 | 结论 | 说明 |
|---|---|---|
| 战略定位与项目方向 | **Accept** | 通用 Agentic Workflow 组合与执行控制的定位合理 |
| 创新性主张 | **Accept with Clarification** | 可作为实证研究假设，不得宣称已经证明学术独创性 |
| G0 架构实验及最小原型 | **Go** | 可立即开展 DSL、Profile、Invariant 与 Shadow 验证 |
| 公开 Core 契约冻结 | **Request Changes** | Profile、Recovery、状态与运行约束等模型需修订 |
| DevClaw v12 Shadow 试点 | **Conditional Go** | 必须保持无副作用、可对照、可回退及既有治理约束 |
| 生产执行切换 | **需单独验收** | 不因原型完成或 GA 路线图存在而自动批准 |
| v1.0.0-GA 正式发布 | **Deferred** | 达到稳定性、安全、兼容与真实案例 Release Gate 后再批准 |

## 3. r1 已解决的问题（予以认可）

1. **四类责任分离**：Structural Validation、Process Invariant Verification、Governance Authorization、Result & Evidence Verification 各有主责，Flow 不成为第二个 Policy Engine 或评估平台。
2. **单引擎首发**：先以 LangGraph JS/TS 作为候选后端验证，跨引擎等价另设成熟度门槛，不阻塞首期。
3. **恢复安全意识增强**：已不再将 Sherlock 的计算状态回滚直接等价为外部副作用回滚。
4. **引入 Profiles 与 Invariants**：将 Full/Core/Lite 等动态流程剖面和风险升级纳入设计，回归 DevClaw 真实需求。
5. **迁移路径可控**：Shadow、Golden Trace、Canary、Conformance 与旧 Harness 回退成为明确要求。
6. **研究叙事收敛**：承认 Auditable Agents、Policies on Paths、AgentSpec 等相邻工作已存在，不再宣称审计/治理领域“无人占据”。

## 4. 第二轮核心问题与修订要求

### P0-1：Profile 必须领域无关化

**问题**：r1 在公共 `WorkflowSpec` 中固定 `profile: 'full' | 'core' | 'lite'`。这些是 DevClaw 可采用的领域名称，不能成为跨 WorkClaw、SciClaw 等宿主的通用框架枚举。

**修订**：将 `WorkflowSpec`（公共流程定义）、`WorkflowProfile`（领域可扩展的流程配置/变体）和 `WorkflowRunBinding`（运行时冻结的 Spec/Profile/不变量版本）分开。建议独立表达：

- **任务形态**：milestone、feature、bugfix、hotfix 等，由宿主定义；
- **风险等级**：DevClaw T1–T4 或宿主自己的治理风险模型；
- **流程覆盖**：Full/Core/Lite 等，由具体领域根据适用性规则构造。

**原则**：任务类型决定工作内容；风险等级决定必须满足哪些约束；Profile 决定如何组织活动。不得通过 Profile Override 任意删除必需活动与审批。

### P0-2：Recovery 应拆分正交维度

**问题**：`computation | idempotent | compensable | irreversible` 并非严格互斥的四类。同一个 Activity 既可能具有外部副作用，又可能支持幂等重试及补偿。

**修订**：分别建模：

- `effectKind`：纯计算 / 外部副作用；
- `retryMode`：可幂等重试 / 人工处理 / 禁止自动重试；
- `idempotencyKeyRef`：下游实际接受并执行去重的键；
- `compensationRef`：可验证的补偿动作；
- `reconciliationRef`：超时或网络中断后的结果核对方式。

新增 `UNKNOWN_OUTCOME`：外部动作可能已执行但结果不明时，必须先核对外部状态，不能直接重试。补偿操作不等于“撤销历史发生事实”。

对 LangGraph `Interrupt/Resume`：**不能无保护重放不可逆副作用**，但可在副作用前中断审批或在副作用后从安全节点恢复；不应一律禁止不可逆活动使用中断机制。

### P0-3：静态不变量检查与运行时强制必须分层

**问题**：WorkflowSpec 静态检查通过，只能证明约定模型与假设下的路径结构性质，无法阻止 Agent 绕过 Flow，直接调用受保护工具，也不能证明真实产物和证据有效。

**修订**：建立三重边界：

1. **编译阶段**：校验结构、必要步骤、路径约束、Profile 裁剪合法性；
2. **运行阶段**：每次 Transition 校验当前状态、预算、证据引用及有效的不变量；
3. **宿主受保护执行点**：claw-gov/DevClaw Role Gate 对实际工具调用进行最终强制校验。

对循环、动态条件、外部等待和 Agent 非确定性，应明确有限状态模型的可证明边界，不能声称简单图遍历就能证明所有流程终止。

### P1-4：Activity 状态与指标口径需精确

**问题**：把所有 `SKIPPED` 都视为违规过于粗糙；`NOT_APPLICABLE` 不计入阶段完成率可能造成“裁剪越多完成率越高”的指标失真。

**修订**：区分 `COMPLETED`、`NOT_APPLICABLE`、`NOT_SELECTED`、`OMITTED_BY_PROFILE`、`BLOCKED`、`UNAUTHORIZED_SKIP`。这些属于 Activity/路径适用性语义，不应直接混入 WorkflowRun 11 状态。

`NOT_APPLICABLE` 与剖面裁剪必须有谁批准、依据什么规则及对应 Spec/Profile 版本的可追溯记录。N/A 可从“适用活动完成率”分母排除，**但任务本身仍须纳入任务级成功率统计**。

### P1-5：Spec 冻结不能冻结失效的授权

`specHash`、ProfileHash、Activity/Predicate/依赖版本应固定单次运行的执行配置，以支持追溯和重放；但实际执行受保护工具时必须检查**当前有效政策及授权**，不能因为旧 Run 已冻结就沿用已经撤销的许可。

### P1-6：区分旧系统事实与目标规范

DevClaw 旧 Harness 的**实际行为基线**（Observed Behavior Baseline）与未来经批准的**规范性过程契约**（Normative Process Contract）应分开。

对“本来不该变化”的行为建立 Golden Trace 等价测试；对现有流程债务或错误路径，提供经评审的修正规格，而不能为了实现等价把缺陷固化。回退只承诺**已定义的安全切换点**，不承诺任意时刻撤销已完成的外部不可逆操作。

## 5. 对 N1–N8 的评审答复汇总

| 问题 | 评审结论 |
|---|---|
| **N1 创新性** | 研究假设成立，但并非已证明独创；应研究 Governance-Preserving Adaptive Agentic Workflows，并与软件过程线、流程合规等既有工作比较。 |
| **N2 Auditable Agents 是否隐含 Profile** | 没有直接定义 Profile，但其生命周期覆盖、政策可检查性、证据完整性等维度对 Profile 裁剪提出重要约束。 |
| **N3 Full/Core/Lite 是否够** | 作为 DevClaw 首期演示足够；通用 Core 应允许领域自定义，并拆开任务形态、风险与生命周期覆盖维度。 |
| **N4 风险升级能否回退** | 永久禁止降级过严；建议“自动升级允许、自动降级禁止、经重新评估与明确批准后可降级”，历史审计不可改写。 |
| **N5 如何降低 B 组实验成本** | 保留小范围 **B-lite**：直接 LangGraph 实现一个有分支/审批的子流程，与 A（原 Harness）、C-lite（Flow）对照，不必复制全部 9 stages。 |
| **N6 增量收益指标是否足够** | 不够；需补 Profile 选择错误率、不变量违规、越权数、端到端成本、恢复一致性、证据覆盖、引擎兼容与跨宿主适配成本。 |
| **N7 17 项能力是否过宽** | 是。长期清单可保留，但要按原型、v0.1、v0.2、v0.3、GA 分层；安全底线不能随功能范围缩减。 |
| **N8 最小闭环选哪三项** | ① Profile-aware Workflow Definition；② Invariant-preserving Workflow Control；③ DevClaw Shadow Execution & Conformance。 |

## 6. 推荐最小可演示闭环（MVP）

### MVP-1：Profile-Aware Workflow Definition

从一个公共 `WorkflowSpec` 派生**至少两个** DevClaw 领域剖面；支持活动、条件转移、版本固定与基本静态校验。证明动态流程不再依赖硬编码的单值 `nextSubStage` 链。

### MVP-2：Invariant-Preserving Workflow Control

裁剪/切换 Profile 时校验必需步骤、适用性依据、治理授权引用、最低验收与风险升级要求。**实际授权仍在 claw-gov 和宿主受保护执行点完成。**

### MVP-3：DevClaw Shadow Execution & Conformance

单引擎、无真实副作用地运行候选剖面，与旧 Harness 相同任务输入、历史轨迹及规范性流程契约对照；演示任务风险提高时由简化流程升级到更严格流程，保留明确回退路径。

**MVP 的完整逻辑**：定义流程 → 检验约束 → 影子执行与差异报告。此阶段不需要自动 Workflow 生成、完整 Saga、双生产引擎或 Sherlock 式复杂选择性验证。

## 7. 建议的版本分配与 Release Gates

| 阶段 | 核心能力 | 准入/出口证据 |
|---|---|---|
| **G0** | 当前 DevClaw 流程核验；Profile DSL 试写；A/B-lite/C-lite 实验；架构 ADR | Spec 能表达真实合法路径，职责不重复，最小对照可运行 |
| **v0.1** | Spec/Profile、静态与必要不变量检查、单引擎、基本状态、Golden Trace/Shadow | 受保护路径无越权；流程可比对；状态与版本绑定明确 |
| **v0.2** | DecisionPort、风险升级、受限动态路由、幂等/补偿/未知结果处理、故障注入 | 动态执行不绕过治理；恢复可解释、可核对、可控 |
| **v0.3** | A/B、过程+结果双轨评估、流程候选晋升、评估优化 | 有基线对照、真实成本、失败样本及批准/回滚记录 |
| **v1.0.0-GA** | 稳定公开 API、已声明支持的后端与契约、安全回归、真实案例、开源维护流程 | 通过各项 Release Gates；不能按日期自动批准 |

成熟度声明单独分为：**Core Stable**、**DevClaw Integration Ready**、**Family Validated**。第二个真实宿主未接入时，可对已验证 Core / DevClaw 集成范围发布版本，但不得宣称“跨宿主已验证”。

## 8. G0 比较实验与价值否证

建议以同一低风险、具条件分支的真实 DevClaw 子流程进行三组对照：

| 组别 | 实现 | 检验目的 |
|---|---|---|
| A | DevClaw 原 Harness | 旧行为、性能、安全与维护基线 |
| B-lite | 直接 LangGraph 实现相同子流程 | 测量通用执行框架已经提供的价值 |
| C-lite | claw-workflow 实现相同子流程 | 测量家族流程契约的独立增量价值 |

三组使用相同活动 Mock、任务输入和治理 Fixture。比较新增 Profile/修改分支的工程工作量、过程不变量、失败路径、安全测试、路由开销和可维护性。

**否证条件**：如果 C 相对 B 没有可观察的安全一致性、契约复用或维护价值，而只是在 DSL 行数上更短，应收缩独立 Core 的抽象范围，避免重新包装已有引擎。

## 9. r2 必须落实的修改清单

- [ ] **P0**：Profile 不再是 Core 固定枚举；Spec/Profile/RunBinding 分开。
- [ ] **P0**：Recovery 拆分副作用、幂等、补偿与结果核对；引入 `UNKNOWN_OUTCOME`。
- [ ] **P0**：明确定义编译期证明范围、运行时检查和宿主 PEP 的强制边界。
- [ ] **P1**：完善 Activity 适用性/省略状态，重做任务与步骤指标口径。
- [ ] **P1**：Spec 版本钉住与当前有效授权分开处理。
- [ ] **P1**：按 Prototype / Stable / GA 重新分配能力，不将 17 项全部列为同级首发必备项。
- [ ] **P1**：完成 A/B-lite/C-lite 最小对照，并纳入软件过程线与流程合规相关工作。
- [ ] **P1**：分离 Observed Behavior Baseline 与 Normative Process Contract，回退只能从已定义的安全切换点执行。

## 10. 与 DevClaw v12 的关系

DevClaw v12 规划目标为 **Governed, Verifiable and Self-Improving Autonomous Software Engineering System**。claw-workflow 可以与 v12 **并行研发、按成熟度渐进接入**，不需要等 v1.0.0-GA 才启动 v12。

建议 v12 的首个 Workflow 集成门槛是：**两个可用 Profile、共享必要不变量、可追溯的路径选择与风险升级、与既有 Role Gate/验收/证据系统集成、Shadow/Canary 验证及安全回退**。

责任边界保持：

> **Decision recommends. Flow orchestrates. Governance authorizes. Runtime executes. Evidence verifies.**

claw-workflow 不独立重造决策模型、治理授权、验收体系、证据账本、图数据库或持久执行引擎。

## 11. 终局评审结论

**Conditional Go。**

- **批准**：项目方向、G0、三能力 MVP、DevClaw 只读/无副作用 Shadow 试验。
- **要求修改**：Profile 通用数据模型、Recovery 与副作用边界、不变量验证/执行强制分层、指标口径及版本发布范围。
- **暂缓批准**：冻结 Core 公共接口、生产流程大规模切换、v1.0.0-GA 正式发布。

**核心建议**：以“动态流程剖面 + 必要过程不变量 + DevClaw 实际对照”证明 claw-workflow 的价值，而不是一次性扩建所有验证、可靠性和优化能力。只有经实证证明该层相对于直接使用成熟 Workflow Engine 具有独立收益，才持续扩大其开源公共能力。

---

## 附：评审依据与范围

1. `claw-workflow-v1.0.0-GA-r1-for-review-20261230.md`：本次主要评审对象。
2. `claw-workflow-v1.0.0-GA-preliminary-for-review-20261230.md`：初版计划与问题背景。
3. `claw-workflow-v1.0.0-GA-独立架构评审意见-2026-12-30.md`：第一轮评审。
4. `claw-decision-独立开源项目启动计划书-V1.1-Claw-Family-Workflow-Integration.md`：Decision / Workflow / Governance 职责与跨仓契约。
5. `ai4swe-buaa-exchange-20261225.md`：DevClaw 12 月实践与动态流程剖面方向材料。
6. 本次对话中的第二轮独立评审意见：本文为其**总结提炼**，不是对原评审正文逐字转录。

> 所涉 DevClaw 当前代码、真实集成状态、实验性能、后端能力尚须在 G0 通过仓库审计及测试确认；所有接口示意及发布条件仍属于建议。
