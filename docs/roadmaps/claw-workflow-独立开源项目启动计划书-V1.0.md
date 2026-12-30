# claw-workflow 独立开源项目启动计划书 V1.0

## Agentic Workflow Composition & Control · Claw Family & Decision Integration

> **项目名称**：`claw-workflow`（2026-12 由 `claw-flow` 更名；本计划书 V1.0 正文成文于 2026-12-12，遗留的 `claw-flow` 字样按同义理解）  
> **英文定位**：**Composable Agentic Workflow Framework for Autonomous Agents**  
> **中文定位**：**面向自主 Agent 的可组合工作流定义与执行控制框架**  
> **核心主张**：**Flow orchestrates. Decision recommends. Governance authorizes. Runtime executes. Evidence verifies.**  
> **文档版本**：V1.0（独立开源项目启动提案）  
> **编制日期**：2026-12-12（依据截至 2026-10-26 的项目材料与已达成的方向共识整理）  
> **状态**：**待 G0 架构 ADR / Go–No-Go 审议，非已批准实现规格**  
> **项目形态**：独立仓库、独立版本、独立开源发布；独立 Core 可脱离 DevClaw 运行，Claw 家族集成采用可选 Adapter  
> **拟采用许可证**：Apache-2.0（需先审查代码血缘、第三方依赖与权利归属）  
> **版本范围**：`v0.1.0` Workflow Composition → `v0.2.0` Adaptive & Reliable Workflow → `v0.3.0` Evaluated & Optimizable Workflow  
> **首个真实验证宿主**：DevClaw 9-stage / 27-substage（以现行代码核验后的版本为准）  
> **潜在第二宿主**：WorkClaw、SciClaw、OrgClaw（规划中，不算已接入消费方）  
> **重要依赖材料**：`claw-decision-独立开源项目启动计划书-V1.1-Claw-Family-Workflow-Integration.md`、`2026-10-26-claw-flow-v0.1.0-to-v0.3.0-architecture-roadmap.md`

---

## 0. 执行摘要与拟议立项决议

### 0.1 一句话定义

**claw-workflow 为自主 Agent 系统提供领域无关、可版本化、可组合、可审计关联的 Workflow 定义与流程控制能力。它负责活动如何组成流程、依赖如何满足、合法路径如何选择、运行生命周期如何受控；具体 Agent/工具执行委托宿主 Runtime 与选定工作流引擎，授权、安全、证据、评估、学习由既有组件负责。**

它既不是另一个通用 Durable Execution Server，也不是第二个 Policy Engine、Run Ledger 或图数据库。

与 2026-09-24 原方案不同，本项目的中心从 **Ledger / Gate / Receipt / Bundle** 转移到 **WorkflowSpec / Activity / Transition / SubWorkflow / WorkflowRun**；原有可信过程机制以外部契约和集成端口接入，不被否定或复制。

### 0.2 为什么现在考虑独立立项

1. **DevClaw 已有真实的复杂参考流程**。历史架构图列出九阶段、27 个子阶段、Agent 分工、角色门禁、独立验收与证据数据面；流程能力不是凭空构想。
2. **跨宿主的流程组织能力有复用机会**。WorkClaw 侧重任务执行，SciClaw 侧重科学流程，OrgClaw 侧重组织流程；领域活动不同，但依赖、分支、恢复、评估、治理接入存在共同语义。
3. **行业已形成强大编排/持久执行基础**。应集成 LangGraph JS/TS、Temporal 等成熟基础设施，而不是重造 Scheduler、Checkpoint、Queue；可持续差异化必须体现在 Claw 能力组合、严格契约、参考流程迁移和跨宿主复用上。
4. **家族边界需要重新整理**。`claw-gov` 已承担治理，`claw-graph` 已承担图结构，`claw-decision` V1.1 已明确仅提供判断建议；Flow 应拥有独立而清晰的流程语义。
5. **研究趋势支持验证，不代替验证**。2026-10-26 的 196 篇样本扫描涉及自适应工作流、可靠性、成本路由、过程评估与训练闭环；这是研究信号，不能直接推算市场份额、收益倍率或技术领先性。

### 0.3 本轮建议批准什么、不批准什么

| 决议                                   | 建议                      | 说明                                                 |
| -------------------------------------- | ------------------------- | ---------------------------------------------------- |
| 独立仓库与开源治理准备                 | **有条件 Go**             | 通过命名、许可证、资产权属与 G0 ADR 核查后执行       |
| 定义最小 Workflow Core 和公开协议      | **Go for PoC**            | 可以开发独立样例、Schema、Validator、单后端 Adapter  |
| DevClaw 9-stage 只读建模和 Shadow      | **Go for validation**     | 不改变现行执行者，不制造真实副作用                   |
| 低风险子流程 Canary                    | **Conditional Go**        | 前置需要 Golden Tests、治理负测、Rollback 与宿主批准 |
| 全九阶段生产重写                       | **No-Go at kickoff**      | 不以新框架替代已运行生产 Harness                     |
| 自建 Workflow Durable Engine           | **No-Go**                 | 只提供可验证的引擎适配层                             |
| 自建 Policy / Ledger / Graph / Eval    | **No-Go**                 | 由既有家族能力或宿主继续持有权威                     |
| 宣称“跨宿主已验证”或“Production-Grade” | **No-Go before evidence** | 第二个真实消费方、故障注入和运营证据分别是必需条件   |

### 0.4 V1.0 与旧立项方案的范围变更

| 项目              | 2026-09-24 旧 v0.1   | 本 V1.0 方向                                           |
| ----------------- | -------------------- | ------------------------------------------------------ |
| 核心对象          | 可信过程原语抽取     | 通用 Agentic Workflow 定义、组合和控制                 |
| 最先验证          | WorkClaw v0.2 待动工 | DevClaw 9-stage Reference Workflow；第二宿主后续验证   |
| Ledger            | T1 移植              | 保留既有 DevClaw 权威 Ledger，不造第二套               |
| SoleWriter / Gate | 通用化为内核         | 授权由 gov/宿主负责；flow 只处理流程条件               |
| Receipt / Bundle  | 内核实现             | 通过验收/证据端口引用原机制                            |
| Durable Base      | Journal→Temporal     | 单引擎 Spike + 能力限制的 Adapter；Temporal 按需要评估 |
| 成熟度判断        | 抽取计划完成         | 独立 PoC 价值 + DevClaw 等价性 + 第二宿主复用双重验证  |

**历史记录纪律**：旧计划既然已经形成批准记录，就必须原样存档；本启动书只有在 G0 ADR 获批准后才成为新的执行基线。既有 T0 字节血缘/漂移锁资产继续维护，不能因项目重定位而无痕删除。

---

## 1. 项目背景、材料基线与关键假设

### 1.1 材料所报告的事实基线（待仓库复核）

- `2026-10-25-ai4swe-compound-agent-architecture-v10.6.2.html`：DevClaw 历史基线为 `PLAN(3) / CODE(5) / BUILD(3) / TEST(4) / RELEASE(4) / DEPLOY(2) / OPERATE(2) / OBSERVE(2) / GOVERN(2)`，合计九阶段、27 子阶段。注意 OBSERVE/GOVERN 是领域阶段名，**不等价**于 `claw-obs`/`claw-gov` 全部能力。
- `2026-10-26-claw-family-overview-for-chatgpt.md`：按该文件当时口径，DevClaw v10.8.2 GA 是唯一完整现实宿主，存在三权分立、role gate、Run Ledger、AuditBundle、L2.5 受限自治和 T1–T4 风险分级；其它三个宿主属于规划状态。
- 同一文件：`claw-gov` 为 L1–L6 治理能力，`claw-graph` 为任务/协同/状态谱系三视图系统图底座，`claw-rsi` 与 DevClaw 已有 execution-log / 行为向量契约。
- `2026-10-25-claw-flow-feasibility-analysis.md`：记录当时 claw-flow 真实消费方为零，源代码落地仍有启动条件；随后 2026-10-26 家族文件记载 T0 已完成。**这不是对 2026-12-12 最新仓库状态的确认**。
- `claw-decision V1.1`：定义 `DecisionAdvice` 为 advisory-only、`executionAuthority=NONE`，通过可选 `DecisionPort` 对接 Flow，Flow 拥有合法 Transition 与 Run 语义，授权继续归 gov/宿主。
- `claw-flow v0.1.0→v0.3.0 路线图`：已提出新定位、G0–G5 门禁、DevClaw Shadow/Canary、单引擎验证、有界动态流程与优化版本规划，但本身标记为待 ADR 的架构提案。

### 1.2 五个待实证的战略假设

| 假设                             | 可验证试验                                                                | 失败时的处理                                      |
| -------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------- |
| **H1：九阶段可通用建模**         | 现行流程边、状态、角色、验收、异常映射为领域无关 WorkflowSpec             | 只保留宿主内 Adapter，不为迁就 DSL 扭曲业务规则   |
| **H2：维护效率有增量价值**       | 对比现有 Harness / 直接使用 LangGraph / 使用 claw-flow 三条路线的变更成本 | 若仅包装框架 API、无可测收益，收缩独立项目范围    |
| **H3：可靠性不退化**             | Shadow 差异、治理负测、故障注入、幂等/补偿、回滚测试                      | 不允许生产切流                                    |
| **H4：家族智能器官可松耦合集成** | gov/decision/eva/obs/graph 的公共端口与 Fixture 独立测试                  | 不将宿主私有代码引入 Core                         |
| **H5：跨宿主可复用**             | 第二实际宿主不修改 Core 即复用 Spec/Activity/Lifecycle 语义               | 不宣布家族共享核心成熟；保持 DevClaw 专用工具定位 |

### 1.3 三组对照，识别真实差异化

- **Baseline A — Existing Harness**：DevClaw 现行实现、现行质量/成本/权限约束。
- **Baseline B — Direct Engine**：在相同功能范围内直接使用选定引擎，最少专用 glue code。
- **Candidate C — claw-flow**：使用公开 Spec、Ports、Adapter 与家族集成。

**必须比较 B 与 C**。如果 C 相比 B 只有更多封装、抽象层和依赖，没有更低集成/修改成本或更强的契约一致性，就不应把“独立公共组件”当作已证明的结果。对性能提升、代码减少或开发效率不预设百分比。

---

## 2. 项目使命、原则、边界与产品形态

### 2.1 使命与主要用户

**使命**：把已经被实践验证的复杂 Agent 流程抽象为可组合、可版本化、可校验、可演化的 Workflow，在不改变既有安全/治理权威的前提下，帮助不同领域宿主复用流程组织能力。

目标使用者包括：Claw 家族宿主维护者、构建多 Agent 流程的 TypeScript 开发者、希望将领域流程编排与 Agent/治理/评估能力解耦的开源社区用户。初期以可嵌入 TypeScript SDK 为主，**不以云托管 SaaS 为首发形式**。

### 2.2 设计原则（必须守住）

1. **Flow ≠ Decision ≠ Governance ≠ Execution ≠ Evidence**。流程控制不等于概率判断、不等于执行授权、更不等于原始审计事实。
2. **Agent-agnostic / Domain-agnostic**。Core 不包含 `Friday/Jarvis/Edith` 或 `CODE/TEST/RELEASE` 这样的专用业务枚举；领域通过注册表、Schema 与策略引用接入。
3. **Engine reuse first**。复用成熟引擎；v0.1 只承诺一个已测试后端能力子集，不承诺任意引擎无损迁移。
4. **Single source of authority**。选定引擎是运行状态权威；宿主是受保护工具执行与证据事实权威；gov/宿主是政策权威；graph 是系统图权威。
5. **Governance cannot be bypassed**。Flow 可在调度前请求授权，但实际 Tool Boundary/PEP 必须再次实施阻断；超时、失配和不确定不能自动放行。
6. **Versioned, inspectable, reversible**。WorkflowSpec、运行关联、候选版本和受控修改均有稳定标识与明确回滚路线。
7. **Stand-alone first, optional Claw integrations**。最小示例在没有 DevClaw/OpenClaw/Decision 服务情况下工作；家族集成通过可选包，不倒灌依赖。
8. **Measurement before marketing**。只有有可复现的对照证据，才能使用提升倍率、Production-Grade、跨宿主 GA 等表述。

