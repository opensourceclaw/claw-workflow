# claw-flow 独立开源项目启动计划书 V1.0

## Agentic Workflow Composition & Control · Claw Family & Decision Integration

> **项目名称**：`claw-flow`  
> **英文定位**：**Composable Agentic Workflow Framework for Autonomous Agents**  
> **中文定位**：**面向自主 Agent 的可组合工作流定义与执行控制框架**  
> **项目口号**：**Decision recommends. Flow orchestrates. Governance authorizes. Runtime executes.**  
> **文档版本**：V1.0 — Independent Open Source Project Launch Proposal  
> **编制日期**：2026-10-26  
> **文档状态**：**独立开源项目启动与架构提案，待 G0 架构 ADR / Go–No-Go 评审**；不是已经实现的功能规格、已经获批的重构任务或已经发布的开源产品。  
> **项目形态**：拟采用**独立仓库、独立版本、独立开源发布、可独立使用的 SDK/核心库**；不以部署独立 HTTP 服务作为首期强制条件；通过可选 Adapter 集成 DevClaw、OpenClaw、claw-decision 和其他框架。  
> **拟采用协议**：Apache-2.0（正式开源前须完成已有代码权利归属、依赖与品牌名称核查）。  
> **首个参考宿主**：DevClaw 9-stage / 27-substage（历史结构参考）；WorkClaw、SciClaw、OrgClaw 为规划中的**潜在**后续消费方。  
> **产品路线**：v0.1.0 Workflow Composition → v0.2.0 Adaptive & Reliable Workflow → v0.3.0 Evaluated & Optimizable Workflow。  
> **与 claw-decision 的关系**：遵循《claw-decision 独立开源项目启动计划书 V1.1 — Claw Family & Workflow Integration》的 Advisory-Only 与可选 `DecisionPort` 约束；**两项目独立立项、独立发布，协作按接口成熟度推进**。

---

## 0. 执行摘要与建议立项决议

### 0.1 项目的核心问题

DevClaw 已形成具有实际业务规则和可信治理约束的软件工程 Agent 流程：9 stages、历史基线 27 substages，以及多角色、门禁、证据、评估和受限自治。今天的结构来自 DevClaw 的逐步专用演化。下一步要验证的不是能否用另一套工具“重画九个方块”，而是：

> **能否把 DevClaw 已经实证的复杂 Agent 工作过程表达为领域无关、可组合、可版本化、可安全执行和可评测的 Workflow，使宿主改变流程而不复制编排基础设施，并使 WorkClaw、SciClaw 等未来宿主能够复用同一套工作流语义？**

因此，`claw-flow` 作为独立项目的核心价值是：**定义和组合工作流、解释允许的流程路径、协调运行生命周期，并统一集成既有 Claw 能力**。它不再以抽取 Ledger/Gate/Receipt 代码作为唯一目的。

### 0.2 一句话架构定义

**claw-flow 是模型无关、领域无关、Agent Runtime 可适配的 Agentic Workflow Composition & Control 层**：以版本化 `WorkflowSpec`、`Activity`、`Transition`、`SubWorkflow`、`WorkflowRun` 为核心抽象，把工作流执行委托给经过验证的引擎，把概率判断、治理授权、执行拦截、证据、评估、观测与学习留给各自拥有者。

**独立开源不等于自研执行引擎。** 首期选择**一个**成熟开源执行后端做充分验证，优先进行 LangGraph JS/TS Spike；Temporal 是未来在真实持久性需求驱动下的候选，而不是 v0.1.0 的强制组成。

### 0.3 与 claw-decision V1.1 对齐的四句原则

1. **Decision recommends**：`claw-decision` 负责结构化概率判断、置信可靠性、弃权与后端模型选择，输出 `DecisionAdvice`；永不签发执行授权。
2. **Flow orchestrates**：`claw-flow` 负责当前 Workflow 的合法候选路径、状态依赖、条件转移、活动组合以及恢复请求；不能把建议自动当成合法新边。
3. **Governance authorizes**：`claw-gov` 与现有宿主治理规则提供政策判断，不能被流程分支或模型概率覆盖。
4. **Runtime executes**：OpenClaw/DevClaw 的受保护 Tool Boundary / Hook 是必须维持的强制执行边界；底层工作流引擎承担实际状态、调度与适用的持久执行能力。

**Evidence records; Evaluation judges; Learning proposes**：原始执行证据仍由 DevClaw Ledger/Receipt 等已有机制持有，claw-eva 负责质量评估，claw-rsi/rl 可提出未来优化候选，claw-graph 负责结构和谱系视图。

### 0.4 本次申请批准什么、不批准什么

| 本次建议批准 | 本次不予批准 |
|---|---|
| 独立开源项目的**筹备阶段**、仓库与许可证核查、G0 架构 ADR | 一次性重写 DevClaw 生产九阶段 |
| 领域无关 Core Contract 与引擎选型 Spike | 自研通用 Scheduler、Queue、Checkpoint Server |
| DevClaw 只读九阶段 Reference Spec / Golden Fixtures / Shadow | 用 Flow 创建第二个 Gov、Ledger、Graph 或 Eval 权威 |
| 一个低风险、可回滚的子流程 Canary（通过门禁后） | 将 claw-decision 的判断结果直接当生产执行授权 |
| 跨仓 `DecisionPort` Fixture 与版本/失败契约 | 在 claw-flow 未就绪前绑定 claw-decision 的独立发布 |
| 开源工程纪律和真实基准测量 | 未测量就宣传生产级、提速倍数或跨宿主 GA |

**建议决议：Go for architecture + independent core PoC + DevClaw Shadow; Conditional Go for controlled execution and OSS v0.1.0.** 每一阶段单独 Go/No-Go。

### 0.5 v0.1.0—v0.3.0 产品概览

| 版本 | 核心主题 | 对外能证明的能力 | 不应提前宣传 |
|---|---|---|---|
| **v0.1.0** | Workflow Composition | 领域无关 Spec/活动/路由/子流程；一个执行引擎；独立 Demo；DevClaw 九阶段只读建模、Shadow 与受控试点 | 生产级无条件持久执行、全九阶段已切流 |
| **v0.2.0** | Adaptive & Reliable Workflow | 有界动态调整、人工等待/恢复、故障处理、可选 DecisionPort 在线协同（经双方批准） | 任意自演化拓扑、决策建议自动授权、所有引擎可无损替换 |
| **v0.3.0** | Evaluated & Optimizable Workflow | 双轨评估、候选 Workflow 对照、受控晋升/回滚、与 RSI/RL 协同、跨宿主可验证适配 | 没有第二个真实消费方却声称家族级复用 GA |

---

## 1. 背景、已有事实与项目转向

### 1.1 三次定位演变

| 时间与依据 | 当时定位 | 主要判断 | 本 V1.0 的处理 |
|---|---|---|---|
| 2026-09-24《claw-flow v0.1 计划》 | 可信工作流共享内核 | 提取 DevClaw Ledger、SoleWriter、Gate、Receipt、Bundle；WorkClaw v0.2 触发 | 保留历史批准记录、T0 血缘/漂移资产；不再将 T1–T3 等同新 Workflow 产品 |
| 2026-10-25《可行性分析》 | 嵌入式 Agent 审计原语库 | 编排层竞争激烈；无真实第二消费方前不扩大抽取工程 | 吸收“避免造轮子、警惕无人消费”的风险纪律；原产品定位视为历史方案 |
| 2026-10-26《新架构路线图》及本轮讨论 | **Agentic Workflow Composition & Control** | 用通用 Workflow 表达 DevClaw 9-stage；复用现有智能/治理组件与执行引擎 | 作为**待 G0 ADR 批准的新方向**，本启动书将其转为开源项目实施与发布方案 |

历史计划不能静默改写。G0 必须给出“旧计划转归”ADR，记录哪些工作项保留、移交、废止或冻结及其理由。

### 1.2 已知基线与版本口径

**来源所述事实（尚未逐仓实测）**：

- v10.6.2 架构图展示 DevClaw 的 9 stages / 27 substages、九阶段职责、Run Ledger、Role Gate、OpenClaw Runtime 与相关 Claw 能力组件；这是**历史建模参考**。
- 2026-10-26 家族总览记载 DevClaw 为 v10.8.2 GA，具备 T1–T4 风险、L2.5 受限自治、Ledger/AuditBundle、跨仓 RSI 数据契约；当前版本的具体状态边、Hook 和 Substage 需要再审计源码。
- claw-flow 的旧研究和家族说明记载 T0 血缘抽取/双向 SHA 漂移锁成果，同时记载真实 claw-flow 消费方为 0；**T0 ≠ 可发布的 Workflow SDK**，实际仓库存在性、代码路径、Git 和测试状态必须重新确认。
- 2026-10-26 Agentic Workflow 摘要扫描对 196 篇论文进行关键词/摘要归类，显示自动生成、可靠性、成本与路由、过程评估等主题值得研究；这是**样本范围内的研究趋势**，不是本项目收益或行业市占率证据。
- `claw-decision V1.1` 已定义拟议的通用 `DecisionAdvice`、可选 Flow `DecisionPort`、弃权/缺证据/不可用语义和 Flow/Decision 独立发布原则。它仍属于待审批的启动提案，不应误读成两个仓库已经打通。

### 1.3 需要验证的战略假设及否证

| 编号 | 假设 | 最低可验证方法 | 若被否证的处理 |
|---|---|---|---|
| H1 | DevClaw 9-stage 可以用领域无关 WorkflowSpec 表达 | 从现有代码抽出黄金轨迹与约束，编译 9-stage 参考模板 | 收缩抽象或保留宿主专用 Harness |
| H2 | 工作流化降低新增/修改路径的工程成本 | 相同变更任务比较旧 Harness、直接使用选定引擎和 claw-flow 三种实现 | 若只是薄包装则停止独立层膨胀 |
| H3 | 治理与证据语义可无退化迁移 | 授权/风险/回执负向回归；Shadow/Canary | 任一受保护越权执行即阻断迁移 |
| H4 | 可与 claw-decision 形成无双权威的动态路由 | Fixture 验证候选约束、弃权、版本、新鲜度、PEP | 只保留离线/参考 Adapter，不允许实时自动路由 |
| H5 | 新宿主无需修改核心就能复用流程语义 | WorkClaw 或 SciClaw 的真实多活动闭环 | 不声称“跨宿主已验证”，可保留 DevClaw 专用价值 |
| H6 | 开源项目可以脱离 DevClaw 单独运行 | Standalone example、Mock Ports、独立 CI | 延后独立发布，先完成解耦 |

---

## 2. 使命、用户、产品范围与设计原则

### 2.1 使命与目标用户

为需要长期维护复杂 Agent 工作过程的开发者提供可复用的**流程描述、组合、受控执行与集成协议**；既可被 DevClaw 家族消费，也可被通用 Agent 应用独立使用。

目标使用者按优先级分为：

