# claw-flow 新架构设计与版本路线图（v0.1.0 → v0.3.0）

> **定位：Agentic Workflow Composition & Control for the Claw Family**  
> **中文：面向 DevClaw 家族的通用 Agentic Workflow 组合与执行控制组件**  
> **版本：** 2026-10-26 / Architecture & Roadmap Proposal v1  
> **状态：** **架构提案，待 ADR 审议；不是已实现规格，也不代表原有立项记录已被自动撤销。**  
> **首个验证宿主：** DevClaw（9 stages / 27 substages 参考基线）；**规划中的第二宿主：** WorkClaw / SciClaw / OrgClaw（不预设启动日期）  
> **涵盖版本：** v0.1.0（组合与兼容性）→ v0.2.0（有界自适应与可靠性）→ v0.3.0（评估、优化与跨宿主复用）

---

## 0. 执行决议摘要

### 0.1 一句话定位

**claw-flow 管“一个任务由哪些活动组成、活动怎样依赖和流转、运行时如何选择/恢复路径”；不自己决定“某一动作是否符合治理政策”，不重新实现 Agent Runtime、持久执行引擎、账本、评估器和图数据库。**

与 2026-09-24《claw-flow v0.1 计划》的核心差别：从“可信过程/审计原语抽取库”调整为**以 Agentic Workflow 定义、组合与流程控制为中心、集成既有可信能力的组件**。原有 Ledger、SoleWriter、Gate、Receipt、Bundle 是 DevClaw 的已验证资产，迁移时优先作为既有契约或外部能力复用；不能直接把原 T1–T3 当作新 v0.1.0 的全部功能。

### 0.2 五项架构决策（建议提交 ADR）

1. **回归 Workflow 经典语义。** claw-flow 的核心是一套版本化 `WorkflowSpec`、`Activity`、`Transition`、`SubWorkflow`、`WorkflowRun` 和运行控制契约。
2. **不造第二个通用执行引擎。** 先完成 TypeScript 后端选型验证，原则上优先验证 LangGraph JS/TS；不承诺 v0.1.0 同时实现 Temporal。Temporal 保留为有明确可靠性需求后评估的备选底座。
3. **不复制 claw-gov 的治理权威。** claw-gov 提供政策判断；宿主 OpenClaw/DevClaw 的受保护 Hook/Tool Boundary 强制执行；claw-flow 只能请求授权并控制自身流程流转，不能代替宿主的不可绕过拦截。
4. **不复制 claw-graph / claw-obs / claw-eva / 原 Run Ledger。** 通过明确定义的事件与能力接口进行关联，保留事实源的唯一归属。
5. **先证实 DevClaw 改造价值，再证明跨域复用价值。** v0.1.0 允许以 DevClaw 的影子验证和受控试点启动；只有第二个**实际接入运行闭环**的宿主出现后，才能宣称“跨宿主共享内核已被验证”。

### 0.3 版本一览

| 版本         | 主题                                   | 新增核心能力                                      | 主要验证场景                                 | 发布判据                       |
| ---------- | ------------------------------------ | ------------------------------------------- | -------------------------------------- | -------------------------- |
| **v0.1.0** | **Workflow Composition**             | 定义/校验、活动注册、依赖与条件分支、子流程、运行生命周期、单执行后端、治理/证据接入 | DevClaw 9-stage 建模 + 选定子流程 Shadow/受控执行 | 与既有业务行为和治理约束等价，证明组合可行      |
| **v0.2.0** | **Adaptive & Reliable Workflow**     | 有界动态路由/重规划、暂停/恢复契约、重试/补偿约束、变更审计、失败分类和可观测性   | DevClaw 复杂失败/审批/恢复路径                   | 可控制、可回滚，失败与恢复不破坏政策和证据一致性   |
| **v0.3.0** | **Evaluated & Optimizable Workflow** | 工作流版本评估、过程+结果双轨度量、候选工作流试验与晋升流程、跨宿主模板复用      | DevClaw 基准 + 第二宿主（条件满足时）               | 优化收益有对照证据；跨域复用若未验证则不得标注 GA |

---

## 1. 原始依据、事实基线与调整理由

### 1.1 项目事实（资料所述，不等于仓库实时核验）

- `2026-10-25-ai4swe-compound-agent-architecture-v10.6.2.html` 给出 DevClaw **9 stages / 27 substages** 的历史架构基线，包含 PLAN、CODE、BUILD、TEST、RELEASE、DEPLOY、OPERATE、OBSERVE、GOVERN；这是**流程建模基准**，不是最新代码静态审计结论。
- `2026-10-26-claw-family-overview-for-chatgpt.md` 记载 DevClaw **v10.8.2 GA**，具有三权分立、role gate、Run Ledger / AuditBundle、L2.5 受限自治与 T1–T4 风险定级；这构成**迁移期间必须保护的约束**。
- 同一组件族说明记载 `claw-gov` 为 L1–L6 治理管线，`claw-graph` 为三视图系统图底座，`claw-eva` / `claw-obs` / `claw-rsi` / `claw-rl` 等各司其职。claw-flow 不能重新实现它们。
- 2026-09-24 原计划聚焦 ledger / sole-writer / gate / receipt / bundle；2026-10-25 可行性分析记载 `src/` 当时为空且尚未启动工程，2026-10-26 家族说明记载 **T0 血缘抽取/漂移锁已完成、真实消费方为 0**。两者口径/时间不同，**立项前必须核查仓库实际状态**，不要将 T0 设计资产推断为可发布产品。
- `agentic-workflow-摘要与趋势-2026-10-26.md` 的 196 篇样本扫描显示自动生成/搜索、可靠性、路由成本、过程性评估、Workflow×RL 与拓扑研究值得跟踪；这是**样本范围内的研究信号**，不能直接作为市场份额或性能收益的证明。

### 1.2 为什么原定位需要改变

原方案的 Gate / SoleWriter 与 `claw-gov` 及宿主 role gate 出现权限职责重叠；Receipt 与 `claw-eva`、Ledger 与 DevClaw 证据数据面、Bundle 与 `claw-graph` 出现边界交叉。更重要的是，它没有提供行业通常理解的 Workflow 编排和控制能力。

新方案不否定原有可信过程资产，而是将其归位为**流程活动与状态迁移的外部约束、证据和反馈输入**，让 claw-flow 真正承担可复用的流程组织职责。

### 1.3 战略假设与否证条件