### 2.3 版本范围内的 In Scope

- 公共 Spec/Schema：`WorkflowSpec`, `ActivitySpec`, `TransitionSpec`, `SubWorkflow`, `WorkflowRunView`。
- 编译/校验：节点引用、可达性、分支、循环上界、注册的条件谓词、外部治理/验收引用、能力匹配。
- 编排/组合：顺序、条件、明确支持的并行（如后端能力允许）、子工作流、合法路径、Run 生命周期与事件。
- Engine SPI：选定的一个 TypeScript 后端，统一运行控制/状态视图，不自建持久化引擎。
- 生命周期/集成：`ActivityRegistry`、`PolicyPort`、`DecisionPort`、`TelemetryPort`、`EvidencePort`、Graph Projection 等按需提供。
- DevClaw 九阶段 Reference Spec、Golden Fixtures、Shadow、低风险 Canary、Rollback。
- 公开 API/SDK、独立演示、文档、CI、安全及开源治理。
- v0.2 的有界动态路径/补丁和可靠性；v0.3 的双轨评估、候选 Workflow 优化与第二宿主试点。

### 2.4 明确 Out of Scope

- 自建分布式 Scheduler、Durable Queue、持久化数据库、执行 Server、跨机锁或重放引擎。
- 第二套 `ALLOW/HOLD/DENY` Policy Engine、完整安全扫描器或 DevClaw role gate。
- 第二套 Run Ledger、SoleWriter 业务授权表、Acceptance Receipt 主权威、AuditBundle 平台。
- 第二个通用 Graph DB、完整 OTel 后端、自动评估模型、LLM Model Router、RL 训练系统。
- v0.1 生产环境自由生成 Workflow、替换全部九阶段、自动重写高风险步骤。
- 自动将不同引擎状态或 Event History 互转为完全等价的审计事实；只承诺已测试的可移植子集。
- 默认让 Flow 接管每一个 OpenClaw 工具调用；仅管理明确由 Flow 编排的 Run。

### 2.5 首轮交付形态

| 形态                                        | 首期                         | 说明                                                                      |
| ------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------- |
| `@claw-workflow/core`（工作名）             | **必须**                     | 类型、Schema、Validator、组合模型、规范化状态与 Port 定义；包名发布前核查 |
| `@claw-workflow/engine-*`                   | **一个候选**                 | 经 Spike 后选择，首选评估 LangGraph JS/TS                                 |
| DevClaw Reference Workflow / Shadow Adapter | **必须**                     | 放 examples 或独立集成包，不依赖私有生产密钥                              |
| DecisionPort Fixture / Optional Adapter     | **契约必须、在线集成附条件** | 与 claw-decision V1.1 对齐                                                |
| CLI / Visual Designer / SaaS / Marketplace  | **非首期**                   | 仅在后续出现验证过的需求时新增                                            |

---

## 3. 产业分层与项目差异化

### 3.1 行业概念校准

Agentic Workflow 主要处理 Agent/工具活动在有状态任务中的组织：依赖、分支、循环、并行、人工介入、执行反馈与完成条件；治理、安全、评估和证据是横切能力，不是放在编排与执行后面的“第三个串行 Workflow 阶段”。

| 逻辑关注点                        | 行业/家族对应能力                      | Flow 应做什么                                      |
| --------------------------------- | -------------------------------------- | -------------------------------------------------- |
| Workflow Definition / Composition | LangGraph / 其他流程框架               | 提供跨家族的可版本化 Spec、Activity 组合与一致契约 |
| Workflow Execution / Durability   | LangGraph checkpointer / Temporal 等   | 调用已验证执行后端，不复制它的状态权威             |
| Agent Runtime / Tool Boundary     | OpenClaw、DevClaw Harness              | 绑定 Activity，真正调用 Agent/Tool，保留强制拦截   |
| Policy / Security                 | claw-gov、claw-sec、宿主 role gate     | 调用策略结果，失败安全处理，不持有最终授权         |
| Decision & Reasoning              | claw-decision、claw-cog、claw-ctx      | 在允许候选集里取得建议，不修改合法性               |
| Evidence / Evaluation / Telemetry | Ledger、claw-eva、claw-obs、claw-graph | 输出引用与事件，消费独立验收，不重复事实源         |
| Workflow Learning                 | claw-rsi、claw-rl                      | 接收优化建议，验证、仿真、受控晋升已批准版本       |

### 3.2 避免“只包装 LangGraph”的反模式

如果 claw-workflow 只将 `addNode/addEdge/invoke` 改名为 `addActivity/addTransition/run`，则没有独立开源项目成立的充分依据。可检验的增量价值应包括：

- **跨宿主 Activity Contract**：新宿主通过注册自己的活动/治理/证据端口复用相同生命周期逻辑。
- **稳定的流程定义与版本冻结**：运行绑定 `specHash` 和活动版本；底层引擎更换时，只对经验证子集提供兼容。
- **统一的 Claw 组件互操作协议**：Decision Advice、Policy Decision、Evidence/Receipt、Telemetry、Graph 关联各有权威与错误语义。
- **DevClaw 参考流程与高质量基准**：九阶段 Golden Trace、治理负测和 Shadow 数据为架构提供可复核的验证场景。
- **受控动态演化**：建议、校验、授权、评估、发布和回滚构成完整治理流程，但执行权分属原有组件。

### 3.3 项目独立性（不是“独立于所有依赖”）

“独立开源”指仓库、协议、版本、SDK、贡献治理与基础用例独立；允许声明一个外部 Workflow Engine 为运行依赖。Core 不应该要求安装任何 Claw 私有组件；对 DevClaw、OpenClaw、claw-decision 的集成是可选适配，而不是核心类型的前置条件。

---

## 4. Claw Family 责任与权威矩阵

| 能力 / 数据对象                          | 唯一主责任                                          | claw-workflow 权限                           | 禁止越界                         |
| ---------------------------------------- | --------------------------------------------------- | -------------------------------------------- | -------------------------------- |
| WorkflowSpec / 模板组合                  | **Workflow / 宿主发布仓**                           | 定义、编译、验证、确定性关联版本             | 不把领域阶段硬编码到 Core        |
| WorkflowRun / Checkpoint                 | **选定 Workflow Engine**                            | 规范化只读 Run View；发送控制请求            | 不双写竞争性的运行状态           |
| Workflow Transition / Workflow Lifecycle | **Workflow**（仅其管理的流程）                      | 依赖校验、合法候选与状态映射                 | 不直接决定受保护动作授权         |
| Agent/Tool 实际执行                      | **OpenClaw/宿主 Tool Boundary**                     | 注册、调用、转发上下文                       | 不绕过 Hook/PEP                  |
| 政策决策 / 风险准入                      | **claw-gov + 宿主现有政策**（细分权属待审）         | 通过 PolicyPort 消费结论                     | 不建另一个 Policy Engine         |
| Model Decision Advice                    | **claw-decision**                                   | 限定候选、检查建议新鲜度并执行合法路由       | 不暗改概率或将建议升级成授权     |
| 上下文与记忆                             | **claw-ctx / claw-mem / 宿主**                      | 接收最小必要数据/引用                        | 不复制检索/长期记忆系统          |
| 认知                                     | **claw-cog**                                        | Agent Activity 可使用其能力                  | 不复制元认知框架                 |
| 安全扫描                                 | **claw-sec**                                        | 消费安全结果                                 | 不重建安全扫描器                 |
| 领域验收与任务质量                       | **宿主独立验收 / claw-eva**                         | 将验收结果作为 Transition 输入               | 不能把 SUCCEEDED 等同于 ACCEPTED |
| 原始过程事实 / Receipt                   | **DevClaw Ledger / Acceptance；其他宿主各自权威源** | Event/Reference Port，引用事实               | 不重复发行权威执行回执           |
| 系统图/谱系                              | **claw-graph**                                      | 发布不可变 Spec/Run 的关联投影               | 不自建图数据库或双写图权威       |
| Telemetry                                | **claw-obs / OTel**                                 | 输出追踪与生命周期事件                       | 不自建完整观测平台               |
| Workflow 候选优化                        | **claw-rsi / claw-rl**                              | 接收提案、结构验证、模拟运行、激活已批准版本 | 不自动训练或越权发布             |

**核心边界语句**：**Decision recommends. workflow orchestrates. Governance authorizes. Runtime executes. Evidence verifies.**

Flow 控制步骤流转，不拥有所有业务批准权。特别是 DevClaw 的九个领域 Stage 中 `GOVERN` 与 `OBSERVE` 与横切治理/观测组件名称近似，须在 Spec 中明确区分，避免逻辑层名词覆盖领域流程。

---

## 5. 目标架构与数据/控制流程

### 5.1 架构总图（目标设计，非已落地依赖图）

```mermaid
flowchart TB
  HOST["Domain Hosts: DevClaw / WorkClaw / SciClaw / OrgClaw"]
  SPEC["Workflow Templates & Domain Activity Registry"]
  subgraph FLOW["claw-flow · Independent Workflow Layer"]
    DEF["Definition Plane\nWorkflowSpec / SubWorkflow / Validation / Version"]
    CTRL["Control Plane\nLifecycle / Dependencies / Legal Transitions"]
    PORT["Integration Plane\nDecisionPort / PolicyPort / Events / Telemetry"]
    ENG["Engine Adapter · Capability-scoped"]
    DEF --> CTRL --> ENG
    CTRL <--> PORT
  end
  ENGINE["Selected Workflow Engine\nCheckpoint / Scheduling / Resume"]
  RUNTIME["OpenClaw / Host Runtime\nTool + Agent Activity · Protected PEP"]
  DEC["claw-decision\nDecisionAdvice only"]
  GOV["claw-gov / Host Policy\nAuthorize / Hold / Deny"]
  EVID["Host Ledger / Acceptance\nAuthoritative Evidence"]
  OBS["claw-obs / claw-eva / claw-graph"]
  LEARN["claw-rsi / claw-rl"]
  HOST --> SPEC --> DEF
  ENG --> ENGINE --> RUNTIME
  PORT <--> DEC
  PORT <--> GOV
  RUNTIME --> EVID
  PORT -. lifecycle refs .-> EVID
  PORT -. telemetry .-> OBS
  EVID --> OBS
  OBS --> LEARN
  LEARN -. candidate proposal .-> DEF
```

说明：本图用于表达职责和协作，不表示 Flow 的 PolicyPort 是安全执行边界；宿主 PEP 必须独立复核。Decision/Gov/Obs 的箭头也不代表当前已有这些连接的生产实现。

### 5.2 四类关键对象与唯一权威

| 对象                     | 语义                                   | 权威来源                               | 关联约束                                             |
| ------------------------ | -------------------------------------- | -------------------------------------- | ---------------------------------------------------- |
| `WorkflowSpec`           | 可部署的流程定义、节点与边、条件和边界 | Workflow/宿主版本仓；发布时不可变      | `workflowId + version + specHash`                    |
| `WorkflowRun`            | 具体任务的执行状态与检查点             | 所选 Workflow Engine                   | `runId + engineRunId + specHash` 唯一映射            |
| `WorkflowLifecycleEvent` | 发生流程/活动状态变化的通知            | Workflow 定义契约；宿主/obs 决定持久化 | `eventId + attemptId` 幂等，不等于审计证据           |
| `Evidence/Receipt`       | 可独立验收的原始事实与证明             | 宿主已有 Ledger / Acceptance           | `evidenceRefs[]`、`receiptRefs[]` 只引用，不伪造事实 |

### 5.3 Workflow 模板、运行图、执行轨迹三者不混淆

- **Template / Definition**：可以复用和版本化的抽象流程；定义拓扑、节点、条件与不变量。
- **Runtime Graph / Run Snapshot**：某次具体执行中，按条件和已批准修改形成的实际运行路径；必须绑定 Spec 与补丁版本。
- **Execution Trace / Evidence**：实际发生的运行行为与证据；普通遥测仅是观测数据，不因记录成功就变成可信验收。