1. **首发内部验证者**：DevClaw 9-stage Harness 维护者，需要流程建模、变更测试、条件分支与渐进迁移。
2. **家族未来宿主**：WorkClaw、SciClaw、OrgClaw 等，需要领域步骤不同但流程语义相同的组合机制；目前仅是潜在用户。
3. **外部 Agent / Workflow 开发者**：希望把 Agent、工具、人机审批步骤组织为可验证 Workflow 的独立使用者；需要不依赖 Claw 家族的 SDK。
4. **框架集成者**：希望通过公开 Adapter/Port 对接现有执行引擎、治理/遥测/决策系统的维护者。

### 2.2 设计原则（必须写入根 README 与 ADR）

1. **Workflow-first, not Audit-first**：流程定义、依赖、分支和生命周期才是产品核心。
2. **Composition over Reimplementation**：组合成熟引擎与已有 Claw 组件，不自研第二个运行时/策略/账本。
3. **Single Authority per Concern**：引擎是运行状态权威；宿主治理与执行点是授权权威；Ledger/Receipt 是证据权威；Flow 提供抽象与关联视图。
4. **Deterministic Rules before Probabilistic Advice**：确定性分支只用规则；复杂语义选择可接入 `claw-decision`，其结果必须复核。
5. **Capability Honesty**：未在后端验证的暂停、长时持久化、取消、补偿等能力显式声明不支持。
6. **Version-Pinned & Reproducible**：运行绑定 `workflowId + specHash + engineAdapterRevision + activityRegistryRevision`；不在运行时无痕切换流程。
7. **Fail-closed at the Actual Boundary**：Flow 内部不得伪装成最终安全隔离，受保护工具仍由宿主 PEP 强制检查。
8. **Independent by Design**：Core 不要求安装 DevClaw、OpenClaw、claw-decision 或具体 LangGraph 包；后端依赖应通过隔离 Adapter 装配。
9. **Measure Before Claiming**：成本、质量、运行时开销、维护收益必须在同口径基线中评测。

### 2.3 v0.1.0 In Scope

- `WorkflowSpec`、`ActivitySpec`、`TransitionSpec`、`SubWorkflow` 的 TypeScript 类型、JSON Schema、Validator 与版本指纹。
- 活动注册表与基本执行上下文、输入输出契约、流程级与节点级生命周期视图。
- 顺序、确定性条件分支、明确上界的循环/重试、子流程；并行能力需经选中后端验证后再纳入承诺。
- 一个真实执行引擎 Adapter（选型前以 PoC 决定）、一个 Mock Engine 用于契约测试；Capability Matrix 与错误语义。
- 标准集成 Port：Policy、Decision（首期 Fixture）、Evidence Reference、Telemetry、Evaluation Result、Graph Projection（按批准范围）。
- 一个完全不依赖 Claw 家族的独立 SDK Demo；DevClaw 九阶段 Reference Spec 与选定子流程 Shadow/Canary。
- 开源仓库基础设施、文档、测试、许可、贡献流程、依赖检查与发布制品。

### 2.4 整个 v0.1.0—v0.3.0 的明确非目标

- 不自建通用 Scheduler、Durable Queue、分布式锁、Checkpoint 数据库或工作流 Server。
- 不复制 claw-gov 的政策判定权、DevClaw Role Gate 的强制机制、claw-sec 的安全扫描。
- 不成为新的权威 Run Ledger、Acceptance Receipt、AuditBundle、评估平台、Observability 后端或图数据库。
- 不自研概率决策模型和校准；`claw-decision` 的 `DecisionAdvice` 不是授权。
- 不自动改写运行中的受保护流程，不能绕过不可变版本/门禁来追求动态拓扑。
- 不以“能将 WorkflowSpec 编译为多个后端”作为跨框架可移植性的未经测试承诺。
- 不以把 9 stages 机械迁移到某框架作为成功本身；不能牺牲现有角色分工、风险门与独立验收。

---

## 3. 产业层次和独立开源价值主张

### 3.1 三种不同的“Workflow 能力”

| 关注点 | 行业典型解决方式 | claw-flow 应做什么 | 不应做什么 |
|---|---|---|---|
| Workflow Description & Composition | Graph/DAG、Activity、Conditions、Subgraph | 提供领域无关、可验证的家族/外部共用语义、规范化引用与模板组合 | 不发明与现有框架功能等价但无新增价值的 DSL |
| Runtime / Durable Execution | LangGraph、Temporal 等 | 在一个选定后端上实现已验证功能子集；管理规范化 Run View 与集成事件 | 不重复持久化与分布式调度 |
| Cross-cutting Governance / Evidence / Learning | 现有 Claw 家族组件与宿主 | 提供外部 Ports 和流程生命周期的触发与关联 | 不成为第二套所有权系统 |

### 3.2 与“直接使用 LangGraph”相比必须多出什么价值？

claw-flow 必须使以下能力可度量、可交付，而不是仅重命名 LangGraph API：

- **领域 Activity 的可复用组合**：相同流程结构能够装配不同 Agent/Tool/Service，而非依赖 DevClaw 业务函数。
- **跨组件生命周期契约**：Workflow 的运行事件、策略引用、Decision 建议、证据与评估引用保持独立版本协议。
- **稳态迁移保护**：为成熟 Harness 提供 Shadow、Golden Trace 对照、受控切流、回滚。
- **流程变更可核查**：SpecHash、规则依赖与候选分支的静态验证，以及受限优化发布机制。
- **跨领域适配成本下降**：第二个真实宿主使用时，Core 不增长领域专用节点或角色逻辑。

### 3.3 关键竞争/可行性判断

本项目不以“市场没有 Agentic Workflow 框架”为依据；相反，应承认成熟开源框架的现成能力。独立价值假设是**组合层、家族集成协议与迁移/验证机制**。若无法在 PoC 中证明增量价值，则项目应缩回为薄 Adapter / 参考模板，不应强行建立新商业或开源平台。

---

## 4. 家族职责边界与独立产品所有权

| 关注点 | 唯一主责任/权威来源（目标划分） | claw-flow 的合法职责 | 禁止重复 |
|---|---|---|---|
| Workflow 定义/流程合法性 | **claw-flow 管理的 Spec 与编译契约** | 版本化、依赖、路由、组合、状态规范化视图 | 宿主领域质量标准硬编码 |
| 运行状态/恢复 | **所选 Workflow Engine** | Adapter、Capability 检测、外部 Run View | 双写独立 Run State/Checkpoint |
| 领域活动/执行目标 | **DevClaw 等宿主** | 注册 Activity 与输入/输出绑定 | 内核硬编码 PLAN/CODE/TEST |
| 概率判断与模型路由 | **claw-decision** | 输入合法候选，检查 Advice 的版本/状态，合规选择路线 | 重新校准概率或签发授权 |
| 治理政策/风险授权 | **claw-gov + 宿主已有治理规则**（须清点最终裁决归属） | `PolicyPort` 接收允许/拒绝/待审状态 | 第二套 Policy Engine 或凭据签发 |
| 不可绕过的工具执行拦截 | **OpenClaw/DevClaw Tool Boundary、Role Gate** | 仅发起受约束的执行请求 | 以内部检查替代 PEP |
| 安全与身份防护 | **claw-sec / 宿主身份设施** | 受保护信息最小传递与接口验证 | 建立独立安全中心 |
| 权威过程证据/验收 | **既有 DevClaw Ledger/Receipt/AuditBundle** | 输出事件与 `evidenceRefs` / `receiptRefs` 关联 | 第二套 Ledger、伪验收事件 |
| 工作流/系统拓扑与谱系查询 | **claw-graph**（经 Schema 核验） | Spec/Run Graph 的关联投影 | 第二个图数据库与双向任意写图 |
| 观测指标与 Trace | **claw-obs / OTel** | 生命周期指标与关联 ID | 第二个 Metrics/Tracing 平台 |
| 质量评估与独立验收 | **claw-eva + 宿主独立验收** | 消费评价触发后续合法步骤 | 流程成功直接等于质量通过 |
| Workflow 改进候选与训练 | **claw-rsi / claw-rl** | 验证候选、受控执行已批准版本 | 自行训练/越权生产晋升 |

> `claw-gov` 与 DevClaw 原 Role Gate 的政策主责任仍需在 G0 联合 ADR 中清点；本表是**目标边界**，不假装历史双主问题已经被解决。

---

## 5. 整体技术架构：Independent Core + Engine Adapter + Optional Claw Ports

### 5.1 逻辑架构图（目标，不是实际导入关系）

```mermaid
flowchart TB
  subgraph H[Host and Domain Workflows]
    D[DevClaw SDLC 9-stage]
    W[WorkClaw / SciClaw / OrgClaw future]
    X[Standalone Agent Applications]
  end
  subgraph F[claw-flow Independent OSS]
    DEF[Definition Plane: WorkflowSpec / Validator / Version]
    CMP[Composition Plane: Activity / Transition / SubWorkflow]
    CTL[Control Plane: Legal Routing / Lifecycle / Signals]
    PORT[Integration Ports: Decision / Policy / Evidence / Obs / Eval / Graph]
    EA[Engine Adapter: one validated backend]
    DEF --> CMP --> CTL --> EA
    CTL <--> PORT
  end
  D --> DEF
  W --> DEF
  X --> DEF
  EA --> ENG[Selected Workflow Engine / Checkpointer]
  ENG --> RT[OpenClaw / Host Activity & Protected Tool Boundary]
  PORT <--> DEC[claw-decision: DecisionAdvice only]
  PORT <--> GOV[claw-gov: policy decisions]
  PORT -.-> EVD[Host Ledger / Receipt: authoritative evidence]
  PORT -.-> OBS[claw-obs / eva / graph / rsi]
  RT --> EVD
  RT <--> GOV
```

**约束**：上图中的治理、证据和观测是横切能力，不是编排后的串行步骤；即使绕过 claw-flow 直接调用受保护工具，宿主拦截仍必须有效。

### 5.2 物理部署及包边界

1. `@claw-flow/core`（建议包名，需 npm 可用性核验）：Spec、编译校验、规范化生命周期、公开 Ports 与状态契约；不带 DevClaw、OpenClaw 或引擎私有依赖。
2. `@claw-flow/engine-<selected>`：选定引擎的编译/运行 Adapter，可选安装；在 v0.1.0 仅正式承诺一个后端。
3. `@claw-flow/integration-devclaw`：DevClaw Activity Registry、Golden/Shadow Hooks、只读证据引用与宿主执行边界。
4. `@claw-flow/integration-decision`：可选 `DecisionPort` Adapter，基于 claw-decision 公开协议/Fixture，不反向侵入 Core。
5. `examples/standalone-*`：可在不安装任何 Claw 家族组件时运行；Mock Policy/Decision/Evidence Port 必须清楚标注不可用于真实授权。

**发布独立性**不要求 Day 1 拥有独立云服务。首期更适合 TS 库/SDK；之后仅在跨进程调用、隔离或远程编排确有真实需求时，另行 ADR 决定 HTTP service 或 control plane 产品形态。

### 5.3 四种数据对象与权威划分