**假设 H1：** DevClaw 九阶段可以用通用 Workflow 定义表达，而无须将 9-stage 的业务职责硬编码到 claw-flow。  
**假设 H2：** 对选定子流程实施工作流化后，流程调整、测试和恢复的工程成本可降低，且治理安全不退化。  
**假设 H3：** 第二宿主只需更换领域活动与策略绑定，便可复用 Workflow 组合与生命周期契约。  

**否证条件：** 若 v0.1.0 仅包装了底层框架现有 API，或迁移收益无法被观察，或通用契约必须不断引入 DevClaw 专用角色/阶段语义，则停止独立能力膨胀：回退为宿主内的 Workflow Adapter/模板，不为“独立仓库”而继续抽象。

---

## 2. 架构目标与明确非目标

### 2.1 目标

- 统一定义与组合：`WorkflowSpec`、`Activity`、`Transition`、`SubWorkflow`；静态校验，版本固定，支持流程可视化投影。
- 统一执行控制：按状态与依赖触发活动、条件路由、暂停/恢复请求、取消与有界重试；实际调度和持久恢复委托给选定引擎。
- 器官组合：以明确 Adapter 连接 `claw-gov`、`claw-decision`、`claw-graph`、`claw-obs`、`claw-eva`、`claw-rsi`、`claw-rl`，不改变它们的核心责任。
- 领域无关：DevClaw SDLC、WorkClaw 任务和 SciClaw 实验只能通过 WorkflowSpec 与 Activity 注册接入，不在核心注入业务名词。
- 渐进迁移：以生产行为的等价性、无权限绕过、证据兼容和可回滚为先决条件。

### 2.2 非目标（v0.1.0–v0.3.0 均适用）

- 不自研通用 Scheduler、Task Queue、Checkpoint 数据库、分布式锁与持久执行 Server。
- 不实现第二套 Policy Engine、role gate、SoleWriter 授权策略或独立安全扫描器。
- 不自建事件账本权威源、AuditBundle 导出器、图数据库、Trace 平台或评估模型。
- 不将 `claw-decision` 的概率决策与 `claw-flow` 的规则路由混为一谈；决策模型结果必须作为显式、可审计的路由输入。
- 不在 v0.1.0 自动生成/搜索生产 Workflow；v0.2.0 的动态修改必须有界；v0.3.0 的自动优化先以离线候选与受控晋升为主。
- 不一次性替换 DevClaw 全部九阶段；不为了框架迁移修改其 T1–T4 风险规则、三权分立和独立验收。
- 不承诺 WorkflowSpec 可以无损运行在任意引擎上；只定义已验证的最小可移植子集，非共同能力采用显式 Capability Flag。

---

## 3. 新的整体架构设计

### 3.1 逻辑分层（治理/证据作为横切能力）

```text
┌───────────────────────────────────────────────────────────────────────┐
│ 宿主 / 领域场景：DevClaw · WorkClaw · SciClaw · OrgClaw                 │
│ 领域 Workflow Template；9-stage / 27-substage；领域 Activity 实现      │
└────────────────────────────┬──────────────────────────────────────────┘
                             │ WorkflowSpec + Activity Registry
┌────────────────────────────▼──────────────────────────────────────────┐
│ claw-flow：Agentic Workflow Composition & Control                    │
│                                                                        │
│ Definition Plane            Control Plane            Integration Plane  │
│ • Spec / schema / version    • run lifecycle         • gov policy port  │
│ • activity / subworkflow     • dependencies/route    • decision port    │
│ • static validator           • bounded transitions  • event/eva/obs    │
│ • compatibility compiler     • interrupt/cancel      • graph projection │
│                                                                        │
│                    Engine Adapter (capability-scoped)                  │
└────────────────────────────┬──────────────────────────────────────────┘
                             │ compiled workflow + activity dispatch
┌────────────────────────────▼──────────────────────────────────────────┐
│ 执行底座：v0.1 先选一个（候选 LangGraph JS/TS）                      │
│ 未来按真实需要评估 Temporal / 其他 durable backend                    │
└────────────────────────────┬──────────────────────────────────────────┘
                             │ Tool / Agent Activity
┌────────────────────────────▼──────────────────────────────────────────┐
│ OpenClaw Runtime / DevClaw Harness：工具注册、Hooks、受保护调用面       │
└───────────────────────────────────────────────────────────────────────┘

横切决策与证据：
claw-gov → 政策判定；宿主 Hook/PEP → 不可绕过的拦截；claw-sec → 安全检查
DevClaw Ledger/Receipt → 权威过程证据；claw-obs → 遥测；claw-eva → 评估
claw-graph → 系统图/谱系；claw-rsi + claw-rl → 后续候选流程改进
```

> 这是**目标逻辑架构**，不等于已经实现的依赖图。`OBSERVE`/`GOVERN` 既是现有 DevClaw 的**领域阶段名称**，也是 `claw-obs`/`claw-gov` 横切能力的近似概念：两者不得混淆；映射时保留原 9-stage 的业务定义。

### 3.2 唯一职责与所有权矩阵

| 关注点              | 唯一主责任/事实权威                                      | claw-flow 的职责                          | 禁止重复的部分                |
| ---------------- | ----------------------------------------------- | -------------------------------------- | ---------------------- |
| Workflow 模板与运行控制 | **claw-flow**（仅其管理的 Workflow）                   | 定义、校验、组合、路由与生命周期                       | 不得替代宿主所有业务逻辑           |
| 领域步骤与交付规则        | **DevClaw / 各宿主**                               | 绑定为 Activity / SubWorkflow             | 不硬编码 9-stage 业务判断      |
| 政策决定、风险分级        | **claw-gov + 宿主既有治理规则**（规则归属在 ADR 中清点）          | 查询 `PolicyPort`，接收 ALLOW/DENY/HOLD 等结果 | 不另建策略权威                |
| 不可绕过的工具强制执行      | **OpenClaw/DevClaw 受保护 Hook/Tool Boundary**     | 调用前建立授权上下文；拒绝即不调度                      | 不能把流程内检查当作安全边界         |
| 认知与候选动作判断        | claw-cog / claw-decision / claw-ctx             | 接入其结果决定下一条受允许边                         | 不重造 LLM 决策服务           |
| 系统图与谱系           | **claw-graph**                                  | 发布图投影/Run 关联引用                         | 不实现第二个图数据库             |
| 原始过程审计与回执        | **DevClaw Ledger / Acceptance 既有机制**（后续按宿主扩展契约） | 只发标准生命周期通知与证据引用                        | 不默认创建第二套权威 Ledger      |
| 观测与运行指标          | claw-obs                                        | 发送生命周期与 Trace 关联 ID                    | 不另建 Metrics/Tracing 后端 |
| 结果质量评价           | claw-eva + 宿主独立验收                               | 等待/消费评估和回执结果                           | 不以流程成功代替质量通过           |
| 流程候选优化           | claw-rsi / claw-rl                              | 校验、试运行、执行批准的版本                         | 不自行训练模型或越权发布           |
| 执行恢复与队列          | 选定 Workflow Engine                              | Adapter 与映射契约                          | 不造专属 durable server    |