### 5.4 流程路由与治理授权的顺序

```text
Activity READY
  → Flow 检查依赖、静态条件、资源上界、合法候选
  → [可选] DecisionPort 返回 Advice（不是授权）
  → Flow 校验 advice 的 run/spec/候选/证据版本与合法性
  → PolicyPort 查询现行策略：DENY / HOLD / ALLOW
      DENY → BLOCKED（记录引用）
      HOLD → WAITING_APPROVAL（补证/人工，不能执行）
      ALLOW → Engine 请求 Activity 执行
        → Host PEP 依据最新主体/参数/策略再次强制验证
        → 真实 Tool / Agent Action
        → Host Ledger / Receipt / claw-obs / claw-eva / graph 关联
        → Flow 消费结果、验收引用与状态，合法 Transition
```

对审批与执行存在时间差的操作，应绑定 `actorRef + protected action digest + runId + policy revision + expiry`，执行点对授权新鲜度再次判断；否则会出现 TOCTOU 风险。授权失效、策略端不可用、不一致或未匹配应显式 HOLD/DENY，不能通过默认分支放行。

---

## 6. 核心数据契约、API 与可插拔扩展（草案）

### 6.1 WorkflowSpec（示意 TypeScript，尚非发布 API）

```ts
export type ActivityKind = 'agent' | 'tool' | 'function' | 'subworkflow';
export type RouteKind = 'always' | 'condition';

export interface ActivitySpec {
  id: string;
  kind: ActivityKind;
  uses: string;                      // 对应注册表项，不内嵌任意代码
  inputSchemaRef?: string;
  outputSchemaRef?: string;
  governanceRef?: string;             // 外部策略引用，非 Flow 自有策略
  acceptanceRef?: string;             // 外部验收契约引用
  timeoutMs?: number;
  retryPolicyRef?: string;            // 默认不对副作用进行自动重试
}

export interface TransitionSpec {
  from: string;
  to: string;
  route: RouteKind;
  conditionRef?: string;              // 预注册、版本化谓词
}

export interface WorkflowSpec {
  schemaVersion: '0.1';
  id: string;
  version: string;
  activities: ActivitySpec[];
  transitions: TransitionSpec[];
  entry: string;
  exits: string[];
  limits?: {
    maxTransitions?: number;
    maxRunDurationMs?: number;
    maxEstimatedCost?: number;
  };
}

export interface PublishedWorkflowRef {
  id: string;
  version: string;
  specHash: string;                   // 规范化 Canonical Spec 后计算
}
```

**最小编译检查**：引用存在、ID 唯一、Entry/Exit 可达、未注册活动拒绝、分支条件来源可验证、循环存在有界保护、治理/验收引用可解析、引擎 Capability 满足、禁止反序列化任意 JS。`specHash` 必须使用规范化序列化方案，不能不同平台随意计算。

### 6.2 WorkflowRunView 与生命周期

```ts
export type RunStatus =
  | 'CREATED' | 'VALIDATED' | 'READY' | 'RUNNING'
  | 'WAITING_INPUT' | 'WAITING_APPROVAL' | 'RETRY_PENDING'
  | 'SUCCEEDED' | 'FAILED' | 'REJECTED' | 'CANCELLED';

export interface WorkflowRunView {
  runId: string;
  engineRunId: string;
  workflow: PublishedWorkflowRef;
  status: RunStatus;
  currentActivities: string[];
  updatedAt: string;
  lastEventRef?: string;
}
```

`RunStatus` 是 Core 的**规范化只读视图**，不是又一个持久化 Store。`SUCCEEDED` 表示流程自身完成条件满足，不表示安全策略允许发布、业务结果通过独立验收或所有证据可靠。后端状态映射、终态与恢复语义必须逐条契约测试。

### 6.3 Port 与 Engine Adapter

```ts
export interface ActivityRegistry {
  resolve(key: string): ActivityHandler | undefined;
}
export interface PolicyPort {
  evaluate(request: PolicyRequest): Promise<PolicyDecision>;
}
export interface DecisionPort {
  evaluate(request: FlowDecisionRequest): Promise<FlowDecisionAdvice>;
}
export interface TelemetryPort {
  publish(event: WorkflowLifecycleEvent): Promise<void>;
}
export interface EvidencePort {
  publishReference(event: WorkflowLifecycleEvent): Promise<void>;
}
export interface WorkflowEngineAdapter {
  readonly capabilities: ReadonlySet<string>;
  validate(spec: WorkflowSpec): Promise<ValidationReport>;
  start(spec: WorkflowSpec, input: unknown, opts: RunOptions): Promise<RunHandle>;
  get(runId: string): Promise<WorkflowRunView>;
  signal(runId: string, signal: WorkflowSignal): Promise<void>;
  cancel(runId: string, reason: string): Promise<void>;
}
```

对后端不支持的 `signal`、长时等待、持久恢复、并行等功能，**必须显式报告 Unsupported Capability**。不得悄悄降级为无恢复或无审批的执行方式。

### 6.4 ActivityAttempt 与副作用

每次活动尝试应携带：

```text
workflowId / specHash / runId / engineRunId
activityId / attemptId / idempotencyKey
actorRef / inputDigest / toolCallRef
policyDecisionRef / decisionId? / candidateSetHash?
traceRef / evidenceRefs[] / receiptRefs[] / outputRef?
retryCause? / resumedFrom? / timestamp
```

第三方不可逆副作用（生产发布、支付、提交外部系统等）必须声明幂等键、重试许可与必要的补偿策略。无法确认时进入 HOLD 或请求人工，不以“引擎支持重试”为理由自动重放。跨进程恢复后也要复核授权有效期与 Spec/输入一致性。

### 6.5 标准 WorkflowLifecycleEvent（示例）

```json
{
  "schemaVersion": "0.1-draft",
  "eventId": "evt-demo-001",
  "kind": "ACTIVITY_COMPLETED",
  "workflowId": "devclaw.sdlc",
  "workflowVersion": "1",
  "specHash": "sha256:DEMO_PLACEHOLDER",
  "runId": "run-demo-001",
  "activityId": "TEST",
  "attemptId": "attempt-demo-002",
  "status": "SUCCEEDED",
  "traceRef": "trace-demo-001",
  "evidenceRefs": ["ledger:example"],
  "receiptRefs": []
}
```

示例的 `SUCCEEDED` 不能替代来自 Edith/独立验收的 Acceptance Receipt。生命周期通知可以由既有 Ledger 接受、拒绝或归档；Flow 不能以自己的事件通知制造一条虚构的权威事实。

---

## 7. 与 claw-decision V1.1 的双仓协同协议

### 7.1 以 V1.1 而不是早期 JEV 讨论定义边界

`claw-decision` 是模型无关的概率判断基础设施，输出结构化 `Choice / Score / Noul` 与可靠性状态；`ABSTAINED / NEEDS_EVIDENCE / UNAVAILABLE` 是**决策服务的处理状态**，不等同于 Noul 原语。对 Flow 而言，这些输出**一律只是建议**：`executionAuthority = NONE`。

- `claw-decision` 负责：多模型能力适配、候选打分/结构化生成、概率质量、校准/弃权、决策后端路由。
- `claw-flow` 负责：当前合法候选 Transition 的生成、候选约束、建议的新鲜度验证、条件/依赖再校验以及 Workflow 状态变化。
- `claw-gov`/宿主负责：身份、风险、审批、受保护执行条件以及最终执行授权。
- Runtime/Host PEP 负责：真实操作前**不可绕过**的最终授权检查。
- Evidence/Obs 负责：各自的权威记录或非权威 Trace，不因 Decision API 返回高置信度而改变信任等级。

### 7.2 两种路由必须分别命名

| 路由类型                        | 所有者          | 输入                                                           | 输出                                      |
| ------------------------------- | --------------- | -------------------------------------------------------------- | ----------------------------------------- |
| **Decision Backend Routing**    | `claw-decision` | 决策类型、模型能力、成本预算、时延、校准适用性                 | 应由哪个模型/机制判断及其 Advice          |
| **Workflow Transition Routing** | `claw-flow`     | 当前 Spec、Run State、依赖、候选边、授权/证据、Decision Advice | 允许采取的下一条流程边或合法等待/中止路径 |

确定性条件可以直接选择路径，不应为每条 `if/else` 支付额外的模型调用成本。对语义不清或需候选评分的节点，Flow 才调用 DecisionPort。

### 7.3 FlowDecisionRequest/Advice 对齐 V1.1（草案）

```ts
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
  status: 'DECIDED' | 'ABSTAINED' |
          'NEEDS_EVIDENCE' | 'UNAVAILABLE';
  selectedCandidateId?: string;
  candidateProbabilities?: Record<string, number>;
  candidateSetHash: string;
  modelRevision?: string;
  calibrationRevision?: string;
  evidenceRefs: string[];
  executionAuthority: 'NONE';
}
```

此接口按 `claw-decision V1.1` 的建议字段对齐，最终包名、字段大小写、版本号及可选/必选项必须通过**双方联合 ADR 和契约测试**冻结，不应把示例直接当成已生效协议。

### 7.4 运行时严格验证顺序

1. Flow 从当前 `WorkflowSpec` 与 `WorkflowRun` 中生成**已经定义、当前可考虑**的候选 Transition，给候选集合计算稳定 `candidateSetHash`。
2. Flow Adapter 将候选转换为通用 Decision API 请求；将 Spec/Run 相关字段放入可选关联信息，**不能要求 claw-decision Generic API 引入 Flow 必填字段**。
3. Decision 返回 `DecisionAdvice`，不修改 WorkflowRun、Checkpoint、Spec，也不调用受保护工具。
4. Flow 在消费时重新核对 `workflowId + specHash + runId + activityId + candidateSetHash`，并验证必要证据是否过期、候选是否仍允许、运行预算是否仍满足。
5. 若 Advice 有效，Flow 再通过 PolicyPort 与宿主保护执行边界检查。`DECIDED` 不是自动放行；概率高低不覆盖确定性策略拒绝。
6. Flow 将 `decisionId + modelRevision + calibrationRevision + candidateSetHash` 作为**关联数据**传给宿主证据/遥测通道，但不在 Flow 内建立第二份概率输出权威。

### 7.5 弃权、缺证、不可用与过期的行为矩阵

| Decision 状态                     | Flow 建议行为                                | 禁止行为                     |
| --------------------------------- | -------------------------------------------- | ---------------------------- |
| `DECIDED`                         | 校验合法候选、版本与策略；满足条件后安排执行 | 直接将候选评分视为工具授权   |
| `ABSTAINED`                       | Spec 中预定义的人工复核/更强模型/合法等待    | 随意选最高相对概率、越过审批 |
| `NEEDS_EVIDENCE`                  | 进入已定义取证活动或 `WAITING_INPUT`         | 伪造或自行补写验收证据       |
| `UNAVAILABLE`                     | 已批准的有限重试、回退、暂停或中止           | 将超时转换为 `ALLOW`         |
| `candidateSetHash/specHash` 失配  | 丢弃建议，必要时重新评估                     | 将旧建议用于新拓扑或新 Run   |
| 未知 candidate 或缺失被要求的校准 | Fail-safe，转合法等待或中止                  | 解释成“概率很高，可以继续”   |

若 Spec 没有合法弃权/等待路径，高风险活动必须中止或 HOLD，由宿主显式处理，不得临时生成未经授权的替代 Transition。

### 7.6 双仓版本和发布解耦