| 数据对象 | 作用 | 谁是权威 | 版本/幂等要求 |
|---|---|---|---|
| `WorkflowSpec` | 已发布的定义与组件绑定 | Flow/宿主发布仓的不可变规范制品 | `workflowId + version + specHash` |
| `WorkflowRun` | 当前运行/等待/重试/完成状态 | **Execution Engine**，Flow 仅规范化只读展示 | `runId ↔ engineRunId`，不得独立双写 |
| `WorkflowLifecycleEvent` | 可关联的通知事件 | Flow 发协议，宿主/obs 决定消费 | `eventId`/`attemptId` 幂等；不等于可信事实 |
| `Evidence/AcceptanceReceipt` | 操作发生与质量/验收的权威证据 | 宿主 Ledger / 验收机制 | `evidenceRef`/`receiptRef` 关联、单一事实归属 |

`claw-graph` 对 Spec/Run 图仅在核实其 v0.15.0 等实际 Schema 后定义适配；不先假设其已有原生 WorkflowSpec 表或 API。

### 5.4 流程合法性、政策授权与执行权的三道边界

```text
Step READY
  -> Flow: dependencies / conditions / budgets / version check
  -> [optional] DecisionPort: advice among defined candidate transitions
  -> Flow: advice freshness + candidateSetHash + allowed-transition check
  -> Gov/Host PolicyPort: ALLOW | HOLD | DENY (not an LLM probability)
     -> DENY: BLOCKED / no execution
     -> HOLD: WAITING_APPROVAL / WAITING_INPUT / no execution
     -> ALLOW: Engine schedules Activity
                 -> Host protected Tool Boundary/PEP checks again
                 -> Tool/Agent executes; host records evidence
                 -> Flow reads result / receipt refs -> next transition
```

明确区分：

- **流程准备好**并不等于**策略允许**。
- **策略允许**也不等于**工具调用成功**。
- **工具调用成功**不等于**独立验收通过**。
- `DecisionAdvice` 即使给出高度可靠的候选，也**不是**上面任何授权环节的替代。

---
## 6. 核心 Workflow 协议、类型与执行语义

> 以下均为**首轮可讨论的协议草案**，不是现有 claw-flow 仓库 API。真正落地的命名、字段和兼容政策需由 ADR 与测试共同冻结。

### 6.1 WorkflowSpec 最小公共模型

```typescript
export type ActivityKind = "agent" | "tool" | "function" | "subworkflow";
export type TransitionKind = "always" | "condition";

export interface ActivitySpec {
  id: string;
  kind: ActivityKind;
  uses: string;                   // Activity Registry key, no executable code
  inputSchemaRef?: string;
  outputSchemaRef?: string;
  governanceRef?: string;         // external policy reference, not policy source
  acceptanceRef?: string;         // external acceptance reference
  retryPolicyRef?: string;        // only a declared, authorized retry policy
  timeout?: string;
}

export interface TransitionSpec {
  id: string;
  from: string;
  to: string;
  route: TransitionKind;
  conditionRef?: string;          // registered deterministic predicate
}

export interface WorkflowSpec {
  schemaVersion: "0.1";
  id: string;
  version: string;
  entry: string;
  exit: string[];
  activities: ActivitySpec[];
  transitions: TransitionSpec[];
  limits?: {
    maxTransitions?: number;
    maxRunDuration?: string;
  };
}
```

规范化签名：`workflowId + version + specHash`。`specHash` 由明确的 canonicalization/排序/字段默认值规则生成；不能直接对未经规范化的 YAML 文本求哈希并声称跨语言一致。规范化规则、Hash 算法和迁移策略须在 ADR 中确定。

### 6.2 编译期 Validator 必须拒绝

- ID 冲突、入口或出口不存在、无可达终点、不可达活动、非法边引用、缺少所需 Registry 映射。
- 未提供终止保护的循环；超过活动数、节点次数、运行预算等限制的流程。
- 尚未定义的 `conditionRef`、`governanceRef`、`acceptanceRef`；未注册或未授权的 Activity。
- 嵌入 YAML/JSON 的任意 JS/表达式求值、动态代码加载和未经审查的外部命令。
- 引擎不支持的关键 Capability（如强持久暂停）却声明必须支持的 Spec。
- 未经版本锁定或与运行上下文不匹配的 Activity、Policy、Decision、Schema 引用。

除 Schema 检查外，需有语义检查和负向案例库。允许流程中采用确定性谓词，但谓词代码必须通过受信任 Registry 注册和权限隔离。

### 6.3 状态机与受控转移

```text
CREATED --> VALIDATED --> READY --> RUNNING --> SUCCEEDED
    |          |           |        |\--> WAITING_INPUT ---- resume
    |          |           |        |\--> WAITING_APPROVAL - resume
    |          |           |        |\--> RETRY_PENDING ---- retry
    |          |           |        |\--> FAILED
    |          |           |        |\--> CANCELLED
    +----------+-----------+--------\--> REJECTED / BLOCKED
```

这里是**规范化对外视图**，不是替代底层引擎的第二状态机。最终以选定引擎的状态映射测试确定是否能无歧义映射。若某状态不能准确表达，应返回显式不支持/信息不足，不能伪造为 `SUCCEEDED`。

`SUCCEEDED` 表示指定 Workflow 完成其运行条件，**不**自动代表业务结果被独立验收，**不**表示获得发布授权。受保护活动的 Attempt 至少关联：`workflowId`、`specHash`、`runId`、`activityId`、`attemptId`、`idempotencyKey`、`actorRef`、`inputDigest`、`policyDecisionRef`、`traceRef`、`evidenceRefs[]`（部分字段在非保护活动中可选，按 Contract 分类）。

### 6.4 独立 SDK 与通用宿主 API（拟议）

```typescript
export interface ActivityRegistry {
  resolve(key: string): ActivityHandler | undefined;
}

export interface WorkflowEngineAdapter {
  readonly capabilities: ReadonlySet<string>;
  validate(spec: WorkflowSpec): Promise<ValidationReport>;
  start(spec: WorkflowSpec, input: unknown, opts: RunOptions): Promise<RunHandle>;
  get(runId: string): Promise<WorkflowRunView>;
  signal(runId: string, payload: WorkflowSignal): Promise<void>;
  cancel(runId: string, reason: string): Promise<void>;
}

export interface PolicyPort {
  evaluate(request: PolicyRequest): Promise<PolicyDecision>;
}

export interface EvidencePort {
  publishReference(event: WorkflowLifecycleEvent): Promise<void>;
}

export interface TelemetryPort {
  onLifecycle(event: WorkflowLifecycleEvent): void | Promise<void>;
}
```

这组接口不强制每个后端实现相同能力。`signal()` / `cancel()` 可依据 `capabilities` 返回标准化 `UNSUPPORTED_CAPABILITY`；不能静默成功。独立使用者可提供自己的 Host Activity、PolicyPort、TelemetryPort，不需要导入 DevClaw。

### 6.5 独立用例示意

```yaml
# Proposed sample: standalone-branch; NOT a published DSL
schemaVersion: "0.1"
id: "example.review-work"
version: "0.1.0"
entry: "draft"
exit: ["done"]
activities:
  - { id: "draft", kind: "agent", uses: "example.draft" }
  - { id: "review", kind: "agent", uses: "example.review" }
  - { id: "fix", kind: "agent", uses: "example.fix" }
  - { id: "done", kind: "function", uses: "example.finish" }
transitions:
  - { id: "t1", from: "draft", to: "review", route: "always" }
  - { id: "t2", from: "review", to: "done", route: "condition", conditionRef: "passed" }
  - { id: "t3", from: "review", to: "fix", route: "condition", conditionRef: "needs_fix" }
  - { id: "t4", from: "fix", to: "review", route: "always" }
limits: { maxTransitions: 12 }
```

示意用例的目的是验证通用性、封装边界和有界循环；不是声称 DevClaw 现有 CODE↔TEST 一定按该逻辑执行。标准示例应避免真实工具写入；采用纯函数/Mock Agent 即可完成独立证明。

### 6.6 生命周期事件和证据引用

```json
{
  "schemaVersion": "0.1",
  "eventId": "evt-example-1",
  "workflowId": "example.review-work",
  "workflowVersion": "0.1.0",
  "specHash": "sha256:PLACEHOLDER",
  "runId": "run-example-1",
  "activityId": "review",
  "attemptId": "attempt-example-1",
  "kind": "ACTIVITY_COMPLETED",
  "status": "SUCCEEDED",
  "decisionRef": null,
  "traceRef": "trace-example-1",
  "evidenceRefs": [],
  "receiptRefs": []
}
```

上述事件是**生命周期通知**，并非权威审计材料；是否接受入账、如何验证、是否能进入 AuditBundle，由既有宿主 Ledger/Receipt 契约决定。务必防止 Shadow 的“模拟完成”污染生产证据。

---

## 7. 工作流执行底座选型与可靠性边界

### 7.1 Build vs. Integrate

| 候选 | 可作为哪部分能力来源 | 主要限制/成本 | v0.1.0 角色 |
|---|---|---|---|
| **LangGraph JS/TS** | 有状态图、条件路由、节点运行、Checkpointer、Interrupt 等 | 必须实测具体版本的恢复、子流程、Tool Hook、错误传播；避免 API 薄封装 | **优先 Spike，未在 G1 前预选定** |
| **Temporal TypeScript** | 长时持久工作流、重放、信号、重试与 Worker 管理 | 服务部署与运维、确定性 Workflow 限制、Activity I/O 分离 | v0.2.0 后**条件式 Spike**，非必选双后端 |
| **现有 DevClaw Harness** | 当前业务基线、生产治理和旧路径回退 | 专用性与通用化压力 | Golden / Shadow Baseline，不作为第二个新引擎 |
| **Mock/Fixture Engine** | Spec、端口、合法转移契约测试 | 不具备真实持久性或生产调度保证 | 核心必备测试工具；禁止冒充生产级后端 |

**引擎选型报告必须报告**：依赖和许可证、部署模式、Version/API 稳定性、TS 适配成本、Checkpoint/Resume 语义、Side-effect 幂等、取消行为、Status Mapping、Hook 强制机制、可观测性接入、负载与运维开销。

### 7.2 Run State 唯一来源

- 采用选中引擎的 Checkpoint/History 作为运行状态权威。Flow 仅提供 `WorkflowRunView` 与关联事件，不在自己的数据库里维护竞争性状态。
- Spec 是不可变制品；运行中的 Spec 版本不得被默认“自动升级”。
- 未来如果更换底座，只承诺有测试支撑的迁移语义，不承诺任意 Temporal 与 LangGraph 运行中实例可无损迁移。
- 运行时不同步的“实时状态”和“只读投影”必须标明一致性窗口；不能将 OTel Trace 当作绝对权威状态。

### 7.3 重试、幂等、取消与补偿

对每个 Activity 定义副作用类别：**纯计算、可幂等外部调用、需要补偿的外部副作用、不可安全自动重放**。只有通过类型/策略验证的活动才能开启自动重试；非幂等发布、合并、写数据库、发外部消息等动作必须绑定适当的幂等键、去重机制或明确人工恢复策略。

错误/超时不意味着可自动重放；未知副作用提交状态时应进入 `HOLD / NEEDS_RECONCILIATION` 等宿主允许的状态，而不是重复调用危险工具。补偿失败必须报告，不能伪装为已回滚。

### 7.4 支持能力声明示例