### 3.3 四种数据对象及权威归属

| 数据对象                 | 含义                                          | 建议主所有者                           | 基本约束                                    |
| -------------------- | ------------------------------------------- | -------------------------------- | --------------------------------------- |
| **WorkflowSpec**     | 声明性流程、活动绑定、依赖、路由规则                          | claw-flow / 宿主发布仓；不可变版本存档        | `id + version + specHash` 固定某次运行        |
| **WorkflowRun**      | 一次运行的流程状态、引擎执行关联                            | 引擎为运行时状态权威；claw-flow 提供规范化只读视图   | `runId`/`engineRunId` 映射明确，不双写状态        |
| **WorkflowEvent**    | 生命周期通知，如 STARTED/STEP_COMPLETED/INTERRUPTED | claw-flow 定义通知契约，宿主/obs 决定落地方式   | eventId 幂等；不是自动成为审计证据                   |
| **Evidence/Receipt** | 权威执行证据与独立验收回执                               | 宿主已有 Ledger/Receipt；未来公共契约另行 ADR | 用 `evidenceRef`/`receiptRef` 关联，不复制原始事实 |

**`claw-graph` 保存或投影哪些 Workflow Graph 对象须在集成时检查其 v0.15.0 Schema；未经核验，不假定它已有原生 `WorkflowSpec` 实体。**

### 3.4 决策点：流程条件与治理策略分开

- **流程前置条件**：依赖的步骤是否结束、输入是否存在、是否到达允许的分支；由 claw-flow 负责。
- **政策准入条件**：当前主体能否执行该受保护动作、风险等级是否允许、需要哪些授权/验收证据；由 claw-gov / 宿主原政策负责。
- **执行强制边界**：无论是否由 claw-flow 发起调用，受保护工具都必须再次受宿主 Hook/PEP 约束；否则流程中的治理检查不能形成安全保证。
- **验收条件**：执行成功不等于独立验收成功；回执状态由现有验收/评估体系提供，claw-flow 仅把它用于后续流程转移。

```text
Activity READY
  → flow 检查依赖/流程条件
  → gov 判定 + 必要证据引用（DENY / HOLD / ALLOW）
      ├─ DENY → BLOCKED / 记录拒绝原因引用，不执行
      ├─ HOLD → WAITING_APPROVAL / 等待外部信号，不执行
      └─ ALLOW → Runtime 工具执行点再次强制检查
                  → 执行 Activity → 既有 Ledger / obs / eva 记录与评价
                  → flow 消费结果/回执引用 → 下一 Transition
```

**拒绝/暂停时的 fail-closed 不应仅由流程状态保证；底层执行点才是最终约束。** 对敏感动作，授权引用应绑定受保护操作参数摘要、主体、任务/Run、政策版本和有效期，防止检查与执行之间的条件变化（TOCTOU）。这属于建议的设计要求，非现有组件已实现事实。

---

## 4. 核心契约与 API 草案（提案，非现有源码）

### 4.1 WorkflowSpec：领域无关、版本固定

```ts
// 伪 TypeScript：表示语义边界，具体字段待 v0.1.0 ADR 确认
export type ActivityKind = 'agent' | 'tool' | 'function' | 'subworkflow';
export type RouteKind = 'always' | 'condition';

export interface ActivitySpec {
  id: string;
  kind: ActivityKind;
  uses: string;                     // 注册标识；不嵌入可执行代码
  inputSchemaRef?: string;
  outputSchemaRef?: string;
  timeout?: string;                 // 规范化时长值；由后端验证可用性
  retryPolicyRef?: string;          // 指向获准策略，不内联危险默认重试
  governanceRef?: string;           // 外部政策名/引用，不复制规则
  acceptanceRef?: string;           // 外部验收契约引用
}

export interface TransitionSpec {
  from: string;
  to: string;
  route: RouteKind;
  conditionRef?: string;            // 注册谓词，不允许 YAML 中执行任意 JS
}

export interface WorkflowSpec {
  schemaVersion: '0.1';
  id: string;
  version: string;
  activities: ActivitySpec[];
  transitions: TransitionSpec[];
  entry: string;
  exit: string[];
  limits?: { maxTransitions?: number; maxRunDuration?: string };
}
```

**编译期校验**：唯一 ID、所有引用存在、入口可达、终点可达、分支覆盖、不可达节点检查；对循环必须显式上界或终止保护；`uses` 必须解析到注册 Activity；Policy/Acceptance 引用必须可解析；拒绝任意代码反序列化与未经允许的外部活动。

**规格冻结**：发布 Spec 后产生 `specHash`；单次运行钉住 `specHash` 与依赖版本。v0.2.0 动态改写采用**生成新候选版本或有记录的受限 Runtime Patch**，不得原地无痕覆盖已启动 Run 的策略/拓扑。

### 4.2 Workflow Run 状态机

```text
CREATED → VALIDATED → READY → RUNNING ───────────────→ SUCCEEDED
                              │  │                      ↗
                              │  ├→ WAITING_INPUT ──resume
                              │  ├→ WAITING_APPROVAL ─resume
                              │  ├→ RETRY_PENDING ───retry
                              │  ├→ FAILED
                              │  └→ CANCELLED
                              └→ REJECTED (校验/准入失败)
```

- 状态是**规范化业务视图**，不直接替代执行引擎自己的内部 State；转换映射表需要契约测试。
- `SUCCEEDED` 只表明定义范围内流程执行已满足完成条件；**不能直接等同 DevClaw 独立验收成功或生产发布授权**。
- 每个敏感步骤的 `ActivityAttempt` 至少具备 `attemptId`、`idempotencyKey`、`actorRef`、`policyDecisionRef`、`inputDigest`、`outputRef`、`traceRef`、`evidenceRefs[]`。
- 不可恢复的第三方副作用必须明确声明幂等/补偿策略；绝不默认为“重新执行即安全”。