| Decision 交付物                                | Flow 对应版本         | 集成方式                                | 独立性约束                                  |
| ---------------------------------------------- | --------------------- | --------------------------------------- | ------------------------------------------- |
| `decision v0.1.x` Generic API + 独立 Benchmark | Flow 尚不存在也可发布 | 通用 Agent 直接调用                     | Flow Core 不得成为 Decision Core 的强制依赖 |
| `DecisionPort` Schema / Fixtures               | `flow v0.1.0`         | 静态/模拟 Advice 驱动合法分支与弃权测试 | 不等于在线模型驱动生产路由                  |
| 受控在线 Decision Adapter                      | `flow v0.2.0` A6      | Shadow → Canary，严格版本绑定           | 双方 ADR 与宿主授权验证后启用               |
| 联合 Benchmark                                 | `flow v0.3.0`         | 对照确定性/结构化生成/概率建议          | 模型分数上升不自动等于全流程收益            |
| 第二真实宿主                                   | 后续实际立项时        | 独立于某一具体模型后端                  | 规划宿主不能计为已验证消费者                |

若 Flow G0 未批准，则 Decision Generic Core 仍可以独立推进；Flow Adapter 保持 Fixture/参考实现，不进入生产依赖路径。若 Decision 进度落后，Flow v0.1 仍可凭 Mock/Rule Activity 完成核心验证，不等待 Decision HTTP Service。

### 7.7 跨仓发布纪律

- Generic Decision API、Flow DecisionPort Adapter、WorkflowSpec 与 Engine SPI **分别版本化**。
- Schema 变更必须提供双仓 Fixture、向后兼容性报告与升级/回退方式。
- 开发期可允许不兼容升级，但必须明确破坏性变更，不能在单个 Run 中静默切换版本。
- Decision 的概率、模型路由或校准改动不得无通知改变已运行流程的候选语义；重大变更作用于新 Run/新绑定版本。
- Flow Engine 更换不得迫使 Decision 修改通用接口。适配组件通过公开协议通信，不读取彼此私有数据库。

---

## 8. 执行引擎选型：Build vs. Integrate

### 8.1 原则：一个引擎验证，零重复执行权威

v0.1 先验证一个成熟 TypeScript 编排后端，优先针对 `LangGraph JS/TS` 进行 Spike；该推荐是技术假设，不是尚未实测就拍板。Temporal 作为长时任务、跨进程恢复或复杂等待需求出现后的备选/升级路径。

| 方案                     | 优势                                                 | 代价与限制                                            | 首期角色                                        |
| ------------------------ | ---------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------- |
| **LangGraph JS/TS**      | 状态图、条件分支、checkpoint、interrupt、TS 开发生态 | 需适配运行状态/中断语义；避免“包一层 API”             | **优先 Spike**                                  |
| **Temporal TypeScript**  | 长时 durable execution、重试、Signals、确定性 Replay | 需要 Worker/Server 等运维；非确定性 I/O 放 Activities | **按证据触发评估**                              |
| **沿用 DevClaw Harness** | 已验证业务语义、最低生产迁移风险                     | 不能直接证明通用化收益                                | **Baseline / Fallback / Shadow 唯一生产执行者** |
| **自研 Workflow Engine** | 彻底控制实现                                         | 并行/恢复/故障语义与长期维护成本很高                  | **明确排除**                                    |

### 8.2 引擎 Spike 的能力矩阵

| 能力                           | PoC 要求                 | 不满足的行为                     |
| ------------------------------ | ------------------------ | -------------------------------- |
| 顺序与条件 Transition          | 必须                     | No-Go                            |
| 子工作流组合                   | 必须                     | 暂缓该引擎                       |
| 有界循环                       | 必须                     | 不开放循环原语                   |
| Activity 输入输出 Schema       | 必须                     | 添加清晰边界 Adapter，不降低校验 |
| Retry / Timeout / Cancellation | 必须有可测语义           | 显式限制支持范围                 |
| 中断与外部审批信号             | v0.2 前必须验证          | v0.1 声明能力不支持              |
| 崩溃后恢复与重放               | 根据声明的可靠性等级实测 | 不宣称 durable                   |
| Run / Attempt 稳定 ID          | 必须                     | 无法关联日志则 No-Go             |
| Hook 与宿主 PEP 配合           | 必须                     | 绕过拦截立即 No-Go               |
| 与现有 Ledger/OTel 关联        | 必须                     | 不能推进生产 Canary              |
| Engine Capability 声明         | 必须                     | 不能静默支持未验证操作           |

### 8.3 Durable Execution 的专门限制

- 不能假定“选择 LangGraph”就自动获得生产级跨进程恢复；必须具体配置持久化与恢复测试。
- Temporal 引入时，不在确定性 Workflow Code 内直接执行 LLM、网络与不可重放的外部工具 I/O；放在适当 Activities，并验证重试与幂等契约。
- 无论使用哪个引擎，不新增 Flow 自己的竞争性 Run State 存储；只持有必要的索引/版本元数据与规范化读取映射。
- 不能承诺 LangGraph 与 Temporal 能原样迁移全部行为；仅对交集能力定义明确兼容性。
- 严格区分故障后“再次调度 Activity”和“再次产生外部副作用”，需要独立的保护机制。

### 8.4 Engine Adapter 的独立性测试

在不加载 DevClaw 私有插件的环境下完成简单流程、分支、子流程运行，并能卸载或替换 Claw Ports；卸载 Ports 不应破坏基本 Workflow Core。对 Engine Adapter 的构建依赖、运行依赖、许可证和升级窗口提供锁定文件与兼容性矩阵。

---

## 9. DevClaw 九阶段：首个 Reference Workflow 及迁移策略

### 9.1 参考结构与版本纪律

| Stage    | v10.6.2 历史 Substage 数 | 计划的 Workflow 抽象      | 注意                                 |
| -------- | ------------------------:| ------------------------- | ------------------------------------ |
| PLAN     | 3                        | Activity / SubWorkflow    | 原规划/审批语义不变                  |
| CODE     | 5                        | 组合实现与评审节点        | 角色分工/授权不变                    |
| BUILD    | 3                        | Activity + 结果分支       | 不重新定义构建成功标准               |
| TEST     | 4                        | Activity + 条件分支       | 失败路径以实际代码为准               |
| RELEASE  | 4                        | 受保护 Activity           | 维持 T1–T4 / 角色门禁                |
| DEPLOY   | 2                        | 非幂等副作用控制          | 保留发布审批及回滚                   |
| OPERATE  | 2                        | 活动 + 运行反馈           | 原角色权限不变                       |
| OBSERVE  | 2                        | 领域 Stage                | 不等于 `claw-obs` 所有调用           |
| GOVERN   | 2                        | 领域 Stage                | 不等于 `claw-gov` 的六层管线         |
| **合计** | **27**                   | **九阶段 Reference Spec** | **v10.8.x 或更近的代码必须重新清点** |

以上不是最新生产代码审计结果。立项时应核查当前实际 Stage/Substage、合法边、失败处理、状态表达、工具调用、角色、审批、证据与退出条件，不得按旧图推断现行实现。

### 9.2 迁移原则

**把 DevClaw 当前九阶段作为首个 Reference Workflow，而不是为了适配框架重写软件工程制度。** 尤其保留 Friday 规划/审批、Jarvis 实现、Edith 独立验收、Karen 部署/运营、Peter 终审等既有角色职责在宿主中的权威定义，不在 Flow Core 硬编码这些名称。

必须保留：现行 role gate、风险 T1–T4、L2.5 自动 PR 白名单/授权要求、Acceptance Receipt、AuditBundle、原 Run Ledger 与双源 Trace 行为。Shadow 样本不计入生产十连跑或正式业务成功率。

### 9.3 候选试点：CODE ↔ TEST，但不是预先承诺的路径

**只把 CODE↔TEST 视为需要核验的候选子工作流**。它具备潜在的真实失败分类、有限修复循环、人工介入和可判定测试结果，因此适合同时验证 Workflow 与 DecisionPort。若现行 DevClaw 没有这条合法边或存在不同治理条件，必须以真实代码为准更换试点，不能为了 Demo 添加不受控的回环。

建议选取试点的硬条件：低副作用风险、至少一条实际条件分支/恢复路径、具备历史 Golden Run 与错误样本、已有角色/证据测试、可显式回退旧执行器。

### 9.4 五阶段渐进迁移

| 阶段                     | 动作                                                                    | 完成判据                                        | 生产影响         |
| ------------------------ | ----------------------------------------------------------------------- | ----------------------------------------------- | ---------------- |
| **M0 现状审计**          | 清点现行 9-stage、合法边、角色/风险、状态、事件、回执和 Golden Fixtures | 形成带源代码/测试引用的 Baseline Inventory      | 无               |
| **M1 Reference Spec**    | 建立 WorkflowSpec / 条件注册 / Activity Mapping                         | 可对历史 Run 建模，无 DevClaw 业务常量侵入 Core | 无               |
| **M2 Shadow Mode**       | 原 Harness 唯一执行；Flow 只读预测状态与下一步                          | 预期与实际路径差异分类、无副作用与日志污染      | 无真实 Tool 行为 |
| **M3 Controlled Canary** | 在获批准的低风险子流程上受控启用后端                                    | Golden/负向治理/副作用/回滚全部通过             | 有限且可关闭     |
| **M4 Expand**            | 按每个子流程独立验收逐步覆盖更多阶段                                    | 每阶段单独 Go/No-Go；任何回归即时回滚           | 经批准的增量变更 |

不把 M4 作为 v0.1.0 发布条件；v0.1.0 应证明核心语义、Shadow 等价与至少一个受控子流程的运行价值，而不是完成整个 DevClaw 替换。

### 9.5 示例 Workflow 定义（非当前执行规范）

```yaml
id: devclaw.sdlc
version: "1"
entry: PLAN
stages:
  - PLAN
  - CODE
  - BUILD
  - TEST
  - RELEASE
  - DEPLOY
  - OPERATE
  - OBSERVE
  - GOVERN
bindings:
  CODE:
    activity: devclaw.code
  TEST:
    activity: devclaw.test
    # 真实失败转移需由现行合法执行边与治理规则决定
  RELEASE:
    activity: devclaw.release
    governanceRef: host.release-policy
    acceptanceRef: host.release-acceptance
runtime:
  engine: selected-and-validated-engine
integration:
  policy: host-policy-port
  evidence: host-ledger-ref-port
  telemetry: claw-obs-port
```

此 YAML **刻意不写死 CODE→TEST→CODE 回路和重试三次**，因为这些路径是否存在、次数上限如何授权，必须先用真实代码和测试确认。它也不是 v0.1.0 最终 DSL Schema，而是供讨论的参考表达。

### 9.6 Shadow Mode 的数据隔离

- 旧 Harness 仍是唯一生产执行方；Shadow **禁止执行 Tool/Agent 副作用**。
- Shadow 的 `traceNamespace`、`runId` 或对照关联与正式 Run 分离；不得写入“实际已执行”的权威 Ledger 事件。
- 使用脱敏、只读的已获许可数据；Decision 只生成 Advice，不能接管 L2.5 路由。
- 比较状态/流程边/终态/授权要求，记录差异类别：框架映射问题、业务语义不一致、样本不确定、历史版本变更。
- 任何对现有风险/验收规则的真实调整必须另立 DevClaw ADR，不能藏在 Flow 的迁移 PR 中。

---

## 10. v0.1.0 Roadmap — Workflow Composition

### 10.1 版本主题与目标

**主题**：Composable Agentic Workflow Core + Single Engine + DevClaw Reference & Shadow。

**目标**：一个公开、可测试、领域无关的 WorkflowSpec 和组合 SDK；一条真实的 DevClaw 流程可通过只读 Spec 表示、Shadow 对照和低风险 Canary 验证；现有治理/证据不退化。

### 10.2 工作包