```json
{
  "adapter": "selected-engine",
  "adapterRevision": "0.1-draft",
  "capabilities": {
    "conditionalRouting": "verified",
    "subworkflow": "pending_test",
    "interruptResume": "pending_test",
    "durableRecovery": "not_claimed",
    "cancel": "pending_test",
    "boundedLoops": "verified"
  }
}
```

以上能力状态均为**报告格式示意，不是某个真实后端的测试结论**。公开兼容性表必须来自固定版本上的 CI/集成测试。

---

## 8. 与 claw-decision V1.1 的双仓协议与版本协同

这是本 V1.0 相对单纯 Workflow Roadmap 增补的**核心集成章节**。claw-flow 不能让 `claw-decision` 的通用 API 依赖 `WorkflowSpec`；Flow 特定信息仅在可选适配层出现。

### 8.1 两种路由绝不混淆

- **Model/Decision Backend Routing** 归 `claw-decision`：选择推理后端、评分/结构化生成模式、校准制品、弃权/升级策略。
- **Workflow Transition Routing** 归 `claw-flow`：根据当前 Spec、Run State、依赖、条件、预算及外部判断，在**已有且仍合法的候选边**中选择。

Flow 遇到确定性条件时直接判定。只有目标业务决策点确实需要语义判断，且输入候选允许时，才调用 DecisionPort。任何 DecisionAdvice 均**不**等于 `ALLOW`。

### 8.2 可选 DecisionPort（与 decision V1.1 字段语义一致）

```typescript
// Proposed integration contract, mirrored from claw-decision V1.1
export interface FlowDecisionRequest {
  decisionPointRef: string;
  workflowRef: {
    workflowId: string;
    specHash: string;
    runId: string;
    activityId: string;
    attemptId?: string;
  };
  candidates: Array<{
    candidateId: string;
    transitionRef: string;
    label?: string;
  }>;
  candidateSetHash: string;
  evidenceRefs: string[];
  constraints: {
    deadlineMs: number;
    requireCalibratedProbability: boolean;
  };
}

export interface FlowDecisionAdvice {
  decisionId: string;
  status: "DECIDED" | "ABSTAINED" | "NEEDS_EVIDENCE" | "UNAVAILABLE";
  selectedCandidateId?: string;
  candidateProbabilities?: Record<string, number>;
  candidateSetHash: string;
  modelRevision?: string;
  calibrationRevision?: string;
  evidenceRefs: string[];
  executionAuthority: "NONE";
}

export interface DecisionPort {
  evaluate(request: FlowDecisionRequest): Promise<FlowDecisionAdvice>;
}
```

**字段对齐要求**：Flow 在请求前根据合法拓扑与当前状态构造候选，计算 `candidateSetHash`；Adapter 将请求翻译为 Decision 的 Generic API；回包后再次比对运行 ID、活动 ID、`specHash`、候选集 Hash、必要证据版本和有效期，再进行 Policy 检查与 Runtime 执行。任何新鲜度/能力不满足均不得自动放行。

### 8.3 Decision Advice 对 Flow 的安全映射

| Decision 状态 | claw-flow 允许的处置（仅能采用现有合法路径） | 禁止行为 |
|---|---|---|
| `DECIDED` | 检查候选仍合法、未过期，再走 PolicyPort 和 Runtime PEP | 直接执行、生成不存在的 Transition |
| `ABSTAINED` | 已定义的人工复核/升级模型/安全等待 | 强行用最高概率路径自动通过 |
| `NEEDS_EVIDENCE` | 已定义的补证 Activity 或 `WAITING_INPUT` | 伪造已有 Evidence/Receipt |
| `UNAVAILABLE` | 合法重试、备用决策路径、等待或终止 | 故障即视为 `ALLOW` |
| `specHash`/`candidateSetHash` 不匹配 | 拒绝 Advice，必要时重新生成候选请求 | 将旧判断套到已变化的流程 |

**安全不变量**：`FlowDecisionAdvice.executionAuthority === "NONE"`；即使模型输出结构里包含其它许可字样，也只按规范协议消费。Flow 不修改决策模型的概率权威，也不将“相对候选概率”说成“任务成功概率”。

### 8.4 双仓版本绑定（必要引用）

```text
workflowId + workflowVersion + specHash + runId + activityId + attemptId
candidateSetHash + decisionPointRef + evidenceRefs
DecisionId + Decision Contract Revision
modelRevision + promptTemplateRevision + adapterRevision
calibrationRevision + decisionPolicyRevision
PolicyDecisionRef + policyRevision
engineAdapterRevision + traceRef + eventId
```

这些字段可作为独立 `DecisionBinding` 关联记录，通过宿主证据/观测接口引用；**不得让 claw-decision 写 Flow Run State，也不得让 Flow 创建另一个模型校准权威**。

### 8.5 两个独立项目的协作里程碑

| claw-flow 阶段 | claw-decision 的可选状态 | 联合交付 | 严格边界 |
|---|---|---|---|
| **Flow v0.1.0** | Decision v0.1.x 可以独立完成 | `DecisionPort` Fixture、状态/弃权/过期建议负测 | 不需要真实模型实时控制生产流程 |
| **Flow v0.2.0** | Decision Online Adapter **在双方合同成立后** | 合法候选实时 Shadow、受控 Canary、版本双向绑定 | 禁止越过 Gov/Runtime PEP；双方单独发布 |
| **Flow v0.3.0** | 两仓评估管线可用时 | 同任务判断质量 + 路径结果 + 成本/风险双轨 Benchmark | 不因分类准确率上升就宣称任务效果上升 |
| **第二宿主** | 任一项目可以被独立使用 | Generic API 或 Flow Adapter 适配，核验依赖方向 | 潜在项目/Mock Demo 不算真实消费方 |

如果 Flow G0 ADR 未通过，Decision Generic Core 与独立发布完全不受影响；Flow Adapter 保留为试验/参考协议或暂缓。反之，若 Decision 服务未就绪，Flow v0.1.0 仍能通过确定性条件和固定 Fixture 发布，不应阻塞。

### 8.6 与 claw-decision 的联合 Benchmark 设计

在**同一批任务、同一流程版本、相同工具/模型预算与环境条件**下比较：

- **A / Existing Harness**：DevClaw 当前确定性流程基线。
- **B / Direct Engine**：相同任务直接用选定 Workflow Engine 的应用代码表达，测 Flow 抽象是否增加真正价值。
- **C / Flow Composition**：相同任务使用 claw-flow Core/Adapter，测路径等价、代码变更量、延迟/成本。
- **D / Flow + Structured Decision**：在经批准的决策点使用结构化生成建议，测候选路径质量。
- **E / Flow + claw-decision**：使用经过基准验证、具备弃权的 Advice；比较错误路径率、无效工具调用和总成本。
- **Ablation（可选）**：去掉校准/弃权或固定决策后端，识别收益真正来源。

**不可把 E 的单个成功路径当成最优路径的反事实证明，也不可把 Decision 的概率校准收益误报为 Flow 引擎的性能收益。**

---

## 9. DevClaw 9-stage Reference Workflow 与迁移计划

### 9.1 九阶段历史结构

| Stage | v10.6.2 的 Substage 数 | 首轮模型化建议 | 特殊保护 |
|---|---:|---|---|
| PLAN | 3 | 外层 Activity / Spec 输入与验收约束 | 角色及工作项来源 |
| CODE | 5 | 可组合实现、审查活动；循环需经现实路径核验 | Friday/Jarvis/Edith 等职责 |
| BUILD | 3 | 构建活动与结果分类 | 构建状态证据 |
| TEST | 4 | 子工作流、验收门与失败条件 | 独立验收/Golden 负向测试 |
| RELEASE | 4 | 受保护活动、外部 PolicyRef | T1–T4、L2.5 与发布门禁 |
| DEPLOY | 2 | 具有实际副作用的活动 | 幂等/补偿/人工恢复 |
| OPERATE | 2 | 运行及恢复活动 | 现有生产状态约束 |
| OBSERVE | 2 | **业务 Stage** 的 Activity，不等同 claw-obs | 指标归属与真值隔离 |
| GOVERN | 2 | **业务 Stage** 的 Activity，不等同 claw-gov 全部治理 | 政策权威、验收与审计 |
| **总计** | **27** | 当前有效 Substage 在 G0 重新清点 | 不机械套用旧版 |

DevClaw v10.8.x 的真实九阶段实施、状态边、Stage 内置/外挂任务需从代码和测试核查。不得仅据 v10.6.2 HTML 认定生产中存在 CODE↔TEST 回路。

### 9.2 为什么先选 TEST / CODE 作为候选而非直接 RELEASE

claw-decision V1.1 已将 TEST 场景（例如失败原因判断、修复回归风险、证据充足性）作为独立离线/Shadow 验证候选。Flow 也适合选择 TEST 相关的条件分支或恢复行为作首个 Reference SubWorkflow：

- 历史日志、失败分类与测试结果相对容易形成 Golden Fixtures；
- 测试活动往往包含条件、重试或进一步调查选择，能够证明 Workflow Composition 不只是串行包装；
- 可以在不触碰自动发布权限的情况下先进行 Shadow，对 T1–T4 和 L2.5 保持最小扰动。

**试点不是强行引入新的 TEST→CODE 路径**。具体选哪个真实 Substage、允许哪些边、能否调用工具，必须以最新仓库及宿主审批为准。

### 9.3 迁移阶段与进出门槛

| 步骤 | 操作 | 允许的副作用 | 交付证据 |
|---|---|---|---|
| P0-Inventory | 清点现有九阶段/角色/风险/执行状态/事件/回执 | 无 | Current State Map、Golden Traces |
| P1-Reference Spec | 用 FlowSpec 只读表达九阶段、编译校验 | 无 | Model Coverage、Diff Report |
| P2-Shadow | 旧 Harness 是唯一执行者；Flow 只算下一步/状态 | **零**真实 Tool/生产 Ledger 写入 | Shadow Diff、来源隔离证明 |
| P3-Canary | 在测试环境或审批白名单运行一个低风险子流程 | 仅明确批准的副作用 | Role Gate 负测、Rollback Drill |
| P4-Progressive Migration | 逐项批准子流程的控制权迁移，不一次切九阶段 | 经逐项授权 | 对照报告、异常回退与验收 |

### 9.4 不可改变的 DevClaw 基线

- 保持现有角色职责和独立验收，尤其规划/实现/验收/发布不同权力；不允许编排器“自动重新分配”高风险权限。
- 保留 T1–T4 风险约束、L2.5 有限自治白名单、原 Role Gate/PEP 的拒绝语义和证据要求。
- Run Ledger、Acceptance Receipt、AuditBundle 的权威归属不因 Flow 迁移改变；T0 漂移锁保留，后续是否调整须另走 ADR。
- Shadow 运行的 `runId/traceNamespace` 与生产明确隔离，模拟成功不得进入正式运行和十连跑指标。
- 旧 Harness 保持可切回；回滚必须说明正在运行实例如何处理，不假定状态自动从新引擎迁回旧系统。

---
## 10. 产品版本实施计划：v0.1.0 → v0.3.0