### 4.3 集成端口（dependency inversion）

```ts
// 伪接口：清晰定义数据与权力边界
interface ActivityRegistry {
  resolve(activityKey: string): ActivityHandler | undefined;
}
interface PolicyPort {
  evaluate(request: PolicyRequest): Promise<PolicyDecision>;
}
interface EvidencePort {
  publishReference(event: WorkflowLifecycleEvent): Promise<void>;
}
interface TelemetryPort {
  onLifecycle(event: WorkflowLifecycleEvent): void | Promise<void>;
}
interface WorkflowEngineAdapter {
  readonly capabilities: ReadonlySet<string>;
  validate(spec: WorkflowSpec): Promise<ValidationReport>;
  start(spec: WorkflowSpec, input: unknown, opts: RunOptions): Promise<RunHandle>;
  get(runId: string): Promise<WorkflowRunView>;
  signal(runId: string, signal: WorkflowSignal): Promise<void>;
  cancel(runId: string, reason: string): Promise<void>;
}
```

**Adapter 不是无边界通用抽象**：只对 v0.1.0 已验证的功能承诺等价；未提供的 `signal`、长期等待或持久恢复能力应通过 capability 显式拒绝，不得悄悄降级为不安全行为。

### 4.4 事件与证据的最小关联契约

```json
{
  "eventId": "evt-...",
  "schemaVersion": "0.1",
  "workflowId": "devclaw.sdlc",
  "workflowVersion": "1",
  "specHash": "sha256:...",
  "runId": "run-...",
  "activityId": "TEST",
  "attemptId": "attempt-...",
  "kind": "ACTIVITY_COMPLETED",
  "status": "SUCCEEDED",
  "traceRef": "trace-...",
  "evidenceRefs": ["ledger:..."],
  "receiptRefs": []
}
```

此 JSON 只是**示意结构**。事件发出属于通知，权威 Ledger 是否接受该事件、如何校验证据、是否打包进入 AuditBundle，继续由既有可信过程机制决定。状态通知的成功不得伪装为独立验收结果。

---

## 5. 执行引擎选择：Build vs. Buy

### 5.1 技术原则

- claw-flow **拥有 Workflow 语义和家族集成契约，不拥有通用引擎实现**。
- v0.1.0 **最多选择一个**执行后端做完整集成；Mock/Fixture Runtime 仅供规范测试，不作为生产引擎。
- 优先 TypeScript 生态，与 DevClaw 的工具/插件实现及 OpenClaw 运行时做最小摩擦集成。此为技术适配推断，具体依赖仍需仓库实测。
- 选择引擎之前必须跑 PoC：条件分支、循环、子流程、暂停/恢复、状态恢复、Hook/工具调用阻断、OTel 关联与 side-effect 幂等测试。

### 5.2 候选和取舍

| 后端                        | 适合什么                                                     | 风险/限制                                            | 规划位置                              |
| ------------------------- | -------------------------------------------------------- | ------------------------------------------------ | --------------------------------- |
| **LangGraph JS/TS**       | 以状态图定义 Agentic Workflow；条件分支、interrupt、checkpointer 等    | 现有 API 已含大量流程抽象，claw-flow 必须证明家族契约层不是简单转发        | **v0.1.0 首选评估对象，不先验拍板**           |
| **Temporal TypeScript**   | 长时任务、durable workflow、signals、retry、workflow/activity 分离 | 引入服务端/Worker/部署及确定性重放约束；LLM/外部 I/O 必须放在 Activity | **v0.2.0 后按真实运行需求评估**             |
| **沿用 DevClaw 当前 Harness** | 最低迁移风险，适用于对照和 Shadow Mode                                | 难直接证明新抽象的跨宿主收益                                   | **Baseline / fallback，不作为第二个新引擎** |

**防止双层状态权威**：如果使用 LangGraph 的 Checkpoint，就不再独立维护一套互相竞争的 Run State；若将来切换到 Temporal，先做事件与状态契约迁移设计，不默认把两个引擎叠成双重执行者。

官方技术参考：

- LangGraph TS workflow/state/interrupt：<https://docs.langchain.com/oss/javascript/langgraph/thinking-in-langgraph>
- Temporal TS SDK：<https://docs.temporal.io/develop/typescript>
- Temporal determinism 与 Activities：<https://docs.temporal.io/workflow-definition>
- Temporal Event History/replay：<https://docs.temporal.io/tasks>
- OpenTelemetry GenAI 语义：<https://opentelemetry.io/docs/specs/semconv/registry/attributes/gen-ai/>（相关约定仍可能处于 Development，采用版本锁定）

### 5.3 引擎选型的出门标准

1. 在**不修改生产角色权限和验收条件**的前提下，能驱动一个真实 Subworkflow 的受控测试执行。
2. 可将每次节点/活动运行映射为稳定的 `runId + activityId + attemptId`；恢复和重试后的事件可去重。
3. 不需要生产环境新增服务端即可完成首期 PoC（若做不到，列明部署成本和替代方案）。
4. 对暂停、恢复、取消、失败和工具副作用的语义有端到端可重复测试。
5. 不可满足时，允许结论为“暂不引入独立 claw-flow”；保留 DevClaw 专用集成并继续评估。

---

## 6. DevClaw 九阶段重构：第一个 Reference Workflow

### 6.1 基本原则

**把 DevClaw 9 stages 当作首个 Reference Workflow，而不是为了适配引擎而改写软件工程制度。**

参考基线（来自 v10.6.2 架构图）：

| Stage   | Substage 数量（历史基线） | v0.1.0 抽象方式                   |
| ------- | -----------------:| ----------------------------- |
| PLAN    | 3                 | 外层 Activity / 可细分 SubWorkflow |
| CODE    | 5                 | Activity + 可组合实现/评审循环         |
| BUILD   | 3                 | Activity + 结果条件               |
| TEST    | 4                 | Activity + 失败路由（仅按原有规则）       |
| RELEASE | 4                 | Activity + 必须保留治理准入           |
| DEPLOY  | 2                 | Activity + 发布/部署副作用幂等契约       |
| OPERATE | 2                 | Activity + 运行信号               |
| OBSERVE | 2                 | 领域 Stage；不等同 claw-obs 库调用     |
| GOVERN  | 2                 | 领域 Stage；不等同 claw-gov 的全部政策判定 |
| **合计**  | **27**            | **迁移时以实际 v10.8.x 代码重新清点**     |