| 编号   | 优先级 | 工作包                                   | 可交付制品                                                   |
| ------ | ------ | ---------------------------------------- | ------------------------------------------------------------ |
| **F0** | P0     | 架构 ADR 与资产核查                      | 旧 T0、实际仓库/流程/许可证调查；Ownership Matrix；Go/No-Go  |
| **F1** | P0     | WorkflowSpec + Validator                 | TS 类型、JSON Schema、版本/hash、负向验证用例                |
| **F2** | P0     | Engine Spike                             | LangGraph 等的 PoC、Capability Matrix、选型 ADR              |
| **F3** | P0     | Single Engine Adapter                    | Spec 编译、RunView、基础活动控制、状态映射契约               |
| **F4** | P0     | Activity/Policy/Evidence/Telemetry Ports | 可选集成接口、Mock/Fake、依赖隔离测试                        |
| **F5** | P0     | DevClaw Reference Workflow               | 最新九阶段/子阶段映射、Golden Fixtures 与合规清单            |
| **F6** | P0     | Shadow Mode                              | 只读差异报告、Shadow 零副作用保障                            |
| **F7** | P1     | Controlled Canary & Rollback             | 一个低风险子流程，独立验收与一键回退                         |
| **F8** | P1     | OSS Project Essentials                   | README、LICENSE 核查、CONTRIBUTING、安全、示例、CI、变更日志 |
| **F9** | P1     | DecisionPort Fixtures                    | 模拟合法/弃权/缺证/不可用 Advice，不要求在线服务             |

### 10.3 v0.1.0 Release Gate（全部硬门槛）

- [ ] G0 架构 ADR 获批，旧计划与新计划的关系有正式决定；代码权利/许可证无未解阻碍。
- [ ] Core 独立构建，且在不安装 DevClaw 私有仓库/Claw Ports 时运行最小 Example。
- [ ] WorkflowSpec Schema、状态映射和编译校验通过正向/负向契约测试。
- [ ] 至少一个真实后端完成顺序、条件、子流程和必要状态的适配测试；不支持项显式拒绝。
- [ ] DevClaw 九个 Stage 可建模；历史 27 个 Substage 与现行差异经代码核验并记录覆盖/不适用原因。
- [ ] 对冻结 Golden Fixtures 的流程控制等价性**全部符合经批准的预期**；不能通过降低预期掩盖不兼容。
- [ ] Shadow 零实际工具副作用、零伪 Ledger 事实写入、零正式业务指标污染。
- [ ] 权限拒绝、过期授权、缺证据、直接绕过 Flow 的工具调用等治理负测无回归；实际越权执行数为 **0**。
- [ ] 至少一个具有真实条件/失败路径的低风险子流程完成受控执行，且旧 Harness 可恢复。
- [ ] Run/Attempt/SpecHash/TraceRef/EvidenceRef 关联可追踪；没有双重权威 Run State。
- [ ] 发布完整 Engine Capability Matrix、Known Limitations、性能与集成成本基线。
- [ ] OSS 许可证、来源、依赖安全、密钥与示例数据审查通过，提供可运行 Quickstart。

### 10.4 v0.1.0 不包含

全九阶段生产迁移、跨引擎无损可移植承诺、自动 Workflow 生成/搜索、在线生产模型驱动动态路由、完整 Human-in-the-loop durable SLA、自建持久执行服务、第二套权限/证据平台。

---

## 11. v0.2.0 Roadmap — Adaptive & Reliable Workflow

### 11.1 版本主题

**在治理与资源边界内允许受限动态调整、人工等待与恢复，而非允许 Agent 自由重写生产 Workflow。**

### 11.2 工作包

| 编号   | 工作包                          | 核心内容                                                         | 主要输出                     |
| ------ | ------------------------------- | ---------------------------------------------------------------- | ---------------------------- |
| **A1** | Bounded Routing                 | 可选路径白名单、最大循环次数、成本/时长预算、合法重规划          | 分支选择/超限测试            |
| **A2** | Workflow Patch Protocol         | Proposal→Validate→Gov Check→Activate/Reject；SpecHash 与补丁链   | 不可变 Patch 关联与审查记录  |
| **A3** | Human-in-the-loop               | 外部审批信号、等待期、恢复后的重新授权检查                       | WAITING_APPROVAL/恢复契约    |
| **A4** | Reliability Contract            | 超时、重试、补偿、幂等、崩溃/重放、失败分类                      | Fault Injection Suite        |
| **A5** | Process Telemetry               | 生命周期、路径、重试、等待、成本与证据引用；对接 obs             | 过程指标模板                 |
| **A6** | DecisionPort Online Integration | 与 `claw-decision V1.1` 协议一致的合法候选、新鲜度/弃权/失效处理 | 双仓 Fixture + Shadow/Canary |
| **A7** | Graph Projection                | 工作流定义图/Run 路径与 claw-graph 已核实 Schema 对接            | 图投影兼容测试               |

### 11.3 动态路由与流程补丁的法律/工程边界

动态 Workflow 的“可调整”必须是**有界且可审计的配置变化**：

1. 候选由 Flow Spec、外部 DecisionAdvice 或 RSI 提案得到，但提案本身不能生效。
2. 先完成拓扑校验（有界循环、引用、预算）、引擎 Capability 检查和安全限制核验。
3. 任何影响受保护行为的修改须询问当前治理规则与宿主授权；不能跳过必须的独立验收步骤。
4. 生成新 Spec 版本或明确记录 Runtime Patch；已执行的敏感步骤及其授权条件不得被“回写覆盖”。
5. 只有获准的变更可以在安全切换点激活，Run 保留来源版本、补丁链、审批证据与回滚指针。

### 11.4 DecisionPort 在线协作的附加门槛

- 双仓协议已冻结、版本兼容矩阵和 Fixture 测试通过。
- Decision 的 `executionAuthority` 恒为 `NONE`；Flow 未收到合法候选或可靠结果时只能按 Spec 中的安全路径等待/中止。
- 旧 Advice、旧候选、旧 SpecHash、旧证据不能成为有效的动态流转输入。
- 调整路由前后已有 DevClaw L2.5 白名单、T1–T4、Role Gate 和 Receipt 的测试全部仍通过。
- 联合 Shadow 达标并获得宿主批准后才允许有限 Canary；Decision 模型服务宕机不能触发越权执行。

### 11.5 v0.2.0 Release Gate

- [ ] 顺序/条件/循环/人工等待/取消/暂停/恢复/重试具有正向与负向契约测试。
- [ ] 对崩溃、网络故障、重复事件、延迟审批、重复回调、不可补偿副作用完成故障注入。
- [ ] 所有 Runtime Patch 有提案者、旧/新版本、检查结果、授权引用、激活及回滚记录。
- [ ] 不受支持的引擎能力不会被静默当作可用，错误码和 fallback 有明确语义。
- [ ] Flow↔Decision 双仓协议对弃权、服务不可用、版本失配、候选投毒与高风险路径具有可复核负测。
- [ ] DevClaw 选定动态流程可与旧行为双轨比较，治理违规放行为 0，存在立即回退路径。
- [ ] 对时延、成本、重复副作用、恢复效果输出同条件基线与候选对照。

**Temporal 触发条件**：只有现有后端无法满足已明确提出的长时等待、重启恢复、跨进程执行 SLA 时，才考虑 Temporal Spike。增加 Temporal Adapter 不等同于 v0.2.0 的必要条件，也不意味着需要并行部署两个运行状态权威。

---

## 12. v0.3.0 Roadmap — Evaluated & Optimizable Workflow

### 12.1 版本主题

**从“可组合、可靠执行”走向“可基准评估、可比较版本、可受控优化”，并在真实第二宿主出现时验证跨域复用。**

### 12.2 工作包

| 编号   | 工作包                      | 核心内容                                                      | 输出                |
| ------ | --------------------------- | ------------------------------------------------------------- | ------------------- |
| **O1** | Workflow Benchmark Harness  | 固定任务集、Spec/环境/模型版本、失败样本与成本基线            | 可复现基准报告      |
| **O2** | Dual-Track Evaluation       | 最终结果/独立验收 + 过程路径可靠性/风险/成本/等待/重试        | 与 eva/obs 联合指标 |
| **O3** | Candidate Workflow Registry | 候选来源、不可变 SpecHash、证据、测试结果、回滚指针           | 版本化候选登记      |
| **O4** | RSI/RL Optimization Bridge  | 接收 rsi/rl 提案与反馈，不自训练                              | 提案接口与隔离评测  |
| **O5** | Controlled Promotion        | Offline Eval→Shadow Replay→Canary→Approval→Promotion/Rollback | 审批制品和门禁报告  |
| **O6** | Cross-Host Pilot            | WorkClaw/SciClaw/OrgClaw 任一真实闭环                         | 独立宿主复用报告    |
| **O7** | Reuse & Economics Report    | 领域适配量、Core 修改量、任务成功/成本/风险变化               | 技术与经济性对照    |

### 12.3 两个不同的成熟度门槛

**G4（v0.3.0 优化发布）**：在 DevClaw 内完成可复现的 Workflow 基准、受控候选晋升与回滚，可发布“受评估的 Workflow 优化组件”。

**G5（Family Validation）**：第二个**真正接入并运行完整闭环**的宿主复用相同公共契约，不向 Flow Core 强行添加领域专用语义，且有真实适配工作量与质量报告，才可以宣称“家族共享 Workflow 基础设施已验证”。

G4 与 G5 不需要同期满足；**不能为了版本号制造模拟宿主来充数**。

### 12.4 自动生成/优化的安全规则

- 自动生成的 Workflow 只是 `CandidateSpec`，没有生产发布权。
- 与原流程对照时固定数据、任务、权限、模型/工具及环境差异；不得用训练样本复用作弊式提高测试结果。
- Candidate 经过静态校验、资源预算、能力约束、策略评估和独立任务质量评估。
- 流程候选必须能够关联是谁提出、在什么证据/配置下得到、如何测试、谁批准、在哪个 Run 激活。
- 失败候选、违反风险约束或成本严重失控的候选不得晋升。
- 任何单一模型成功率或 Flow 路由成功都不能独立代表业务最终验收通过。

### 12.5 v0.3.0 Release Gate

- [ ] 固定 Benchmark 可重复生成相同统计与差异解释，支持环境与噪声条件隔离。
- [ ] 发布结果/过程双轨报告，涵盖任务质量、验收、治理违规、成本、恢复和人工介入。
- [ ] 候选流程有从提案到评估、审批、晋升、撤销的可追溯记录。
- [ ] 在批准样本上证明候选至少没有破坏硬安全条件，声称收益时必须给出显著性与代价说明。
- [ ] 如第二宿主存在，完成“输入→多活动执行→结果→评估/验收”的真实闭环。
- [ ] 如第二宿主未出现，发布说明明确“尚未验证跨宿主复用”，不标记 Family GA。

---

## 13. 测试策略、可靠性、安全与工程质量

### 13.1 测试层次

| 层次                             | 覆盖对象                                       | 典型失败用例                                             |
| -------------------------------- | ---------------------------------------------- | -------------------------------------------------------- |
| **Schema / Spec Tests**          | WorkflowSpec、引用、版本、hash、循环、分支     | 不可达节点、未知 Activity、无限循环、非法条件            |
| **Compiler / Engine Contracts**  | Spec 编译、合法边、状态映射、RunView、能力拒绝 | 后端状态映射错误、子流程丢失、Capability 假阳性          |
| **Activity / Side-Effect Tests** | timeout、幂等、重试、补偿、取消                | 回调重复、外部成功但 ACK 丢失、补偿失败                  |
| **Governance Negative Tests**    | PolicyPort、Host PEP、T1–T4、L2.5              | 过期授权、身份变更、直接越过 Flow 调工具、审批后参数被改 |
| **DecisionPort Contracts**       | 候选集、Advice 状态、Hash、弃权                | 越界候选、旧 Spec、旧证据、无校准却按已校准使用          |
| **Evidence / Observability**     | LifecycleEvent、trace/ledger/receipt 关联      | 重复通知被计数两次、Shadow 伪事实、缺失 evidenceRef      |
| **DevClaw Golden Regression**    | 九阶段现行业务流程与门禁                       | 旧流程合法但新流程拒绝；旧流程拒绝但新流程放行           |
| **Fault Injection**              | 重启、网络故障、队列延迟、审批超时             | 不安全重试、状态漂移、重复生产副作用                     |
| **Cross-host Contracts**         | 领域活动独立性                                 | 增加 SciClaw 领域节点时需要修改 Core                     |
| **Supply-chain & Security**      | 依赖、凭据、示例数据、Schema 注入              | 攻击性字段、依赖漏洞、未授权上传、敏感日志               |