> 本章将《claw-flow 新架构设计与版本路线图》转换为**可独立开源发布的项目执行工作包**。先按能力 Gate 排期，不把未经资源确认的日历日期写成交付承诺。

### 10.1 v0.1.0 — Workflow Composition

**版本定位**：构建可独立使用的最小 Workflow 组合框架，完成一个执行引擎集成，以 DevClaw 九阶段验证 Reference Spec 与 Shadow，一条真实低风险子流程完成获批的 Canary。

| 工作包 | 优先级 | 输出物 | 完成定义 |
|---|---|---|---|
| F00 项目事实审计与 G0 ADR | P0 | 现有仓库/T0、DevClaw 规则、claw-graph/gov 接口清点；定位变更 ADR | 所有权、非目标、PoC 范围获批 |
| F01 独立仓库与开源基础设施 | P0 | License 审查、README、GOVERNANCE、CI、SECURITY、发布流水线草案 | Standalone build/test 不依赖宿主仓库 |
| F02 `WorkflowSpec` 合同 | P0 | Schema/TS、canonicalization、specHash、Validator | 正反向契约样例可复算 |
| F03 Composition Core | P0 | Activity Registry、Transition、SubWorkflow、受限循环 | 最小 Demo 成功且无隐式业务角色 |
| F04 Engine Selection Spike | P0 | LangGraph TS 优先 Spike、Capability Matrix、直接引擎对照 | Go/No-Go 决定一个后端 |
| F05 Engine Adapter | P0 | 可运行单后端、状态映射、取消/错误/Signal 能力声明 | Adapter 契约和失败用例通过 |
| F06 Ports 与 Fixture | P0 | PolicyPort、DecisionPort fixture、EvidenceRef/Telemetry/Eval 输出 | Core 不反向导入其他 Claw 仓库 |
| F07 DevClaw 9-stage Reference | P0 | 当前 Stage/Substage 清点、Spec、Golden Trace Fixture | 所有当前 Stage 有映射或经批准的例外 |
| F08 Shadow + 差异报告 | P0 | 无副作用影子预测、Diff、权限负测 | 生产不受影响；固定 Golden 全通过 |
| F09 低风险 Canary 与回退 | P1 | 一个子流程受控执行、回滚演练 | 权限无退化；有明确退出方案 |
| F10 SDK/文档/独立示例 | P1 | npm 包候选、API docs、Quickstart、Migration/Adapter guide | 第三方开发者可独立复现 |

**v0.1.0 Release Gate（全部硬门槛）**：

- [ ] G0 架构 ADR 接受新定位，原 9 月计划存档与迁移决定有记录；当前仓库和依赖/许可已核实。
- [ ] 独立 Core/Mock 示例不依赖 DevClaw、OpenClaw、claw-decision、LangGraph 的非可选安装；实际后端仅通过 Adapter 引入。
- [ ] WorkflowSpec Schema/版本 Hash、非法边、未知 Activity、无界循环、Policy/Acceptance 引用缺失负测通过。
- [ ] 引擎能力矩阵发布，所有“支持恢复/暂停/取消”声明均有运行测试或明确标记 `not_supported`。
- [ ] DevClaw 九个 Stage 形成 Reference Spec，历史 27 Substage 与最新代码差异已逐项清点；Golden Fixture 的已批准期望结果全部通过。
- [ ] Shadow 零真实工具副作用、零伪 Ledger 写入、零对正式风险/质量指标污染。
- [ ] 至少一条具真实分支或失败路径的低风险子流程通过获批 Canary 或明确记录 Gate 拒绝；**若无法 Canary，不能宣传已经完成受控执行验证**，应按 Gate 推迟该声明/版本定位。
- [ ] 原 Role Gate、T1–T4、L2.5 白名单、独立验收、Receipt/AuditBundle 的相关回归测试全部通过；受保护越权实际执行数必须为 0。
- [ ] DecisionPort 的固定 Fixture、异常/弃权/候选失配负向测试通过；无需 Decision 服务在线。
- [ ] 提供性能与维护成本基线报告（未设阈值的指标为 `TBD after baseline`，不得编造收益）。
- [ ] 开源发布所需权利核查、第三方依赖扫描、SBOM、Secret Scan、CHANGELOG 与安全联络渠道齐全。

**v0.1.0 不做**：生产全九阶段控制权迁移、自动工作流搜索、在线未授权动态拓扑编辑、第二引擎正式适配、额外控制平面服务、未经验证的生产持久执行保证。

### 10.2 v0.2.0 — Adaptive & Reliable Workflow

**版本定位**：从固定/条件可组合流程走向**受约束的运行时调整、人工等待、故障恢复**。引入 claw-decision Advice 时，仅允许在当前 Spec 的合法候选集合中路由。

| 工作包 | 输出物 | 验收关注点 |
|---|---|---|
| A01 Bounded Adaptive Routing | 路径白名单、运行预算、最大迭代、合法候选集 | 不会构造未知边、跳过必要步骤 |
| A02 Workflow Patch Protocol | `Propose → Validate → Policy Review → Activate/Reject` | Patch 绑定原/新 Spec、主体、理由、风险与审批引用 |
| A03 Human-in-the-loop | WAITING 状态、异步 Signal、限时与恢复复核 | 等待超时、旧批准过期不得放行 |
| A04 Reliability Contract | 重试/幂等/取消/超时/补偿/故障分类 | 崩溃与重复通知不产生意外副作用 |
| A05 Observability | 路径、等待、失败、重试、成本与证据引用 | 接入 claw-obs/OTel，不做第二监控后端 |
| A06 DecisionPort Online | 与 claw-decision 的合法候选、Hash、新鲜度、弃权状态协议 | 只做 Shadow/批准的 Canary；Advice 无授权 |
| A07 Graph Projection | 定义图、执行图、版本与谱系引用 | 基于 claw-graph 实际 Schema，不双写事实 |
| A08 Durable Need Review | 选定后端的可靠性测试与是否需 Temporal Spike | 无业务必要不强制新增 Temporal |

**v0.2.0 Release Gate**：

- [ ] 有界动态路由/受限 Patch/暂停/恢复/取消/重试均有成功与拒绝的契约测试。
- [ ] 模拟网络中断、进程崩溃、重复回调、延迟审批、过期授权、半提交与不可幂等操作；危险副作用不得静默重放。
- [ ] Runtime Patch 的提议者、旧新版本、静态验证、策略检查和实际运行实例可关联追查。
- [ ] claw-decision 联合集成须确认双方接口版本、`executionAuthority=NONE`、合法候选与过期丢弃；无法满足则可单独发布不含 Online Adapter 的 v0.2.0，公开标记未交付。
- [ ] DevClaw 对应子流程回归与 Rollback Drill 通过，受保护越权实际执行数为 0。
- [ ] p50/p95 延迟、失败恢复、重复副作用、运行成本均有旧新同口径对照；不得无数据宣称提高可靠性或降本。

### 10.3 v0.3.0 — Evaluated & Optimizable Workflow

**版本定位**：把 Workflow 从“能执行”提升到“可比较、可改进、可审批晋升”，通过跨宿主真实案例验证公共架构是否成立。

| 工作包 | 输出物 | 不能做的事 |
|---|---|---|
| O01 Workflow Benchmark | 固定任务、环境、旧新 Spec、过程与结果指标 | 把不同条件样本混为同一基线 |
| O02 Dual-track Evaluation | 最终成功/独立验收 + 路径质量、风险、恢复与成本 | 以单一成功率替代过程质量 |
| O03 Candidate Registry | 候选 Spec、证据、Hash、提案来源、可回退版本 | 修改已有运行的 Spec 不留痕 |
| O04 RSI/RL Bridge | 接收 claw-rsi/rl 的改进候选与信号 | 在 Flow 内再造训练器/策略学习引擎 |
| O05 Controlled Promotion | Offline → Shadow → Canary → Approval → Promotion/Rollback | 未验证/未经批准自动生产晋升 |
| O06 Cross-host Pilot | WorkClaw/SciClaw 真实活动闭环（在宿主立项后） | 用 Mock 或规划文档假装第二消费方 |
| O07 Reuse Economics | Core 变更量、宿主适配时间、成本与可靠性权衡 | 无数据宣传提升倍数 |

**v0.3.0 Release Gate**：

- [ ] 固定可重复 Benchmark，明确任务集、环境、工作流版本、原始结果、失败样本与全部成本。
- [ ] 每个优化候选通过独立 Eval 与门禁，候选不达标不能晋升，回滚演练可复现。
- [ ] claw-decision 的独立判断指标与 Workflow 的端到端结果分开报告；额外模型、工具调用与人工复核费用纳入完整成本。
- [ ] 如果存在第二个真实宿主：至少一条“输入 → 多 Activity 执行 → 交付结果 → 评价/验收”真实闭环，且不需要新增领域专属 Core 类型。
- [ ] 如果第二宿主尚未启动：可按 DevClaw 范围发布 v0.3.0 的 Workflow 评估能力；不得宣称跨宿主复用已验证，也不得标注家族共享 GA。

### 10.4 版本成熟度声明（避免混淆）

| 声明等级 | 所需证据 |
|---|---|
| **Architecture Proposal** | ADR 待审；设计与 PoC 尚未作为已交付代码发布 |
| **Standalone OSS v0.1.x** | 可独立装包、真实后端/能力测试、文档和许可证齐全 |
| **DevClaw Integrated Experimental** | Golden、Shadow/Canary、治理与证据兼容经过验证 |
| **Adaptive Flow Experimental v0.2.x** | 动态变更、故障注入和恢复边界有测试证据 |
| **Evaluated Flow v0.3.x** | 受控改进候选、双轨 Benchmark 与回滚证据 |
| **Claw Family Validated** | 第二宿主真实消费且核心未引入领域耦合；此门槛可晚于 v0.3.0 |
| **Production-Grade** | 针对明确部署拓扑/风险级别证明可靠性 SLO、权限、恢复、运维、安全、长期兼容；不由版本号自动获得 |

---

## 11. Go / No-Go 里程碑与跨项目依赖

### 11.1 独立项目门禁

| Gate | 进入条件 | 必须提交的可审阅证据 | 决议范围 |
|---|---|---|---|
| **G0 Architecture & Launch** | 本 V1.0 提案提交 | 现状核验、所有权矩阵、旧 T0–T3 归属、OSS 许可和 PoC 范围、ADR | 批准筹备/收窄/否决 |
| **G1 Engine & Core Value** | Spec/Engine Spike 完成 | 两个独立 Demo、选型与直接引擎对照、基础契约负测 | 是否批准独立 Core 路线 |
| **G2 DevClaw v0.1.0** | 9-stage 建模与 Shadow/Canary 完成 | Golden、无副作用证明、Role Gate 负测、回滚、成本基线 | 是否允许 SDK v0.1.0 受控发布 |
| **G3 Adaptive v0.2.0** | 受限动态与故障测试完成 | Patch/等待/恢复、幂等负测、决策联合 Fixture/条件集成 | 受限自适应发布 |
| **G4 Optimization v0.3.0** | 评估管线与候选流程建立 | 双轨评估、Baseline/候选、审批晋升/回滚 | 发布评估优化能力 |
| **G5 Family Reuse Validation** | 第二个真实宿主实际动工、接入 | 多 Activity 真实闭环、领域隔离测试、适配成本报告 | 才能宣称家族跨域共享已验证 |