**首个原则性试点**：优先选一个具有**真实条件分支或恢复路径**、且副作用风险可控的 Subworkflow；候选为 CODE ↔ TEST 回路，但具体是否存在及允许路径必须由当前代码/测试事实确认，不能把示例循环强加给 DevClaw。

### 6.2 分阶段迁移路径（不直接重写生产 Harness）

1. **基线清点 / 行为捕获（P0）**：从现行代码和测试中得到 Stage/Substage 清单、状态边、入口出口、角色、T1–T4 风险门、L2.5 白名单、回执字段、错误路径和 golden traces。
2. **WorkflowSpec 映射（P0）**：建立**只读** Reference Spec 与校验器；对照历史 Run/trace，确认表达能力。不要改变生产执行顺序。
3. **Shadow Mode（P1）**：旧 Harness 保持唯一执行者；新 claw-flow 用相同输入/运行事件计算预期下一步与状态，比较差异并分类。**不得由 Shadow Mode 触发工具副作用。**
4. **受控子流程 Canary（P1）**：选取低风险路径，在测试环境或允许的白名单内启用新后端；旧路径支持立即回退；受保护工具仍由原 role gate 强制。
5. **扩展覆盖（P2）**：仅当每个子流程通过行为等价、治理负向测试、验收与证据回归之后，才可进一步迁移九阶段的执行控制。

### 6.3 关键保证

- `Friday / Jarvis / Edith / Karen / Peter` 在现有 DevClaw 中的职责划分不能由通用流程调度任意替代；身份/角色解析由宿主授权系统提供。
- 原有 `ledger_events.ts`、Acceptance Receipt 与 AuditBundle 不因为 flow 迁移而改变权威归属或文件语义；旧 T0 漂移锁照常工作，直至另行批准新共享契约迁移 ADR。
- L2.5 guarded auto-PR、风险 T1–T4、严格验收、拒绝/人工介入的策略**以当前生产基线为准**；迁移若改变其含义，直接判定为不兼容。
- 所有非幂等动作须有明确重试授权和去重策略；未知时中止自动重试并 HOLD，而不是默认重放。
- 影子执行与真正执行采用不同 trace 命名空间，杜绝重复计入正式业务指标。

---

## 7. v0.1.0 Roadmap — Workflow Composition（最小可用流程层）

### 7.1 版本目标

用**一个成熟引擎 + 最小家族契约**表达 DevClaw 九阶段参考流程，并在不触发生产副作用的条件下证明与原 Harness 的流程等价性；选取一个低风险子流程进行受控执行验证。

### 7.2 工作包

| 编号     | 优先级 | 工作包                                                | 输出物                                                         |
| ------ | --- | -------------------------------------------------- | ----------------------------------------------------------- |
| **F0** | P0  | 现状核验 + ADR                                         | 核验 T0、九阶段代码、claw-gov/graph 接口；批准新定位与职责矩阵                    |
| **F1** | P0  | WorkflowSpec / Activity / Transition / SubWorkflow | `schema`、TS 类型、静态 Validator、示例 Spec                         |
| **F2** | P0  | 单引擎 Spike + 选型                                     | PoC、决策记录、Capability Matrix                                  |
| **F3** | P0  | Engine Adapter + 规范化 Run View                      | 单后端编译/运行、State Mapping、契约测试                                 |
| **F4** | P0  | 宿主工具/治理/证据/观测端口                                    | ActivityRegistry、PolicyPort、Lifecycle/Event Hooks；不复制策略与数据面 |
| **F5** | P0  | DevClaw 9-stage Reference Workflow                 | 9-stage + 当前有效 Substage 映射、Golden Trace Fixtures            |
| **F6** | P0  | Shadow Mode / 差异报告                                 | 无副作用的对照运行、diff、风险负测                                         |
| **F7** | P1  | 低风险 Canary + 回滚                                    | 可受控执行的子流程、回退开关、回归证据                                         |
| **F8** | P1  | SDK 文档 / 开源示例                                      | README、最小案例、运行/集成说明                                         |

### 7.3 v0.1.0 验收（Release Gate）

**硬门槛：**

- [ ] 经代码核验，9 个 Stage 均有规范定义；现行 27 Substage（如有变更，以实际审计清单为准）逐一映射或明确记录不适用原因。
- [ ] `WorkflowSpec` 及受支持能力集有可运行契约测试；非法依赖、未知活动、无法终止的无界循环、未解析的治理/验收引用均拒绝编译或启动。
- [ ] 同一 Golden Fixture 的流程控制结果与现行 DevClaw 预期一致；**受保护步骤越权放行数为 0**，出现差异必须经审查批准，不得以降级测试掩盖。
- [ ] Shadow Mode 不触发真实工具副作用，不向正式 Ledger 写入伪执行事实。
- [ ] 至少一条含分支/失败路径的子流程完成受控执行验证；失败后能够切回原 Harness。
- [ ] 既有 Role Gate、T1–T4、L2.5 白名单、独立验收和 AuditBundle 回归用例全部通过。
- [ ] 同步记录 `runId`、`specHash`、`traceRef`、`evidenceRef` 的关联关系，没有双重权威状态写入。
- [ ] 发布引擎能力矩阵与性能基线；若未验证 durable semantics，就明确标注“非生产级持久执行保证”。

**测量指标（先测基线，随后批准阈值，避免编造提升倍数）：** 单次迁移的变更文件/代码量、增加一个分支所需工程时间、路径覆盖、差异率、额外 p50/p95 路由开销、Run 成本、恢复次数/重复副作用。

### 7.4 v0.1.0 不纳入

- 全部九阶段执行权迁移到新引擎；自动 Workflow 生成；多引擎可替换承诺；独立 Policy Engine；Graph Storage；全新 Ledger 实现；生产环境无条件长时持久运行。

---

## 8. v0.2.0 Roadmap — Adaptive & Reliable Workflow

### 8.1 版本目标

从“可组合的固定工作流”前进到“在制度约束内可调整、可恢复的工作流”，而非无条件开放 Agent 任意修改拓扑。

### 8.2 新增能力