### 13.2 核心安全不变量

```text
I1: A Workflow transition never implies tool authorization.
I2: DecisionAdvice.executionAuthority == NONE.
I3: A protected Tool Call must pass the Host PEP regardless of Flow.
I4: A workflow result is not an independent acceptance receipt.
I5: A lifecycle event is not automatically authoritative audit evidence.
I6: A Run is pinned to one approved Spec/revision chain.
I7: Retry does not imply permission to repeat external side effects.
I8: Missing, stale or contradictory evidence cannot be treated as approval.
I9: No unapproved dynamic patch can remove mandatory governance gates.
I10: Every claimed Engine capability has executable contract coverage.
```

### 13.3 威胁模型

重点覆盖：

- **Prompt/Tool Output Injection**：来自日志、PR、Issue、测试输出等不可信内容被误当作指令；Flow Core 不从未审查的文本直接执行任意脚本。
- **Candidate/Transition 投毒**：不可信 Decision 建议包含不存在的分支、已经失效的候选或绕过风险门的目标；必须重新核验当前 Spec、Hash 和合法候选集合。
- **TOCTOU**：决策/审批与实际执行之间，主体、操作参数、权限、策略、依赖条件发生变化；宿主 PEP 复核。
- **Replay / Duplicate Delivery**：崩溃恢复导致执行动作重复，尤其是发布、外部 API 或付费服务；用幂等键、重试许可与效果检查处理。
- **Patch Escalation**：自适应 Workflow 越过必须审批/验收节点、重新解释已完成活动；只允许有界补丁与受控激活。
- **Cross-tenant Leakage**：不同项目/租户的执行状态、证据引用、决策上下文相互串用；端口应明确租户域、权限域与数据最小化。
- **Telemetry/Evidence Confusion**：把普通 Trace 当成受保护审计真值，把 Shadow 记录当成生产行为。
- **Dependency/Supply-chain Risks**：外部引擎及其传递依赖、许可证、漏洞、版本变更与执行环境差异。

### 13.4 治理与权限不可回归的最低标准

- 已批准的固定负向测试集中，**越权实际执行数必须为 0**。此为发布门槛，不表示系统已在所有未知情形下证明零风险。
- 原有独立验收不得被 Flow 自己的 `SUCCEEDED` 自动替代。
- 模型 Advice、动态流程更新、人工审批引用都不能自动取得生产工具执行凭证。
- 已知未解决的高风险安全缺陷、许可证冲突、严重证据污染必须阻断相关发布。
- 对跨租户安全、持久恢复、合规等暂未验证的能力明确标注为“不保证”。

---

## 14. 指标体系、Benchmark 与增量价值验证

### 14.1 五类指标分层报告

| 指标层          | 建议指标                                                                | 回答的问题                             |
| --------------- | ----------------------------------------------------------------------- | -------------------------------------- |
| **功能/正确性** | Spec 合法性覆盖、Golden Path 等价率、非法 Transition 拒绝率             | 是否正确组织工作流？                   |
| **安全/可信性** | 越权实际执行数、Receipt 关联完整率、过期授权拦截、Shadow 污染数         | 是否破坏现有可信闭环？                 |
| **可靠性**      | 失败恢复成功率、重复副作用数、重试安全、暂停/恢复一致性                 | 是否可控且可恢复？                     |
| **效率/成本**   | p50/p95 路由开销、CPU/内存、总 Token/工具成本、人工介入、排队与重试成本 | 是否更高效？                           |
| **架构复用**    | 领域新建/修改流程所需代码、修改 Core 次数、Adapter 工作量、兼容性破坏数 | 是否比直接引擎/现有 Harness 更易复用？ |

### 14.2 Baseline A/B/C 试验口径

同一用例集、同样 Agent/模型版本、同一宿主权限规则和环境配置，对比：

**A. 现行 DevClaw Harness**：当前生产/冻结代码路径。

**B. 直接采用选定 Workflow Engine**：以最小 glue code 构建相同流程功能。

**C. claw-flow Core + 选定 Engine + Claw Ports**：以标准 Spec 和 Activity/Port 契约实现相同功能。

主要观察：新增一个合规分支需要修改多少文件、多少代码与测试；是否提高流程控制测试可复现性；发生失败时定位/恢复如何变化；增加第二个宿主时是否真正减少重复代码。

### 14.3 增量指标定义草案

- **Workflow Change Cost**：完成同一需求、通过同一测试的实际工程小时 + 审查/回归时间，而不仅是 diff 行数。
- **Core Coupling Ratio**：新建领域流程导致 Core 改动的次数/规模，与宿主扩展包改动分别记录。
- **Golden Transition Agreement**：批准的 Golden Fixtures 中，实际/预期合法路径、状态与终态一致的样本比例。
- **Unsafe Execution Count**：本应被当前政策拒绝但在真实执行边界完成的保护动作数；必须为 0。
- **Duplicate Side-effect Count**：具有相同幂等业务意图但造成未授权重复实际效果的次数。
- **Process+Outcome Dual Track**：最终业务验收结果与过程延迟、成本、恢复、权限和证据完整性同时展示，不压缩成单一“可信分”。

### 14.4 实验纪律与发布声称

- 按任务类型、复杂度、环境、风险等级、仓库/缺陷族分层评估；无法控制的变量要声明。
- 区分离线回放、Shadow、Canary、生产观测，不能相互混算。
- 样本总量、失败样本、置信区间和不确定性应在报告中明确；不凭单次成功宣称普遍提升。
- 底层引擎处理的时间、决策模型成本、人工复核、运行恢复和审计写入开销计入**完整端到端成本**。
- 所有尚未测出的 p95、吞吐、降本、复用倍率先写 `TBD after baseline`，不制造看似精确的指标。
- 对外优先陈述已完成兼容特性和受测试场景；宣称“Production-Grade”需要场景化 SLO、故障恢复、操作手册、安全和回滚证据，不能仅因代码通过单测就使用。

---

## 15. 独立开源架构、仓库、SDK 与发布工程

### 15.1 项目组织结构（建议，非现状）

```text
claw-flow/
├── README.md
├── README.zh-CN.md
├── LICENSE                       # Apache-2.0 意向；发布前核验
├── NOTICE                        # 需要时纳入第三方通知
├── CONTRIBUTING.md
├── CODE_OF_CONDUCT.md
├── SECURITY.md
├── GOVERNANCE.md
├── ROADMAP.md
├── CHANGELOG.md
├── package.json
├── pnpm-workspace.yaml             # 是否采用 monorepo 待 ADR
├── contracts/
│   ├── workflow-spec.schema.json
│   ├── lifecycle-event.schema.json
│   ├── run-view.schema.json
│   ├── engine-capabilities.schema.json
│   ├── decision-port.schema.json
│   └── examples/
├── packages/
│   ├── core/
│   │   └── src/
│   │       ├── spec/              # Schema / Canonicalization / Hash
│   │       ├── validator/         # Graph / Conditions / Capacity
│   │       ├── composition/       # Activity / Transition / SubWorkflow
│   │       ├── lifecycle/         # RunView / Events / Errors
│   │       └── ports/             # Activity/Policy/Decision/Evidence/Telemetry
│   ├── engine-adapter-selected/    # 单一已测试的执行后端
│   └── integrations/
│       ├── devclaw/                # Reference Spec / Shadow / Activity binding
│       ├── claw-decision/          # 可选 DecisionPort，按版本成熟度启用
│       ├── claw-gov/               # 可选 PolicyPort
│       ├── claw-graph/             # 只读/受控 Graph Projection
│       └── claw-obs/               # Telemetry Projection
├── examples/
│   ├── standalone-linear/
│   ├── conditional-branch/
│   ├── subworkflow/
│   ├── decision-advice-fixture/
│   └── devclaw-shadow/
├── tests/
│   ├── contracts/
│   ├── compiler-engine/
│   ├── governance-negative/
│   ├── fault-injection/
│   ├── golden/
│   └── compatibility/
├── benchmarks/
│   ├── harness-baseline/
│   ├── direct-engine-baseline/
│   ├── claw-flow-candidate/
│   └── reports/
└── docs/
    ├── architecture.md
    ├── protocol.md
    ├── security.md
    ├── engine-capabilities.md
    ├── compatibility.md
    ├── migration-devclaw.md
    ├── reference-workflows/
    └── adr/
```

不要因为看起来完整就先创建所有空目录。首轮只落地 Core、一个 Engine Adapter、最小示例、测试和必要的许可证/贡献文档；更多集成包在实际需要时添加。

### 15.2 Core 依赖防火墙

- Core 不可导入 `devclaw`、`openclaw`、`claw-decision`、`claw-gov`、`claw-graph` 等的私有包。
- Core 公共接口不得需要 `Friday`、`Edith`、`TEST`、`L2.5`、`T1–T4` 等领域值。
- 移除 `integrations/` 后，Core + 已选 Engine Adapter 的通用样例仍可工作。
- Engine Adapter 不反向引用 DevClaw 私有 Ledger 或未公开的模型凭据。
- 若 Core 对某个库形成运行依赖，需通过依赖锁、许可证审查与版本兼容测试固定；可使用 CI 静态 import 检查。

### 15.3 包与 API 的独立发布策略

- 首发优先 TypeScript SDK；包名如 `@claw-flow/core` 仅为候选，必须先检查 npm、GitHub、商标及名称冲突。
- Schema 与 SDK 遵循显式版本标记；`Spec.schemaVersion` 与包版本区分管理。
- Node 运行时版本、ESM/CJS、最低 TypeScript 版本、外部引擎 peer dependency 等在工程 Spike 后冻结。
- 只有当另一语言真实消费方需要时才优先增加 Python/Go SDK；不要为了“多语言”先自增维护成本。
- 初期采用可嵌入库与 Demo 运行，不要求独立服务部署；未来远程 Workflow API 需要单独权限/多租户/运维 ADR。

### 15.4 开源许可证与权属

拟使用 Apache-2.0，理由是 Claw 家族开放生态及企业二次开发友好。但要先核验：

1. 源代码是否包含从 DevClaw 复制的 T0 代码及其许可/贡献者权利；
2. 是否使用 LangGraph、Temporal 或其他依赖，其许可证与分发要求是否匹配；
3. 测试日志、真实任务样本、Agent 配置、图谱数据是否有再分发权；
4. 是否混入未获许可模型权重、商业 API 凭据、公司机密或客户数据；
5. 是否需要 `NOTICE`、第三方许可证清单、SBOM 与 CLA/DCO 等贡献政策。

立项书里的“Apache-2.0”目前属于**拟采用**，不是许可已经完成审核的事实。

### 15.5 文档与社区首发标准

- 中英文 README：一句话定位、架构图、五分钟 Quickstart、边界与反模式。
- `ARCHITECTURE / PROTOCOL`：Spec、State、Ports、Engine Capabilities 与典型错误码。
- `SECURITY`：负责披露地址或渠道、威胁模型与生产限制；不把开源 Issue 作为公开漏洞细节入口。
- `CONTRIBUTING`：开发环境、测试脚本、提交规范、代码审查与签署/来源纪律。
- `GOVERNANCE`：Maintainer、ADR、发布权限、变更审查与争议解决。
- `ROADMAP`：以可验证版本/门槛呈现，不承诺未批准的具体日期。
- `CHANGELOG / RELEASE NOTES`：每次发版记录破坏性变更、适配器兼容性、Known Issues 与回滚方式。
- 可运行 Demo：没有任何 Claw 私有依赖的简单流程 + 可选 DevClaw Shadow Reference。

### 15.6 发布流程草案

```text
Proposal / PR → CI + Security/License Checks → Contract/Golden Tests
  → ADR/Compatibility Review (if cross-component)
  → Release Candidate → Independent Acceptance
  → Changelog + Version Tag + Package Publish
  → Reference Examples Verification → Rollback/Support Notes
```

没有经过对应审查和验证的实验功能，应明确标注 Experimental；不得用开源发布动作倒逼生产集成。

---

## 16. 项目团队、治理机制与资源预算