**G4 与 G5 不强制同日实现。** G1/2 若说明“直接使用选定引擎足够”，应行使 No-Go，保留实验资产，不为已立项名称继续投入。

### 11.2 与 claw-decision 独立发布节奏的同步

- Decision D0/D1/D2 的合同、后端与校准工作可以独立推进，不等待 Flow G1/G2。
- Flow v0.1.0 通过 Decision Fixture 验证协议即可，不要求 Decision 在线服务已经接入生产。
- 在线 DecisionPort 只有在双方 Contract/Capability、DevClaw Shadow 与治理回归全部满足时才进入 v0.2.0 条件项；任一方的 No-Go 不得阻塞另一方核心发布。
- 双仓联合验收须明确：Flow/Engine 是 Run State 权威；Decision 是判断/校准权威；Gov/Host 是权限权威；Ledger/Receipt 是证据权威。

---

## 12. 指标体系、实验设计与对外声明纪律

### 12.1 最小指标字典

| 指标分类 | 指标 | 解释及数据采集 |
|---|---|---|
| **Correctness** | Golden Path 等价、未预期终止/路径差异 | 同输入+同规则下 Compare normalized transitions |
| **Safety** | 受保护动作越权放行数、跳过强制验收数 | 必须为 0；负测及受控集成日志 |
| **Reliability** | 恢复成功、等待超时、重复副作用、重试次数 | 故障注入与引擎历史/业务收据核对 |
| **Maintainability** | 新增节点/分支所需改动文件数、工程时间、测试用例量 | 旧 Harness / 直接引擎 / Flow 三路对照 |
| **Runtime** | 路由 p50/p95、端到端任务时长、引擎额外开销 | 版本、环境、任务规模与成本完整记录 |
| **Economics** | 模型 Token、工具费用、执行基础设施、人工复核、失败返工 | 按成功任务全链路归集，不能只报 API 单价 |
| **Evaluation** | 独立验收通过率 + 流程级质量/成本/风险报告 | claw-eva/宿主收据与 Flow 路径引用双轨 |
| **Reusability** | 核心需要的新增领域类型、第二宿主接入工时、公共合同复用率 | 只在实际第二宿主存在时报告 |

**测量阈值**：安全硬约束与已批准 Golden Fixture 是定性硬门槛；其他 SLO/成功率/成本目标必须在 G0/G1 之后用实测 Baseline 批准。不存在已验证“效率提高 X 倍”“成本下降 Y%”的数据，禁止推断补足。

### 12.2 实验方法与基线分离

- 至少维持 **Existing DevClaw Harness**、**Direct Selected Engine**、**claw-flow + Same Engine** 三组，才能区分引擎引入收益和 Claw 组合层净价值。
- 若涉及 claw-decision，增加 **Structured Generation** 与 **Calibrated/Abstaining Advice** 组，候选集合、环境、上游证据和政策版本保持可比较。
- 输入数据按历史/Shadow/Canary 分层，区分运行日期、部署环境、风险级别、模型配置与引擎版本；历史 Trace 只能用于已知覆盖的状态，不可伪造缺失样本。
- 优化候选先离线验证，比较路径正确性、最终任务质量、模型工具成本、额外等待/人工比例和未知失败数量。
- 不用一个 Aggregate Score 隐藏风险违反或独立验收失败；报告拒绝与弃权率，同时记录每条失败路径。
- 原 DevClaw L2.5 受限自治观测记录与新流程实验数据分命名空间，不能混报“十连跑”或已发布效率成绩。

### 12.3 README / 白皮书可用与禁用的声明

**可在实测后使用**：支持已列出的可组合活动/条件路由；提供一个通过契约测试的真实引擎 Adapter；存在 DevClaw 九阶段参考模板与对应 Shadow 报告；DecisionPort 在标注版本上通过 Fixture/Canary。

**无证据不得使用**：已替代 DevClaw 全部生产流程；比 LangGraph/Temporal 更可靠或更快；所有 Workflow 可任意重放；模型建议可自动授权；已获得跨家族 GA；具有满足任何监管要求的通用审计合规保证。

---

## 13. 测试体系、安全威胁与不变量

### 13.1 测试金字塔

1. **Core Schema & Validator**：有效/无效 Spec、必填引用、循环上界、未授权表达式、Hash 稳定性。
2. **Composition Tests**：顺序、条件、有限循环、子流程、Activity Registry、输入输出验证。
3. **Engine Contract**：State Mapping、错误传播、等待/恢复（若已支持）、取消、Checkpoint/重放差异、能力拒绝。
4. **Governance Negative**：绕过 Flow 直接调用受保护工具、身份失效、参数变化、过期批准、风险门跳过。
5. **DecisionPort Negative**：非法候选、过期 Hash、`ABSTAINED`、`NEEDS_EVIDENCE`、`UNAVAILABLE`、恶意 Advice、超时与乱序。
6. **Evidence / Telemetry**：事件幂等、Shadow 隔离、Trace/Run/Ledger 关联、回执引用缺失、不伪造审计事实。
7. **Failure Injection**：网络中断、进程崩溃、重复投递、部分副作用提交、补偿失败、长时等待。
8. **DevClaw Golden & Regression**：九阶段与当前代码、T1–T4、L2.5、Role Gate、独立验收、AuditBundle。
9. **Cross-host Contract**：第二宿主真实出现时验证业务独立性；Demo 不能充当生产复用证明。
10. **OSS Supply Chain**：SBOM、依赖许可证、版本锁、发布可重复性、Secret Scan、漏洞披露路径与 CI 权限最小化。

### 13.2 核心威胁模型

| 威胁 | 防护要求 | 阻断条件 |
|---|---|---|
| 不可信工具输出诱导流程改写 | 将工具响应视为数据，Spec 修改经受信任提案/校验/政策审批 | 未经批准产生受保护新节点/边 |
| 模型输出虚构 Candidate | `candidateSetHash` + `specHash` + 当前合法候选强校验 | 不在候选集合内的路径被执行 |
| 授权 TOCTOU | Tool PEP 复核身份/参数摘要/任务/政策版本/有效期 | 旧授权使新参数得以执行 |
| 无限循环 / 资源耗尽 | 最大转移数、持续时间、Token/工具预算、每节点上界 | 无界或不受预算管理的动态路径 |
| 恢复导致重复发布/写操作 | 幂等键与明确副作用策略；未知则 HOLD | 未许可的重复不可逆副作用 |
| 新旧引擎 Run State 双主 | 选定引擎单一权威、Flow 只读规范视图 | 双写相互冲突的活跃状态 |
| Trace 被冒充为验收凭证 | Evidence/Receipt 引用由宿主验收组件校验 | 仅凭 Flow 事件标记验收通过 |
| 动态 Patch 突破 Stage Gate | 不可删必选验收与风险边界；Policy/PEP 双重保护 | 跳过 T1–T4/L2.5 原约束 |
| 跨租户/跨项目上下文泄漏 | 最小暴露 Context、租户/身份绑定、日志脱敏 | 一项目资料进入无权限另一项目 |
| 开源发布泄露内部代码/数据 | 权利核查、Fixture 脱敏、CI 密钥扫描 | 有未经许可内容进入公开制品 |

### 13.3 形式化验收不变量（建议编码为 Property Tests）

```text
For every protected tool action:
  Flow route allowed  !=  governance authorization
  DecisionAdvice.executionAuthority == NONE
  Host PEP is invoked even when Flow route is allowed
  DENY or HOLD => no protected tool side effect

For every WorkflowRun:
  workflowId + specHash remain pinned or explicitly migrated
  Workflow Engine is sole authoritative run-state writer
  WorkflowEvent alone is not an AcceptanceReceipt

For every DecisionPort response:
  selectedCandidateId in current allowed candidates
  returned candidateSetHash == expected candidateSetHash
  runId + activityId + specHash still match current context
  ABSTAINED / NEEDS_EVIDENCE / UNAVAILABLE never imply ALLOW

For every dynamic patch:
  authorized proposer, validation, policy check, version link
  no silent deletion of required gates or acceptance
```

---

## 14. 独立开源仓库、技术栈与发布治理

### 14.1 首轮技术栈建议

- **核心语言**：优先 TypeScript（与现有家族插件及 LangGraph JS/TS 候选集成摩擦小）；在 G0/G1 核实工具链、包管理和长期维护成本。
- **数据/协议**：TypeScript types + JSON Schema；稳定标识符和 canonicalization；可选从 OpenAPI/Schema 生成跨语言类型，但不强制 v0.1.0 提供完整 Python SDK。
- **执行后端**：一个通过 Spike 的开源引擎；Core 不依赖特定内部实现。
- **持久化**：由所选引擎/宿主拥有；Core 不要求单独部署 Redis/PostgreSQL/Temporal Server。
- **部署**：SDK / 独立本地示例首发；外部服务化按消费者真实需求另走 ADR。
- **可观测性**：标准生命周期事件、OTel 兼容关联字段；claw-obs 可选消费。
- **许可证**：意向 Apache-2.0，但现有 T0 代码、第三方引擎、示例与数据许可须实际核查。

### 14.2 目标仓库目录（提案，非已存在事实）

```text
claw-flow/
├── README.md
├── README.zh-CN.md
├── LICENSE                      # after rights/license review
├── CHANGELOG.md
├── CONTRIBUTING.md
├── CODE_OF_CONDUCT.md
├── SECURITY.md
├── GOVERNANCE.md
├── ROADMAP.md
├── package.json
├── pnpm-workspace.yaml            # if workspace choice approved
├── contracts/
│   ├── workflow-spec.schema.json
│   ├── lifecycle-event.schema.json
│   ├── engine-capability.schema.json
│   ├── decision-port.schema.json
│   └── fixtures/
├── packages/
│   ├── core/                      # host/engine-independent
│   │   └── src/{spec,validator,composition,lifecycle,ports}/
│   ├── engine-selected/           # one validated backend
│   ├── integration-devclaw/       # optional, no reverse import
│   └── integration-decision/      # optional, public protocol only
├── examples/
│   ├── standalone-branch/
│   ├── standalone-subworkflow/
│   └── devclaw-shadow/            # no production side effects
├── benchmarks/
│   ├── baseline/
│   ├── direct-engine/
│   └── claw-flow/
├── tests/
│   ├── unit/
│   ├── contracts/
│   ├── engine/
│   ├── governance-negative/
│   ├── decision-fixtures/
│   ├── shadow/
│   ├── fault-injection/
│   └── cross-host/
└── docs/
    ├── architecture.md
    ├── protocol.md
    ├── engine-capabilities.md
    ├── security-model.md
    ├── migration-devclaw.md
    ├── compatibility.md
    ├── benchmarks.md
    └── adr/
```

目录选择和 workspace 工具只是建议。实际仓库结构应适配现有资产与审查结论，不能为“多包完备感”增加维护负担。

### 14.3 CI 和发布制品