| 编号     | 工作包                     | 具体内容                                                                     |
| ------ | ----------------------- | ------------------------------------------------------------------------ |
| **A1** | 有界路由与重规划                | 候选分支/子流程白名单、最大迭代次数、运行预算、风险等级约束；支持条件变化后的受限重新路由                            |
| **A2** | Workflow Patch Protocol | Proposal → Validate → Policy Check → Activate/Reject；每次改动绑定 Spec 版本与审计引用 |
| **A3** | Human-in-the-loop       | 外部审批信号、等待期限、恢复后重新核验授权；不能把旧授权无限期复用                                        |
| **A4** | Reliability Contract    | 重试/恢复/超时/取消/补偿/幂等要求与 Failure Taxonomy；长时任务验证引擎能力是否足够                     |
| **A5** | Process Telemetry       | 路径转移、异常、成本、等待、重试与证据链接；对接 claw-obs，不造第二观测端                                |
| **A6** | Decision Integration    | claw-decision 提供路由建议/置信信号；claw-flow 校验候选是否处于受允许拓扑中                       |
| **A7** | Graph Projection        | 输出定义图与 Run Graph 的只读关联视图，对接 claw-graph 的已验证 Schema                       |

### 8.3 运行时修改政策

```text
LLM / decision / rsi 提出候选路径
  → 静态验证（节点、拓扑上界、资源预算、版本）
  → 风险分级与 gov/宿主策略审批
  → 可执行性验证（Engine Capabilities）
  → 形成记录在案的激活版本 / 受限补丁
  → 从安全边界继续执行；受保护工具仍经过原 PEP
```

不允许任意删除必须的验收步骤、跨越风险门或在已完成敏感步骤后“回改”其授权条件；运行中的规范变更和实际 Run Snapshot 必须分别留版本关联。

### 8.4 v0.2.0 验收

- [ ] 条件路由、有限循环、暂停/恢复、取消、超时、重试等行为均有正向与反向契约测试。
- [ ] 按故障注入覆盖崩溃、网络超时、重复回调、审批延迟、重复投递和非幂等副作用；异常分支不能绕过治理门。
- [ ] 不支持某能力的后端会显式拒绝，不能静默忽略安全约束。
- [ ] 每一次 Runtime Patch 可关联提出者、旧/新 Spec、校验结果、治理裁决与运行实例。
- [ ] DevClaw 选定动态子流程能与基线行为对照，发生不兼容时可关闭新路径并恢复旧方案。
- [ ] 关键可靠性与成本指标在真实/受控样本中有基线与新版本双列报告。

**Temporal 相关约束**：仅在已有长时等待、跨进程恢复或可靠性目标无法由选定后端满足时启动 Temporal Spike；如果选择迁移，LLM/工具 I/O 放在 Activities，Workflow Code 遵循确定性 Replay 约束，并单独发布兼容性记录。不承诺 v0.2.0 必然支持双引擎。

---

## 9. v0.3.0 Roadmap — Evaluated & Optimizable Workflow

### 9.1 版本目标

让 Workflow 不仅能运行，还能利用真实反馈**比较、改进并受控晋升**；开始验证同一套流程核心在第二领域宿主中的复用性。

### 9.2 新增能力

| 编号     | 工作包                          | 核心产出                                                                    |
| ------ | ---------------------------- | ----------------------------------------------------------------------- |
| **O1** | Workflow Benchmark Harness   | 固定任务集、工作流版本、环境条件、噪声/基线、结果与过程双轨数据                                        |
| **O2** | Dual-Track Evaluation        | 最终任务结果 + 路径可靠性/治理违规/重试/成本/验收完整性，接入 claw-eva / claw-obs                  |
| **O3** | Candidate Workflow Registry  | `specHash`、提案来源、支持证据、校验结果、不可变版本、回滚指针                                    |
| **O4** | RSI / RL Optimization Bridge | claw-rsi 提议流程候选，claw-rl 提供训练/反馈信号；claw-flow 负责验证和执行批准版本                 |
| **O5** | Controlled Promotion         | Offline Eval → Shadow Replay → Canary → Approval → Promotion / Rollback |
| **O6** | Cross-host Template Pilot    | WorkClaw 或 SciClaw 的真实业务闭环，复用公共契约与引擎集成面                                 |
| **O7** | Reuse & Economics Report     | 领域适配工作量、共享核心变更频率、总运行成本与可靠性权衡                                            |

### 9.3 工作流自动生成的授权边界

- 自动生成器只是 **Workflow Proposal Producer**，不拥有生产发布权。
- 提案先经过 Spec Validator、Capability Validator、治理检查、测试样本与噪声隔离的独立评估。
- 生产激活必须具有审批和可回滚引用；同一 Run 不可悄悄切换到另一个未经批准的 Spec。
- 保留“固定 Spec 基线”和“受控优化候选”并行对照，不能只报告成功率，不报告额外 token、时延、人工介入、异常/重复副作用和失败样本。
- 过程追溯使用已存在的 Run Ledger / Acceptance / claw-graph 关联；不得另起未经校验的可信证据定义。

### 9.4 v0.3.0 验收与声明边界

- [ ] 有可复现的 Benchmark：任务清单、固定 Spec 版本、环境与失败情况、基线/候选成本全部可追溯。
- [ ] 改进候选有独立质量评价和过程指标；未优于或未满足安全门槛的候选不得晋升。
- [ ] 发布/回滚演练通过，候选流程的生成、校验、审批、激活和撤销均留关联记录。
- [ ] 若第二宿主启动：至少跑通一条真实“输入 → 多活动执行 → 结果 → 评价/验收”的闭环，且核心不引入新领域专用节点类型。
- [ ] 比较 DevClaw 与第二宿主的核心代码变更量、领域扩展量、适配时间和语义一致性。

**发布措辞规则：** 若第二宿主届时尚未真正动工，v0.3.0 可以以“DevClaw 内经过评估的 Workflow 优化组件”身份发布，但**不得声称已经完成跨宿主复用验证，也不得据此宣称家族共享 GA**。第二宿主作为明确的生态晋级门槛，不能靠 mock demo 充数。

---

## 10. 依赖/迁移关系：原 2026-09-24 T0–T3 如何处置