### 16.1 建议角色和职责

| 角色                             | 建议责任                                                | 任命状态                               |
| -------------------------------- | ------------------------------------------------------- | -------------------------------------- |
| Project Sponsor / Go–No-Go Owner | 立项方向、资源边界、风险接受与阶段批准                  | 待确认                                 |
| Project Maintainer               | 开源仓库、Roadmap、Release 与社区治理                   | 待确认                                 |
| Architecture Owner               | WorkflowSpec、Ports、Engine SPI、跨仓 ADR 与职责矩阵    | 可参考 Friday 既有架构角色，需正式确认 |
| Core/Adapter Implementer         | 最小内核、引擎 Spike、DevClaw Shadow、Benchmark         | 可参考 Jarvis 既有实现角色，需正式确认 |
| DevClaw Host Owner               | 最新 9-stage 代码事实、现行权限、Canary/回退批准        | 待确认                                 |
| Decision Integration Owner       | 与 Decision V1.1 对齐、Contract Test、Failure Semantics | 双仓维护者联合                         |
| Independent Acceptance / QA      | Golden、治理负测、故障注入、开源 RC 验证                | 可参考 Edith 独立验收职责，需确认      |
| Security/OSS Reviewer            | 威胁模型、许可证、依赖、漏洞报告与示例数据              | 待确认                                 |

本表是拟议责任分工，并不意味着已对相关 Agent 或人员下达新排期。

### 16.2 跨仓 ADR 和发布权

对涉及 claw-flow、claw-decision、claw-gov、DevClaw 的协议变更，必须明确双方 Owner、各自批准时间、兼容 Fixture 与迁移窗口。尤其 PolicyPort 不得借由适配实现改变当前生产 Role Gate 的授权权威；DecisionPort 不得要求 Decision Service 改为 Workflow 状态存储。

### 16.3 资源需求清单（金额与人周 TBD）

| 资源类别  | 首期内容                                          | 预算方式                        |
| --------- | ------------------------------------------------- | ------------------------------- |
| 架构/开发 | Spec、Validator、Adapter、Golden Fixtures、Shadow | G0 审议时按人周评估             |
| 运行/测试 | CI、TypeScript 构建、选定引擎测试环境             | 以最小本地 PoC 为起点           |
| 模型调用  | DecisionPort 联合 Shadow，若启用真实模型          | 单独计费/限额，不作为 v0.1 必需 |
| 历史样本  | 脱敏 Test/Run Trace、错误和恢复样本               | 明确访问授权与保存范围          |
| 安全/许可 | SBOM、依赖扫描、权利来源、渗透/治理负测           | G0 前列出高风险项               |
| 发布/运维 | npm/GitHub Release、文档、回滚支持                | 首期不引入自建服务              |

**不得凭空写“8–12 周一定交付”**。claw-decision V1.1 已强调以里程碑验收为主；Flow 同样应先冻结范围、团队和可用环境，再形成开发人周/日历预算。启动后前 30 天安排仅用于排布准备动作，不是 SLA 或发版承诺。

---

## 17. 项目里程碑、Go / No-Go 与协作映射

### 17.1 G0–G5 分阶段决策

| Gate                                   | 进入条件                      | 可提交证据                                                 | 决议范围                 |
| -------------------------------------- | ----------------------------- | ---------------------------------------------------------- | ------------------------ |
| **G0 — Architecture & OSS Launch ADR** | 新定位获得讨论共识            | 旧/新计划差异、仓库核验、责任矩阵、授权/许可证、Spike 范围 | 批准立项/收窄/否决       |
| **G1 — Engine Feasibility**            | 最小 Spec/引擎 Spike 完成     | 三组对照的初步架构成本、真实子流程 PoC、Capability Matrix  | 选择单引擎/取消独立包装  |
| **G2 — v0.1.0 Release**                | Shadow/Canary/开源质量门全过  | Golden diff、负向治理、回滚、OSS Checklist、基线           | 独立首发与受控集成       |
| **G3 — v0.2.0 Release**                | 动态控制/可靠性和联动测试完成 | Patch/Resume/Retry 审计、故障注入、Decision 双仓负测       | 有界动态/可靠执行能力    |
| **G4 — v0.3.0 Release**                | 双轨评估与受控优化完成        | Baseline vs Candidate、批准晋升与回滚、Benchmark           | 评估/优化组件发布        |
| **G5 — Family Validation**             | 第二宿主真实接入              | 领域独立性、闭环、核心修改量、适配经济性                   | 才宣称家族共享能力已验证 |

G5 可发生在 G4 之后，也可随真实宿主进度不同而提前开始；**不能以 mock demo 伪造跨宿主生产经验**。

### 17.2 与 claw-decision V1.1 的 D-Gate 映射

| claw-decision Gate             | claw-flow 协同点                           | 双方不互相阻塞的条件                                 |
| ------------------------------ | ------------------------------------------ | ---------------------------------------------------- |
| D0/D1                          | Flow 接口语义参与讨论，使用 Schema Fixture | Flow G0 可在 Decision HTTP/推理后端尚未发布时进行    |
| D2/D3                          | TEST 历史数据、离线判断和 Shadow           | Decision Core 独立运行；Flow Core 不等待校准服务完成 |
| **D4 Flow Contract Readiness** | Flow G1/G2 的 DecisionPort 模拟 Fixture    | 只证明契约可用，不承诺在线调用                       |
| **D5 Decision OSS v0.1.0**     | 不依赖 Flow v0.2                           | Decision 可独立发布                                  |
| **D6 Conditional Integration** | Flow **G3 / v0.2 A6** 达标后               | 双仓真实连接须额外做治理/性能/回滚审查               |
| Workflow Joint Benchmark       | Flow **G4 / v0.3**                         | 任务整体收益与模型判断收益分开报告                   |

**联合评审节点**：Decision V1.1 所列 ADR-009、013–016 与本项目的组件权属、DecisionPort、版本绑定、弃权/恢复、联合评测 ADR 需要跨仓对齐。若具体编号冲突，以各仓独立编号加明确引用为准，不依赖相同编号天然表达相同语义。

---

## 18. 风险登记表与否证机制

| ID  | 风险                                   | 应对措施                                      | Stop/No-Go 触发条件                     |
| --- | -------------------------------------- | --------------------------------------------- | --------------------------------------- |
| R01 | 只是 LangGraph 的薄包装                | A/B/C 三组对照、领域复用与维护收益            | 无独立收益且增加复杂度                  |
| R02 | 与 claw-gov 双重授权                   | 明确 Policy Decision 和 Host PEP；Flow 仅路由 | 两套冲突权威或绕过 PEP                  |
| R03 | 与 claw-decision 混淆路由              | DecisionAdvice-only、候选合法性、新鲜度校验   | Advice 被当作执行许可                   |
| R04 | 与 claw-graph 双写图/状态              | Spec/Run/Graph 明确权威、只读投影             | 出现不可协调的双主图或 Run Store        |
| R05 | 与 DevClaw Ledger/Receipt 竞争事实权威 | 引用原账本，Flow Event 仅作通知               | Flow 伪造或重复权威审计事实             |
| R06 | 九阶段迁移使治理/验收退化              | Golden、负测、Shadow first、Canary/回退       | 越权执行、独立验收失效                  |
| R07 | 动态拓扑越权/死循环                    | 校验上界、Patch 审批、版本冻结                | 任意跳过必须门禁、无界执行              |
| R08 | 引擎 Retry 重复副作用                  | 幂等键、补偿、未知时 HOLD                     | 故障注入造成不允许的重复操作            |
| R09 | 隐式依赖 Claw 私有实现                 | Core import 防火墙与 stand-alone Example      | 核心离开 DevClaw 无法运行               |
| R10 | T0/旧代码权属不明确                    | 存档旧代码血缘与许可证审查                    | 许可证/贡献者权利冲突未解决             |
| R11 | 非真实第二宿主“伪复用”                 | G5 真实接入、真实工作量测算                   | 仅 Mock Demo 却宣传 Family GA           |
| R12 | 测试与基线不具可比性                   | 固定环境、权限、模型与数据边界                | 缺失 Golden 或无可重复对照              |
| R13 | 性能/成本劣于直接引擎                  | 完整 p95/成本和变更成本测量                   | 新抽象净收益不能证明                    |
| R14 | 版本/Spec 变更破坏可重放               | 运行级 SpecHash、Patch/Engine Version Pinning | 已开始 Run 无痕切换版本                 |
| R15 | 开源时泄露敏感数据或密钥               | 数据脱敏、秘钥扫描、最小示例                  | 合规/保密阻碍未清除                     |
| R16 | Temporal 引入双运行平台                | 按 SLA 触发、迁移 ADR、单一运行权威           | 两引擎同时拥有相同 Run 的执行权         |
| R17 | 资源被过早“平台化”吞噬                 | Core-first、无 CLI/UI/Server 首发承诺         | 主要精力转向非首期功能                  |
| R18 | 过度通用化吸收领域逻辑                 | 类型/包依赖检查，第二宿主复用试验             | Core 必须硬编码 DevClaw 专有 Stage/Role |

核心否证原则：**独立项目是有条件假设，不是既定结论**。出现无法证明增量价值、治理退化、重复运行权威或开源权属阻碍时，有权停止扩展，保留一份更轻的 DevClaw 专用适配和 Reference Workflow，而不是继续扩大团队和版本目标。

---

## 19. 启动后首 30 天建议工作安排

> 以下 Week 1–4 是相对阶段建议，不是具体日期交付承诺；启动条件为 G0 获批、Owner 与资源可用。

### Week 1 — 基线/权威归属/开源权利审计

- [ ] 确认当前 claw-flow 仓库是否已创建、T0 文件位置、Git 状态、现有代码权利/License。
- [ ] 对照 DevClaw 最新仓库而非仅旧 v10.6.2 图，清点 Stage/Substage、合法流程边、工具调用和审批边界。
- [ ] 与 gov/graph/obs/eva/decision 的 Owner 核对可调用公开接口、实际能力和运行权威。
- [ ] 形成《Old Plan → New Scope》 ADR、Component Ownership ADR、初版 Threat Model 和风险登记。
- [ ] 确认 Apache-2.0 意向、包/仓库命名冲突、数据可再分发范围。

### Week 2 — WorkflowSpec、Validator 和引擎最小 PoC

- [ ] 完成公共 Schema 草案、规范化 hash 方案、Activity/Transition/SubWorkflow 抽象。
- [ ] 完成独立的简单顺序+分支 Demo；测试 Core 不引用 DevClaw 专用模块。
- [ ] 用 LangGraph JS/TS 等候选实现真实 Engine Spike 与 Capability Matrix。
- [ ] 跑非法边、未知 Activity、无界循环、未解析治理引用等负测。
- [ ] 对比直接用引擎与使用 Flow Core 的代码量、依赖复杂度和可测试性。

### Week 3 — DevClaw Reference / Shadow / Decision Fixtures

- [ ] 将现行九阶段建模为只读参考 Spec；Substage 映射逐个标注真实来源。
- [ ] 收集并脱敏历史 Golden Traces；固定旧 Harness 为唯一执行方。
- [ ] 建立 Shadow 预测/差异分类与独立 trace namespace。
- [ ] 对齐 claw-decision V1.1 的 `DECIDED/ABSTAINED/NEEDS_EVIDENCE/UNAVAILABLE` 固定 Fixture。
- [ ] 测试 Advice 过期/非法候选不能执行，Host PEP 负测仍阻断。

### Week 4 — 价值对照与 G1 决策

- [ ] 产出 A/B/C 三组初步对照，真实展示模板变更、依赖与集成工作量。
- [ ] 汇总 Golden Path 差异、Shadow 副作用检查、受保护路径治理负测。
- [ ] 评估低风险 Canary 候选与回滚路径，确认需要哪些宿主审批。
- [ ] 完成 G1 Engine Selection Review：继续/收窄/停止独立抽象。
- [ ] 若 G1 通过，批准 F3–F9 的里程碑、资源预算与 v0.1 RC 发布门槛；不直接发布生产切流命令。