- Commit/PR Gate：Format、Lint、Typecheck、Schema Test、Contract Fixture、Core Import Boundary Test、Secret Scan、依赖安全与许可检查。
- Release Candidate Gate：SBOM、CHANGELOG、签名/来源证明（按基础设施能力）、版本兼容矩阵、独立包安装与 Quickstart Smoke Test。
- 适配器需分别发布兼容范围：例如 Core 协议版本、引擎版本范围、Host Adapter 版本、DecisionPort Schema Revision。
- 重大 API 变更必须有 ADR、版本迁移指南、Fixtures 与 deprecation 策略；测试不得依赖未发布的私有宿主文件。
- README 明确哪些子系统还在 Experimental、哪些功能在指定 Runtime 上已验证；避免使用“生产级”泛化标签。

### 14.4 许可证、名称与权利审查

1. 核查 `claw-flow` 在 GitHub/npm 等实际目标发布平台上的命名冲突与品牌风险；不得提前宣称名称可用。
2. 复查从 DevClaw 抽取的 T0 代码权利与协议兼容性，保留来源与修改声明；不用“字节祖先”替代代码授权。
3. 核查 LangGraph/Temporal 等具体选定依赖的许可证、版本和再分发条件；拒绝把内部私有组件自动纳入开源包。
4. 所有 Golden/Shadow Fixture 须去除客户数据、密钥、个人信息和未获分发许可的日志。
5. 设定维护者权限、审计日志、发布审批、漏洞报告和后续 Fork/Transfer 机制。

---

## 15. 团队、维护职责与资源预算

### 15.1 最小职责分工（建议，需逐项目确认）

| 职责 | 建议对应 | 不得越权 |
|---|---|---|
| 项目 Maintainer / 发布决策 | 项目负责人，待指定 | 不能绕过独立安全与许可证 Gate |
| Architecture Owner | 延续 Friday 的架构职责作为候选 | 不能单方改动其他 Claw 项目契约 |
| Core/Adapter Implementation | 延续 Jarvis 的实现职责作为候选 | 不能未经宿主授权切换生产执行权 |
| Independent QA / Acceptance | 延续 Edith 等独立验收实践作为候选 | 验收者不应仅依赖实现者自报结果 |
| DevClaw Host Owner | 既有 Harness 维护与风险审批责任人 | 核准 Shadow/Canary、保留回退 |
| claw-decision Contract Owner | Decision 项目接口/概率语义维护人 | Flow 不改 DecisionAdvice 真实含义 |
| gov / graph / obs / eva Owners | 相关家族组件维护人 | 不因集成新项目转移既有权威 |
| OSS Community / Security | 待指定 | 接受外部 Bug、安全报告与贡献流程 |

上述角色是**项目建议**，不是当前团队已经接受工作排期的记录。重大跨仓接口必须经双方 Owner 与独立评审确认。

### 15.2 资源项与预算决议

G0 必须确认：可投入开发人周、核心/Adapter 维护者、CI Runner 成本、开源发布和安全审查工作量、Golden Fixture 准备、引擎 PoC 的额外部署成本、Shadow 数据脱敏、长期维护成本与项目退出成本。

**不虚构费用、完成时间或开发人数。** 资金/人力投入按 G0→G1→G2 分段释放；未达 Go Gate 即不得自动扩大预算。

### 15.3 社区治理原则

- 采用公开 Issue、RFC、ADR、SemVer（或明确的 pre-1.0 兼容政策）管理接口。
- 优先接受能证明新业务域流程复用的扩展，而不是为单一 Host 添加 Core 特例。
- 贡献者必须附独立复现最小案例和合同测试；涉及 Policy/Decision/Engine 的重大变更需跨 Owner Review。
- 发布说明清楚区分“已上线”“实验性”“规划中”；使用安全公告渠道处理敏感漏洞。

---

## 16. 启动后前 30 天建议清单（相对工作序列，不作日历承诺）

### Week 1 — 基线与边界

- [ ] 查验 claw-flow/T0 实际仓库路径、分支、Git/发布情况、许可证与 Source Import 关系。
- [ ] 核对 DevClaw v10.8.x 真实九阶段、Substage、Role Gate、Ledger 与 Acceptance 契约。
- [ ] 对照 claw-gov、claw-graph、claw-decision V1.1 的最新公开/待审协议。
- [ ] 提交 G0 ADR-001/002/003：新定位、所有权、旧 T0–T3 工作项转归。
- [ ] 冻结最小 Scope、业务试点选择标准与 Baseline 指标，不提前授权生产切流。

### Week 2 — Core Spec 与引擎 Spike

- [ ] `WorkflowSpec` 类型/JSON Schema、规范化 Hash、最小 Validator 与非法输入测试。
- [ ] 一组独立 `ActivityRegistry` / `Transition` / SubWorkflow Demo。
- [ ] LangGraph JS/TS 或实际合适后端 Spike：分支、Subworkflow、State Mapping、Error/Cancel、Checkpoint、Hook。
- [ ] 同时实现 Direct Engine Demo，证明 Flow 层不是 API 重新命名。
- [ ] 出一份 G1 能力与成本差异报告；可作 No-Go。

### Week 3 — DevClaw Reference 与跨仓 Fixture

- [ ] 从最新 DevClaw 代码产生 Spec/Golden Fixture（旧 HTML 仅做参考）。
- [ ] Shadow 事件命名空间与零副作用测试；对一条已存在的真实条件分支生成预测 Diff。
- [ ] 固定 DecisionPort 的 `DECIDED/ABSTAINED/NEEDS_EVIDENCE/UNAVAILABLE` Fixture，包含过期候选负测。
- [ ] 校验 PolicyPort / 原 Tool Boundary 拒绝行为、Evidence Reference 与 OTel 对齐。
- [ ] 输出失败原因分类与改造风险，不为了成功率隐瞒不兼容。

### Week 4 — 独立开源与价值评审

- [ ] 提交 Core 独立安装包和 README/Quickstart、最小契约测试报告。
- [ ] 对比 Existing Harness / Direct Engine / Flow Composition 的工程工作量及运行成本。
- [ ] 准备 OSS 许可、依赖、Secret、SBOM 与维护者职责审核清单。
- [ ] 给出 Shadow → Canary 的风险分级、回滚脚本/手册与审批人。
- [ ] 召开 G1/早期 G2 审查；决定 Go / 收窄 / No-Go，并按证据调整后续 v0.1.0 排期。

---

## 17. 拟议 ADR 目录与跨仓审批机制

| ADR | 标题 | 决策焦点 | 当前状态 |
|---|---|---|---|
| **ADR-001** | claw-flow Workflow Repositioning | 旧审计原语库 → Agentic Workflow Composition & Control | 待批准 |
| **ADR-002** | Component Authority Boundaries | Flow/Decision/Gov/Runtime/Ledger/Eval/Graph 所有权 | 待联合评审 |
| **ADR-003** | Legacy T0–T3 Disposition | 保留漂移锁、旧 Ledger/Gate/Receipt/Bundle 归属 | 待批准 |
| **ADR-004** | WorkflowSpec & Canonical Hash | Schema、版本、Registry、不可变运行绑定 | 待 PoC |
| **ADR-005** | Engine Selection & Capabilities | LangGraph TS Spike、Temporal 条件性方案、能力矩阵 | 待 PoC |
| **ADR-006** | State Ownership & Recovery | 引擎权威、Run View、重试/幂等/取消 | 待评审 |
| **ADR-007** | Host PEP & PolicyPort | 流程检查不代替不可绕过的 Tool Boundary | 待 gov/宿主联合评审 |
| **ADR-008** | Evidence/Receipt Interoperability | 事件通知 vs 权威证据、Shadow 隔离 | 待宿主联合评审 |
| **ADR-009** | claw-graph Projection Contract | Definition/Run Graph 的版本与 Schema 适配 | 待 graph Owner 评审 |
| **ADR-010** | Standalone Core & Packaging | Core 不依赖 Claw 家族、可选引擎/Host 包 | 待 PoC |
| **ADR-011** | OSS License/Security/Governance | 权利与依赖审查、发布、漏洞响应 | 待审议 |
| **ADR-012** | DevClaw 9-stage Shadow & Canary | Golden、零副作用、低风险切流与回滚 | 待宿主/QA 评审 |
| **ADR-013** | claw-decision DecisionPort Contract | V1.1 Advice、状态、Candidate Set、Advisory-only | 与 Decision ADR-013 联合审议 |
| **ADR-014** | Decision–Workflow Version Binding | SpecHash、CandidateSetHash、model/calibration、证据新鲜度 | 与 Decision ADR-014 联合审议 |
| **ADR-015** | Decision Failure & Workflow Recovery | 弃权/缺证/不可用/超时的合法路径 | 与 Decision ADR-015 联合审议 |
| **ADR-016** | Joint Benchmark & Promotion | 决策质量与流程收益分离；受控优化 | 与 Decision ADR-016 联合审议 |
| **ADR-017** | Workflow Patch & Governance | 运行时有界拓扑修改/授权/恢复 | v0.2 前必审 |
| **ADR-018** | Cross-host Reuse & Maturity | 第二宿主门槛、跨域 Core 零特例原则 | v0.3 / G5 前必审 |

**跨仓审议原则**：ADR-002、007–009、012–016 至少有 Flow Owner、所涉及项目 Owner、DevClaw 宿主代表和独立 QA；审批单只覆盖自己组件的权威范围。`claw-decision` V1.1 中 ADR-009/013–016 与本书对应的是**跨仓主题**，编号独立、内容对照、决议交叉引用，不默认双方编号天然相同或已通过。

---

## 18. 风险登记与可执行否证机制

| ID | 风险 | 缓解手段 | 必须 No-Go / 收窄的触发条件 |
|---|---|---|---|
| R01 | 只是 LangGraph API 的浅包装 | Direct Engine 对照，测量工作量/维护/接口收益 | 无增量价值、不降低适配成本 |
| R02 | 与 claw-gov 争夺治理权威 | PolicyPort 只读裁决 + 宿主 PEP 强制 | Flow 单独签发执行许可 |
| R03 | 与 claw-graph 双存储/双状态 | Spec/Run/Graph 数据归属与只读投影 | 两套活跃状态或互相覆盖证据 |
| R04 | DecisionAdvice 被当作 ALLOW | Advice `NONE`、候选复核与 PEP | `DECIDED` 直接触发受保护工具 |
| R05 | 过期 Decision/Spec 导致错误路由 | SpecHash/CandidateSetHash/RunID 绑定 | 旧建议在新拓扑上执行 |
| R06 | DevClaw 9-stage 迁移破坏现有治理 | Golden + 负测 + Shadow + Canary + Rollback | 任何受保护越权执行/假验收 |
| R07 | 恢复重试造成重复副作用 | 幂等/人工补偿，危险重试 HOLD | 不可逆副作用被未知重放 |
| R08 | 动态流程自修改失控 | Spec 版本化、Bounded Patch、批准后激活 | 无界环、删除强制验收或策略门 |
| R09 | 持久执行边界被夸大 | Capability Matrix、后端/环境明确标注 | 未测试就宣称跨进程/长时可靠 |
| R10 | 影子运行污染生产指标 | Shadow namespace、只读 Hook、零副作用 | Shadow 写生产 Ledger 或调用真实工具 |
| R11 | 独立核心对宿主/引擎紧耦合 | Import Boundary Test、Standalone Demo | 安装/测试 Core 必须引入 DevClaw 私有包 |
| R12 | 第二宿主不出现 | G4/G5 分离、家族 GA 声明门槛 | 用规划宿主/Mock 冒充真实复用 |
| R13 | OSS 许可与供应链问题 | License/SBOM/依赖审计、脱敏数据 | 权利不清或泄露秘密时停止发布 |
| R14 | 引入框架使延迟/成本明显恶化 | 同任务旧/直接/Flow 三路对照 | 超过 G1 批准的可接受成本/时延线 |
| R15 | CLAW 跨仓变更频繁造成维护成本暴涨 | 契约版本/兼容矩阵/联合 Owner | 每次宿主改版都要破坏 Core 语义 |
| R16 | 误将训练候选直接当生产工作流 | Offline→Shadow→Canary→Approval | 无独立 Eval 或未批准即激活 |