| 原工作项                                  | 原计划                | 新计划中的归属/处置                                                                  |
| ------------------------------------- | ------------------ | --------------------------------------------------------------------------- |
| **T0 / 字节血缘与漂移锁**                     | 来源于 DevClaw ledger | **保留现有资产与检测，不以工作流重定位为由删除**；先核查实际状态                                          |
| **T1 / Ledger + SoleWriterRegistry**  | 内核移植               | 继续由 DevClaw Ledger / 授权体系作为事实与治理来源；新 claw-flow 只通过 Port 消费和关联，不提前另建权威实现     |
| **T2 / Gate + Receipt**               | 门禁与回执泛化            | Workflow 前置条件归 flow；治理门与权限策略归 gov/宿主 PEP；Receipt 由既有验收机制持有，flow 消费有效结果      |
| **T3 / Bundle Projection**            | 只读证据包              | 保留原 AuditBundle / claw-graph 所在的数据面，flow 输出相关引用，不重复导出器                      |
| **T2a / Embedded Journal → Temporal** | 执行/事件 Adapter      | 转变为 **Workflow Engine Adapter 选型**；持久执行能力由框架提供，不默认将旧 Journal 变成第二 Run Store |
| **原验收 WorkClaw v0.2**                 | 等第二宿主启动            | 新 v0.1 以 DevClaw 影子验证为先；跨宿主真实使用保留为 v0.3 及后续的成熟度门槛                           |

以上属于**拟议的范围变更**。原 2026-09-24 已批准的历史计划必须保留存档；本文件经 ADR 审批后才成为新路线图基线，避免无痕改写既有决策。

---

## 11. 测试、质量与非功能基线

### 11.1 测试分层

1. **Spec 契约测试**：schema、非法边、未知节点、循环界限、版本/hash、条件谓词注册。
2. **Compiler/Engine 对照测试**：规范化状态、分支选择、并行/子流程能力（仅测试已支持特性）、信号/取消/错误传播。
3. **Governance Negative Tests**：绕过 flow 直接访问工具、身份/授权失效、缺证据、过期批准、风险门跳过、审批后参数变更。
4. **Failure Injection**：重启/崩溃、超时、重复投递、网络隔离、半提交、副作用重试、无法补偿动作。
5. **Evidence & Telemetry Contract**：事件重复消费、trace 与 ledger 对齐、回执引用完整性、Shadow 污染隔离。
6. **DevClaw Golden Regression**：现有 9-stage 行为与守卫、T1–T4、L2.5、角色分工、AuditBundle 等全部复测。
7. **Cross-host Contract**：在第二宿主真实出现时测试，无需更改 core 来增加领域角色/阶段和新验收规则。

### 11.2 指标定义与门槛

| 指标              | 定义                      | v0.1.0       | v0.2.0         | v0.3.0    |
| --------------- | ----------------------- | ------------ | -------------- | --------- |
| 治理违规放行          | 被当前宿主规则拒绝但实际执行的受保护动作数   | **必须为 0**    | **必须为 0**      | **必须为 0** |
| Golden Path 等价率 | 预期路线/状态/终止类型一致的样本比例     | 全部已批准固定样例通过  | 对新增路径扩展        | 持续回归      |
| 副作用重复数          | 相同幂等键引发的意外重复外部作用        | 建立基线并阻断危险重试  | 故障注入必须通过       | 持续回归      |
| 规范化活动开销         | 与旧路径对照的路由额外延迟/资源        | **实测，不预设收益** | 形成 p50/p95 SLO | 成本/质量联合优化 |
| 流程变更工作量         | 修改/新增同等逻辑所需代码、文件、审查和测试  | 建立对照         | 路径调整对照         | 跨宿主对照     |
| 过程/结果双轨报告       | 任务成功/验收 + 过程可靠性/成本      | 基线字段齐备       | 具备自动报告         | 具备候选差异分析  |
| 跨宿主核心复用         | 第二宿主真实运行时 core 修改量及扩展方式 | 不声称实现        | 预留接口           | 有证据再宣称成立  |

**原则：** 除安全硬约束与 Golden 固定样例之外，性能阈值必须通过 Baseline Study 在立项审查时批准，不在未测量前编造加速、成本下降或复用倍数。

---

## 12. 项目组织、里程碑与 Go / No-Go

### 12.1 顺序里程碑（不承诺日历排期）

| Gate                        | 触发条件                      | 必须交付的评审证据                            | 决议             |
| --------------------------- | ------------------------- | ------------------------------------ | -------------- |
| **G0 — Architecture ADR**   | 对新定位达成架构共识                | 当前仓库/T0 事实核验、职责边界、技术选型 Spike 计划、风险清单 | 批准或否决改定位       |
| **G1 — Engine Feasibility** | F1/F2 概念验证完成              | 一个真实子流程 PoC、能力与依赖分析、与原 Harness 对照    | 选择引擎/否决独立抽象    |
| **G2 — v0.1.0**             | Shadow + Canary + 回归满足硬门槛 | Golden diff、负向治理测试、回滚演练、基准报告         | 允许受控集成发布       |
| **G3 — v0.2.0**             | 动态控制与故障注入闭环               | Patch 审计、失败分类、恢复一致性与成本比较             | 允许有界动态工作流      |
| **G4 — v0.3.0**             | 评估/优化流程闭环                 | Baseline vs Candidate、受控晋升/回滚、双轨评估   | 发布优化能力         |
| **G5 — Family Validation**  | 第二宿主实际接入                  | 跨域闭环、core 不引入领域耦合、接口与经济性对照           | 才能宣称家族级公共组件已验证 |

**G4 与 G5 不必同一天达成。** 宿主规划未启动时，不为版本号制造“伪第二消费者”。

### 12.2 建议职责分工（需项目方确认）

| 角色                                    | 责任                                           |
| ------------------------------------- | -------------------------------------------- |
| 架构负责人（沿用 Friday ArchitectAgent 的设计职责） | ADR、组件边界、Spec/Port 契约、与 claw-* 维护者评审         |
| 实现负责人（沿用 Jarvis 既有实现职责）               | PoC、Engine Adapter、Golden Test、DevClaw 子流程适配 |
| 独立验收方（沿用 Edith 等现行职责）                 | 治理负测、行为等价、证据与回执完整性、风险判定                      |
| 宿主维护方                                 | 保证 DevClaw 生产基线稳定，审批切流与回滚                    |
| 项目负责人                                 | 决定 Go/No-Go、风险预算、跨宿主优先级                      |

此表仅是**建议的职责承接**；不代表当前团队已接受新排期。

### 12.3 主要风险与对策