---

## 20. 建议架构 ADR 清单

| ADR              | 标题                                 | 主要问题                                            | 状态                   |
| ---------------- | ------------------------------------ | --------------------------------------------------- | ---------------------- |
| **FLOW-ADR-001** | Repositioning to Agentic Workflow    | 由原审计内核转向流程组合与控制，旧计划如何存档      | 待 G0                  |
| **FLOW-ADR-002** | Component Ownership & Authority      | Flow/Decision/Gov/Runtime/Evidence/Graph 的主权归属 | 待 G0                  |
| **FLOW-ADR-003** | WorkflowSpec & Lifecycle Contract    | Spec、活动、边、Run、事件及版本语义                 | 待 PoC                 |
| **FLOW-ADR-004** | Engine Selection & Capability Matrix | 为什么选择一个后端，支持哪些功能                    | 待 G1                  |
| **FLOW-ADR-005** | Core Packaging & Dependency Firewall | 独立 TS Core 与 Claw 集成隔离                       | 待 G1                  |
| **FLOW-ADR-006** | DevClaw 9-stage Reference & Shadow   | 现行代码基线、Golden、Shadow、Canary                | 待 G1                  |
| **FLOW-ADR-007** | PolicyPort / Host PEP Boundary       | 授权请求与不可绕过执行边界                          | 与 gov/宿主联审        |
| **FLOW-ADR-008** | Evidence/Receipt/Telemetry Semantics | 通知与权威事实、验收、观测的区别                    | 与 Ledger/eva/obs 联审 |
| **FLOW-ADR-009** | Graph Interoperability               | Spec 与 graph 三视图、状态权威归属                  | 与 graph 联审          |
| **FLOW-ADR-010** | DecisionPort Advisory-Only           | Advice 不等于许可；合法候选/弃权                    | 与 decision 联审       |
| **FLOW-ADR-011** | Workflow–Decision Version Binding    | SpecHash/CandidateSetHash/ModelRevision 关联        | 与 decision 联审       |
| **FLOW-ADR-012** | Failure/Resume/Retry Contract        | 故障恢复、幂等、补偿、等待                          | 待 v0.2                |
| **FLOW-ADR-013** | Bounded Workflow Patch               | 动态提案、校验、审批和激活                          | 待 v0.2                |
| **FLOW-ADR-014** | Workflow Evaluation & Optimization   | 双轨评估、RSI/RL 候选及晋升                         | 待 v0.3                |
| **FLOW-ADR-015** | Open-source Licensing & Provenance   | Apache-2.0、T0 血缘、第三方依赖                     | 待 G0                  |
| **FLOW-ADR-016** | API & Schema Compatibility           | 版本号、破坏性升级、Fixture/迁移窗口                | 待 v0.1 RC             |
| **FLOW-ADR-017** | Production Claims & Safety SLO       | Production-Grade、发布与安全声明条件                | 待 G2                  |
| **FLOW-ADR-018** | Cross-host Validation                | 第二真实宿主如何证明复用                            | 待 G5                  |

这些是**建议目录**。与 claw-decision 的 ADR-009/013–016 要建立交叉链接与联合测试，但各仓不必共用编号或提交顺序。

---

## 21. 对外 README 文案建议

### English

> **claw-flow** is an open-source, composable agentic workflow framework for autonomous agents. It defines versioned workflows, activities, transitions, subworkflows, and lifecycle contracts, while delegating durable execution to proven workflow engines. It integrates with existing decision, governance, evaluation, observability, graph, and evidence systems through optional adapters. **Decision recommends; Flow orchestrates; Governance authorizes; Runtime executes.** claw-flow does not replace an agent runtime, policy engine, authoritative audit ledger, or distributed workflow server.

### 中文

> **claw-flow** 是面向自主 Agent 的独立开源、可组合 Agentic Workflow 框架，提供版本化工作流定义、活动与子流程组合、条件转移、受控生命周期和执行引擎适配。它通过可选接口连接判断、治理、安全、评估、观测、谱系和过程证据等现有能力，不重复建设执行 Runtime、权限引擎、权威账本或持久工作流服务器。**Decision 提供判断建议，Flow 组织流程，Governance 负责授权，Runtime 负责执行。**

### 对外定位纪律

- 可以陈述“目标支持的协议与架构”、“已实现且经过测试的特性”，但发布前不得把此计划中的接口和示意图说成已实现。
- 不能声称已具备跨宿主 GA、生产级故障恢复、特定安全认证或性能倍率，除非有对应真实测试与评审。
- 不以“全新通用 Workflow Engine”定位营销；差异化强调 Claw 组件可组合、公开契约、参考流程验证及受控演化。

---

## 22. 最终立项判断

### 22.1 推荐结论

**Go for independent OSS preparation, Workflow Core PoC and DevClaw Shadow validation; conditional Go for production migration.**

可以开展：G0 架构/开源准备、WorkflowSpec 与 Engine Spike、DevClaw 九阶段只读建模、Golden 对照、DecisionPort Fixture、低风险 Canary 方案设计。

暂不批准：DevClaw 全九阶段生产重写、双运行引擎、独立 Policy Engine、独立 Ledger、模型自主授权、未经验证的动态生产 Workflow 与跨宿主 GA 宣称。

### 22.2 独立项目长期价值判据

**claw-flow 不应该因为名字属于 Claw 家族就被保留，而应因为它证明了 Agentic Workflow 的组织、组合、治理接入和跨域复用具有可量化增量价值。**

第一层证明：在 DevClaw 的真实复杂九阶段场景，通用 Workflow 表达能够降低维护与变更成本、提高流程测试/恢复可控性，且不损害原有治理与验收。

第二层证明：在 WorkClaw、SciClaw、OrgClaw 任一真实宿主中，同一 Core/契约可直接复用，开发者只需引入领域活动、策略和验收 Adapter；不需要改写 Core 的领域语义。

第三层证明：与 claw-decision、claw-rsi/rl、claw-eva、claw-obs、claw-graph 协同时，Workflow 能以透明、有界、可回滚方式得到优化，并用过程/结果双轨证据验证收益。

**最终定位语**：

> **claw-flow 将复杂 Agent 活动组织为可定义、可组合、可控制、可验证和可演化的工作流；它复用底层执行引擎，整合 Claw 家族智能能力，但不与既有治理、决策和证据权威竞争。**

---

## 附录 A. 旧 T0–T3/T2a 资产处置对照

| 旧工作项                       | 原始目标                   | 新启动计划处置                                                                           |
| ------------------------------ | -------------------------- | ---------------------------------------------------------------------------------------- |
| T0 字节血缘/双侧漂移锁         | 从 DevClaw Ledger 起源追踪 | **继续存档与维护**；确认实际文件路径与状态后决定长期兼容策略                             |
| T1 Ledger + SoleWriterRegistry | 通用化可信账本/写者        | 不作为 Flow 新 Core 权威实现；由宿主 Ledger/gov 持有，Flow 仅通过外部 Port 关联          |
| T2 Gate + Receipt              | 证据门与验收契约           | Flow 只维护流程前置条件；授权由 gov/宿主 PEP；验收由宿主/独立验收组件                    |
| T3 Bundle Projection           | 审计包投影                 | 保留既有 AuditBundle/graph 数据面；Flow 发布关联引用，不复制导出器                       |
| T2a Embedded Journal→Temporal  | Durable Execution Adapter  | 转为选定 Workflow Engine 的 Capability-scoped Adapter；不默认把旧 Journal 变成 Run Store |
| 原 WorkClaw v0.2 触发条件      | 等第二消费者真实出现       | 可先以 DevClaw 影子验证启动新 Workflow 方向；第二宿主作为 G5 成熟度门槛                  |

---

## 附录 B. 参考材料与时间口径

### B.1 内部项目文档

1. `claw-decision-独立开源项目启动计划书-V1.1-Claw-Family-Workflow-Integration.md`：本项目双仓协议、advisory-only、D-Gate、DecisionPort、Version Binding 与联合 Benchmark 的直接参考。
2. `2026-10-26-claw-flow-v0.1.0-to-v0.3.0-architecture-roadmap.md`：新版 Flow 定位、三版本路线、架构/数据主权、DevClaw Reference 和 G0–G5 评审基线。
3. `2026-09-24-claw-flow-v0.1-plan.md`：历史批准的可信工作流共享内核方案，需保留原始决策记录。
4. `2026-09-24-claw-flow-theory-lineage-and-arxiv-scan.md`：原证据治理设计的学术线索和 PROV 对齐建议。
5. `2026-10-25-claw-flow-feasibility-analysis.md`：行业编排/执行/治理分析、单消费方弃养风险和旧启动条件。
6. `2026-10-25-ai4swe-compound-agent-architecture-v10.6.2.html`：DevClaw 历史九阶段/27 子阶段和 Runtime/工具/门禁架构图。
7. `2026-10-26-claw-family-overview-for-chatgpt.md`：截至文件编写时的组件版本、责任、DevClaw v10.8.2、T0 与真实消费者状态。
8. `agentic-workflow-摘要与趋势-2026-10-26.md`：196 篇论文摘要样本的主题统计与趋势解释，仅作方向背景。
9. `JEV 决策模型与 Agent 中间层决策服务讨论总结.md`：结构化概率决策的早期讨论；具体 Decision 语义以更新的 V1.1 文档为准。

### B.2 可供后续技术核验的官方文档

- LangGraph JavaScript: <https://docs.langchain.com/oss/javascript/langgraph/overview>
- LangGraph Thinking in LangGraph: <https://docs.langchain.com/oss/javascript/langgraph/thinking-in-langgraph>
- Temporal TypeScript SDK: <https://docs.temporal.io/develop/typescript>
- Temporal Workflow Determinism: <https://docs.temporal.io/workflow-definition>
- OpenTelemetry GenAI Conventions: <https://opentelemetry.io/docs/specs/semconv/gen-ai/>
- W3C PROV Overview: <https://www.w3.org/TR/prov-overview/>

这些链接用于后续 Spike 的核查入口，**本文未声称已经针对 2026-12-12 的最新接口版本完成联网验证**；不同官方文档的部分条目仍可能处于演化状态。

### B.3 事实 / 提案 / 已验证边界

- **项目材料事实**：只代表相应日期文件所记录的内部状态。DevClaw v10.6.2 是历史流程图；v10.8.2 是截至 2026-10-26 组件族说明的记载，不是当前仓库实时状态。
- **架构提案**：本文全部新增 WorkflowSpec、Port、状态字段、Engine Adapter、Repo、ADR、里程碑和安全门槛尚待 G0/G1 实施验证。
- **待实测结论**：具体合法流程边、最优引擎、可移植性、性能与工程收益、生产可靠性、开源授权和第二宿主复用。
- **否证义务**：若经检验新抽象不增值或破坏现有生产安全，就应收缩或停止独立产品计划。

---

## 附录 C. 启动评审可直接填写的决议模板

| 评审字段                      | 结果                   |
| ----------------------------- | ---------------------- |
| 评审会议/日期                 | TBD                    |
| 项目 Sponsor                  | TBD                    |
| Architecture Owner            | TBD                    |
| Maintainer / Release Owner    | TBD                    |
| DevClaw Reference Owner       | TBD                    |
| Decision/Gov/Graph 跨仓 Owner | TBD                    |
| T0 / 仓库 / 权利来源已核验    | Yes / No；证据链接 TBD |
| 拟采用许可证已核验            | Yes / No               |
| 选定第一引擎候选              | TBD after Spike        |
| 首个子流程                    | TBD after code audit   |
| Shadow Fixture 数量和范围     | TBD after baseline     |
| 风险/资源预算与失败退出条件   | TBD                    |
| G0 决议                       | Go / Narrow / No-Go    |
| G1 决议（后续）               | Go / Narrow / No-Go    |

> **文档维护建议**：`V1.0 启动提案 → G0 ADR Accepted → Implementation Specification → v0.1.0 RC → G2 Release`。任何对已经运行的 DevClaw 生产流程、角色治理或证据权威的变更，都应独立审议和回归验证。