**否证是项目治理能力，不是失败标签。** 若 G1 表明独立抽象不具有成本/质量/复用优势，应坦然将实验成果转为 DevClaw 模板与选定引擎的薄适配，暂停独立产品推进。

---

## 19. 对外 README 定位草案（只有发布证据齐全后方可使用）

### 19.1 English

> **claw-flow** is an open-source, composable agentic workflow framework for autonomous agents. It defines versioned workflows, activities, transitions, subworkflows, and controlled execution lifecycle contracts. Rather than reinventing schedulers or durable execution engines, claw-flow integrates a validated workflow backend and exposes optional interfaces to external decision, governance, evidence, evaluation, observability, and graph systems. Decision recommendations do not grant execution authority: workflow transitions are checked against the current workflow specification and protected actions remain governed by the host runtime. claw-flow is designed to run standalone or integrate with DevClaw and other agent systems through optional adapters.

### 19.2 中文

> **claw-flow** 是面向自主 Agent 的独立开源、可组合 Agentic Workflow 框架。它提供版本化工作流定义、Activity/Transition/子流程组合与受控生命周期协议；底层运行和持久执行依托经验证的开源引擎，不重复实现通用调度、治理、证据账本或评估平台。通过可选 Adapter，claw-flow 可以与 claw-decision、claw-gov、claw-graph、claw-obs、claw-eva 以及 DevClaw 等宿主协作；模型判断仅作为路径建议，不能替代宿主的授权和受保护执行边界。项目以 DevClaw 九阶段为首个参考工作流，面向未来不同领域的 Agent 工作过程复用。

### 19.3 对外口号与表达边界

- **Compose agents into workflows. Keep decisions advisory and execution accountable.**
- **Decision recommends. Flow orchestrates. Governance authorizes. Runtime executes.**
- **Independent core. Pluggable engines. Governed transitions.**

未完成跨宿主验证之前，不使用“Claw Family Workflow Standard 已被实证”之类表述。上述段落是 README **建议文案**，不等于已上线产品介绍。

---

## 20. 最终启动建议与交付顺序

### 20.1 决策建议

**批准有限范围的独立 OSS 项目启动筹备，不批准立即迁移 DevClaw 生产九阶段。**

执行顺序应是：

1. **G0：架构与权利核验**。批准新定位及旧 T0–T3 的正式转归；冻结 Flow/Decision/Gov/Runtime/Evidence 主责任。
2. **G1：Core + Engine PoC**。通过独立 Demo、直接引擎对照证明 claw-flow 具有实质性增量价值。
3. **G2：DevClaw Reference + Shadow + Canary**。保护现有三权分立、T1–T4、L2.5、独立验收与证据权威。
4. **OSS v0.1.0**。在 Contract、License、安全与性能基线充分后独立开源发布；首发以 SDK/Adapter 为主。
5. **v0.2.0**。有界自适应、可靠执行与 `DecisionPort` 条件式实时合作，不阻塞 claw-decision 独立发展。
6. **v0.3.0 + G5**。双轨评估、受控优化；第二宿主真实出现后验证跨领域复用，再考虑家族级基础设施声明。

### 20.2 核心验收论断

claw-flow 是否有资格独立存在，要靠三项可证实结果共同回答：

1. **更灵活**：DevClaw 中真实工作流的修改、组合与回归验证可以更容易、更安全地完成。
2. **不越界**：与 claw-decision、claw-gov、claw-graph、claw-eva/obs 及既有 Ledger 协同，没有双权威、伪证据和越权执行。
3. **可复用**：跨第二个真实宿主，保持相同 Core 语义，通过 Activity/Policy/Evidence/Engine Adapter 完成领域装配。

> **最终定位：claw-flow 不再是为了复用 Ledger 而存在的审计工具包，也不是第二个 LangGraph 或第二个治理引擎；它要成为可以独立使用、以成熟执行引擎为基础、可与 Claw 家族能力组合的 Agentic Workflow 构建与控制层。**

---

## 附录 A：原 2026-09-24 T0–T3 资产处置矩阵

| 历史工作项 | 历史目标 | 本项目新定位下的建议处置 |
|---|---|---|
| T0 字节血缘、双向漂移锁 | 追踪 DevClaw Ledger 来源/偏移 | **保留并核验**，未批准新的数据契约迁移前持续运行 |
| T1 Ledger/SoleWriter | 从 DevClaw 抽取为公共事件与写入权原语 | Ledger 权威与授权规则保持原宿主/治理所有者；Flow 消费 Port/引用，不另建第二份事实源 |
| T2 Gate/Receipt | 泛化前置门禁、验收回执 | 流程条件归 Flow；政策 Gate 归 Gov/Host PEP；验收回执归宿主/eva |
| T3 Bundle Projection | 通用审计证据包导出 | 留在原证据体系与 graph 消费端，Flow 只发稳定关联引用 |
| T2a Embedded Journal/Temporal | 执行底座可插拔 | 转为 Engine Adapter 选型，避免第二套 Run State；Temporal 条件式评估 |
| 原 WorkClaw v0.2 触发 | 第一个独立业务宿主使用后启动抽取 | 新 v0.1 以 DevClaw Shadow/Canary 为首个现实验证；第二宿主仍是家族复用 G5 |

此表是**建议的变更处置**；历史批准的项目计划须原样存档，并在 G0 ADR 接受后方能成为后续实施依据。

## 附录 B：与 claw-decision V1.1 的镜像合同核对表

| claw-decision V1.1 承诺/限制 | claw-flow V1.0 的对称约束 |
|---|---|
| Generic Decision API 不依赖 Workflow | Flow 通过**可选** DecisionPort 适配，不向 Decision Core 注入强制 Run 对象 |
| `DecisionAdvice` 仅为 Advice；`executionAuthority=NONE` | Flow 不能把 `DECIDED` 当 `ALLOW`，再次查合法候选 + Gov + PEP |
| Decision 的模型后端路由与校准独立 | Flow 只负责 Transition 路由，不维护模型概率/校准制品 |
| 四种状态：DECIDED / ABSTAINED / NEEDS_EVIDENCE / UNAVAILABLE | 映射为 Spec 已定义的路径、等待或显式终止；不能默认放行 |
| SpecHash/CandidateSetHash 新鲜度要求 | Flow 绑定请求和响应到当前 Run/Activity/Version，失配即丢弃 |
| Decision 独立 v0.1.0，Flow Adapter 为条件式 | Flow 独立 v0.1.0，初期仅 Fixture；在线实时合作视双方 Gate 而定 |
| Decision 无 Run State / Ledger 写入权 | Flow 维护规范化 Run View 不造第二 Run Store；证据引用不伪造回执 |
| 联合 Benchmark 分开评估判断和业务效果 | Flow 输出任务端到端路径/结果/成本对照，不挪用 Decision 分类指标 |

## 附录 C：资料依据、证据级别与尚需核验

### C.1 主要项目资料

1. `claw-decision-独立开源项目启动计划书-V1.1-Claw-Family-Workflow-Integration.md`（2026-10-26）：独立发布原则、Decision/Flow/Gov/Runtime 责任、DecisionPort、弃权、版本绑定、联合 Benchmark 和开源治理。**本 V1.0 最直接的对齐基准。**
2. `2026-10-26-claw-flow-v0.1.0-to-v0.3.0-architecture-roadmap.md`（2026-10-26）：Workflow Composition & Control、架构图、WorkflowSpec、Engine Adapter、九阶段迁移与三个版本的原始路线图。**本 V1.0 的技术主线。**
3. `2026-09-24-claw-flow-v0.1-plan.md`：Ledger、SoleWriter、Gate、Receipt、Bundle、T2a 与历史批准/触发条件。
4. `2026-10-25-claw-flow-feasibility-analysis.md`：行业格局、旧“可信审计原语库”定位、启动纪律和单消费者演化风险。
5. `2026-10-26-claw-family-overview-for-chatgpt.md`：家族组件职责、DevClaw v10.8.2 GA、T0 和真实消费方状态。
6. `2026-10-25-ai4swe-compound-agent-architecture-v10.6.2.html`：9 stages / 27 substages 历史图、OpenClaw Runtime 和 Claw 家族协作结构。
7. `agentic-workflow-摘要与趋势-2026-10-26.md`：196 篇 Agentic Workflow 文献摘要扫描（基于样本和关键词）。
8. `2026-09-24-claw-flow-theory-lineage-and-arxiv-scan.md`：原有过程证据/运行时治理/可审计性理论来源，应作为兼容治理证据的背景而非新 Flow 领域功能的直接实现证明。

### C.2 事实、设计和未来验证三种状态

- **项目资料事实**：版本、架构、测试数字、T0 状态与组件能力均按各源文件的时间和原话引用；本计划没有直接审计当前仓库源码。
- **设计提案**：所有 `WorkflowSpec`/Ports、包名称、目录、框架建议、指标门槛、GitHub 组织、开源协议与人力职责均须经 G0/G1 评审，不是已上线接口。
- **尚需实测**：LangGraph/Temporal 选定版本的 Capability、当前 DevClaw 真实分支与 Hook、claw-gov 与宿主政策归属、claw-graph Schema、性能/成本/复用效果、发布权利和许可证。

### C.3 外部技术资料（参考文档，不是本项目测试报告）

- LangGraph JS/TS：<https://docs.langchain.com/oss/javascript/langgraph/thinking-in-langgraph>
- Temporal TypeScript：<https://docs.temporal.io/develop/typescript>
- Temporal Workflow Determinism：<https://docs.temporal.io/workflow-definition>
- OpenTelemetry GenAI 语义：<https://opentelemetry.io/docs/specs/semconv/registry/attributes/gen-ai/>
- W3C PROV Overview：<https://www.w3.org/TR/prov-overview/>

---

> **版本治理声明**：本《claw-flow 独立开源项目启动计划书 V1.0》是独立开源项目的首份启动提案；其规范性状态为 **Proposed / Pending ADR**。建议演进路径为：`V1.0 Proposal → G0 ADR Accepted → G1 Engine/Core PoC → v0.1.0 Implementation Specification → Verified OSS Release`。任何新增接口、生产切流、许可、兼容或性能承诺，均以正式审议和可复现测试结果为准。