| 风险                             | 影响             | 缓解措施                                   |
| ------------------------------ | -------------- | -------------------------------------- |
| 只封装 LangGraph API，没有独立价值       | 组件长期空转         | 以“宿主适配成本/公共契约复用”作为否证指标                 |
| 流程控制与 claw-gov 争夺权限            | 绕过或冲突          | 政策判定权唯一；宿主 PEP 强制；flow 仅调用决策结果         |
| Workflow Graph 与 claw-graph 双写 | 数据冲突与状态分叉      | Spec 与 Run 权威归属清晰；graph 只读投影或按协议写入     |
| 迁移改变九阶段治理语义                    | 生产可信性退化        | Shadow first、Golden/负测、低风险 Canary、一键回退 |
| 动态拓扑失控                         | 无限循环、越权跳步、不可复现 | 编译上界、运行预算、风险白名单、版本化 Patch、强制审批         |
| 持久执行重试触发重复副作用                  | 外部系统不一致        | 幂等键、事务边界/补偿、未知情况 HOLD、故障注入             |
| 运行中切换 Spec 或后端                 | 失去重放一致性        | 运行级版本钉住；显式迁移方案，不跨引擎无缝承诺                |
| 第二宿主迟迟不启动                      | 跨域价值无法验证       | 分离 DevClaw 内价值验证与家族共享成熟度声明             |
| 审计与遥测混淆                        | 误把 Trace 当可信证据 | 生命周期事件仅作引用，沿用既有 Ledger/Receipt 的权威检验   |

---

## 13. 建议代码/文档目录（仓库初始化前的提案）

```text
claw-flow/
├── README.md
├── docs/
│   ├── adr/
│   │   ├── 0001-workflow-repositioning.md
│   │   ├── 0002-engine-selection.md
│   │   └── 0003-component-ownership.md
│   ├── architecture.md
│   ├── workflows/devclaw-sdlc-reference.md
│   └── compatibility.md
├── src/
│   ├── spec/             # WorkflowSpec / Validator / Hash
│   ├── composition/      # Activities / transitions / subworkflow
│   ├── lifecycle/        # normalized run view / events
│   ├── ports/            # policy / registry / telemetry / evidence
│   ├── adapters/
│   │   └── selected/     # 仅一个经评估的引擎后端
│   └── index.ts
├── examples/
│   ├── simple-branch/
│   └── devclaw-shadow/
└── tests/
    ├── contracts/
    ├── golden/
    ├── governance-negative/
    ├── fault-injection/
    └── integration/
```

注意：仓库是否已经存在、`src/` 是否仍为空、T0 内容的真实路径、包管理与许可证，**必须在 G0 实际检查**；以上目录不能当作当前结构。避免强迫 SDK core 承担不必要的服务部署或 UI 负担。

---

## 14. 待决问题清单（进入 v0.1.0 前必须回应）

1. 现行 DevClaw v10.8.x 的 9-stage / 27-substage 与 v10.6.2 参考图相比，究竟发生了哪些流程边和状态语义变化？
2. claw-gov L1–L6 与 DevClaw role gate 谁是最终 Policy Decision Source？哪些规则在宿主，哪些在 gov，如何避免双主？
3. claw-graph v0.15.0 是否已经有可复用的任务/流程定义图 Schema？WorkflowSpec 应在何处持久化与版本化？
4. 当前 DevClaw Run Ledger、subStage Trace 和 AuditBundle 的权威关系是什么？哪些生命周期事件允许外部投影？
5. 现有框架支持哪些 Runtime Capabilities，尤其是 interrupt、resume、durability、bounded loops 与 cancellation？
6. 第一个能证明通用性、又不会碰生产高风险发布路径的子流程是哪一个？
7. 什么具体变化能让新的 workflow 方案在工程成本、测试覆盖或故障恢复上优于既有代码？最低可接受开销是多少？
8. 第二宿主实际立项之前，如何限制 claw-flow 的跨域抽象成本，避免形成第二个无人消费的通用基础库？

---

## 15. 最终项目判定

**建议启动“架构 ADR + 引擎选型 Spike + DevClaw Shadow 验证”的有限范围工作；不直接批准对现有九阶段的生产重写。**

claw-flow 的独立价值不是“又有一个 Workflow Engine”，也不是“把 Ledger、Gate、Receipt 换仓库保存”，而是：

> **把 DevClaw 中已经实证的复杂 Agent 任务流程，转化为一个以通用 Workflow 语义描述、可组合、可控制、可测量，并能够调用既有 claw-* 能力的跨领域流程构建与运行层。**

若 v0.1.0 不能证明比直接使用底层框架更有价值，应主动缩回 DevClaw 专用适配层；若 v0.1.0–v0.3.0 的对照验证以及第二宿主复用成立，才真正有资格把 claw-flow 提升为 DevClaw 家族公共基础组件。

---

## 附录 A：本计划引用的项目材料（事实依据）

1. `2026-09-24-claw-flow-v0.1-plan.md` — 旧 T1–T3 / T2a 设计与原启动/验收纪律。
2. `2026-09-24-claw-flow-theory-lineage-and-arxiv-scan.md` — 原证据治理方向的理论来源。
3. `2026-10-25-claw-flow-feasibility-analysis.md` — 行业三层格局、演化可持续性与旧定位结论。
4. `2026-10-25-ai4swe-compound-agent-architecture-v10.6.2.html` — DevClaw 9-stage / 27-substage 与组件运行视图历史基线。
5. `2026-10-26-claw-family-overview-for-chatgpt.md` — claw-* 组件职责、DevClaw v10.8.2 与 T0/消费方状态。
6. `agentic-workflow-摘要与趋势-2026-10-26.md` — 196 篇研究语料的主题信号与趋势推断。
7. 会话中确认的战略决定 — claw-flow 回归通用 Agentic Workflow 组合与执行控制，治理/证据/学习由既有组件赋能。

## 附录 B：外部技术文档（仅供引擎与互操作决策；不替代项目仓库测试）

- [LangGraph JS/TS — Thinking in LangGraph](https://docs.langchain.com/oss/javascript/langgraph/thinking-in-langgraph)
- [Temporal TypeScript SDK](https://docs.temporal.io/develop/typescript)
- [Temporal Workflow Definition / Determinism](https://docs.temporal.io/workflow-definition)
- [Temporal Workflow Tasks / Event History](https://docs.temporal.io/tasks)
- [Microsoft Agent Framework Workflow Concepts](https://learn.microsoft.com/en-us/agent-framework/concepts/workflows/)
- [OpenTelemetry GenAI Semantic Conventions](https://opentelemetry.io/docs/specs/semconv/registry/attributes/gen-ai/)

**本计划的规范性状态：** 所有新增 API、组件依赖、测试目标、发布门槛及角色分配均为**提案**；项目既有功能、版本和运行数据只按源文件注明的时间与口径引用。最终以 G0 架构 ADR 和实际仓库测试为准。
