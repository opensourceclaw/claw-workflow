# Claw Family Composable Agentic Infrastructure

## 最终独立架构评审反馈与实施建议

> **评审日期**：2026-12-31  
> **评审对象**：Claw Family 整体 Agentic Infrastructure；claw-workflow 的新定位、执行策略、家族协同、claw-graph 持久化复用，以及补齐 claw-obs 后的运行闭环。  
> **性质**：架构评审意见与建议性实施基线；不是现有各仓库的生产安全认证、已批准 ADR 或最终 API 规范。  
> **总决议**：**架构方向 ACCEPT / 项目实施 GO / beta 有条件推进 / 生产迁移与 v1.0.0 稳定发布须经证据门槛验收。**

---

## 0. 执行摘要

经过多轮评审，本次正式改变此前以“独立开源 Workflow 产品如何与 LangGraph/Temporal 竞争”为主的问题框架，回到项目真正的起点：**为了 DevClaw 和未来 NeoClaw、SciAgent、WorkClaw 等应用，补齐 Claw Family 的受治理、可组合、AI 驱动 Workflow 能力，形成可以嵌入不同 Agent Runtime 的完整 Agentic Infrastructure。**

**最终建议采取以下七项架构决策：**

1. **claw-workflow 是家族共享的 Embedded Workflow Kernel**，不是新的通用分布式 Workflow Platform；主要提供 WorkflowSpec/Profile、有效执行计划、过程约束、状态迁移、生命周期事件和家族 Ports。
2. **首发不强制依赖 LangGraph 或 Temporal**。Agent/Tool 的实际执行复用宿主和 OpenClaw、Pi Agent；复杂工作流后端仅按需适配。无强制引擎依赖不等于放弃可靠性要求。
3. **claw-graph 是首选 System Graph 与 Workflow 持久化候选底座**。优先使用可选 SQLite 后端；先将 WorkflowRun 映射为可重建投影，事务、CAS、持久命令、崩溃恢复通过测试后，才讨论权威运行状态迁移。
4. **claw-obs 是必不可少、独立的一等家族组件**。负责 Trace、Metrics、Logs、性能、成本和运行异常；必须有跨 Workflow/Agent/Tool/Governance/Evaluation/Graph 的关联上下文和生命周期遥测契约 **FAM-007**。
5. **家族能力通过契约组合，而不是通过相互直接侵入实现**。claw-decision 建议；claw-gov/宿主 PEP 授权；claw-eva/未来 claw-verify 检查结果；Ledger 记录权威证据；claw-graph 管理系统图与运行谱系；claw-obs 负责遥测；claw-workflow 组织流程。
6. **保留真正动态的 Workflow Profile**。核心不变量保护的是“适用的强制义务及其履行条件”，而不是把所有携带义务的原始 Activity 永久固定。合法的替代履行路径须在编译期证明可覆盖、运行期验证有证据。
7. **以 DevClaw 真实 Shadow 场景、Graph Persistence Spike、Family Contract Tests 和第二领域消费作为阶段验收**。不得把 Stub 测试、文档设计、单仓测试或第二宿主模拟等同于端到端生产集成。

**一句话决议**：**Reuse Before Rebuild. Integrate by Contract. Compose by Design. Govern by Default. Evolve through Evidence.**

---

## 1. 重新确立的项目定位

### 1.1 我们要解决什么

- DevClaw 目前以九阶段／二十七子阶段的工程流程为基础，需要根据任务规模、任务类型和风险，在 Full/Core/Lite 等领域 Profile 之间进行合法选择及升级。
- Claw Family 已经形成多种独立能力：认知、上下文、记忆、评估、治理、图存储、自我改进等；新 Workflow 组件应将它们组织为同一次可追踪、可管控的任务执行闭环。
- 未来 Personal Agent、Work Agent、AI4S Agent 所需的流程形态不相同；应**复用 Workflow 语义与家族接口，保留不同宿主的业务与 Runtime 自由**。

### 1.2 不要解决什么

claw-workflow **不应**重新实现 Agent Runtime、模型路由、权限决策引擎、权威证据 Ledger、完整 Observability Platform、独立结果评估平台、分布式 Worker Scheduler 或通用事务协调平台。它亦不应以相对于 LangGraph/Temporal 的市场竞争优势作为立项必要条件。

### 1.3 建议官方定位

> **claw-workflow — A Lightweight, Governed, Composable Workflow Kernel for the Claw Family.**  
> 基于宿主 Agent Runtime 的轻量工作流语义与控制内核，提供可编译的流程定义、可裁剪的领域剖面、强制义务保持、状态迁移与恢复规则，并通过家族契约完成决策、治理、执行、图谱、观测、评估和持续改进的协同。

**项目价值衡量**应从“与成熟 Workflow 产品竞争”改为：“能否降低家族应用的流程开发及集成复杂度、保留治理一致性、减少能力重复建设、并提高跨应用复用率”。

---

## 2. 家族组件盘点：公开能力、规划能力与成熟度边界

### 2.1 GitHub 公开仓库核查基线

2026-12-31 核查 `https://github.com/opensourceclaw` 的组织概览时，页面**明确列出 8 个公开的 claw-xxx 核心项目**。以下版本为组织展示的版本，并不等于已独立验收其最新源码运行状态：

| 公开组件 | 组织页版本 | 已公开的职责概述 | 在目标架构中的数据／能力归属 |
|---|---|---|---|
| [claw-mem](https://github.com/opensourceclaw/claw-mem) | v8.0.1 | STM/LTM/Archive、记忆与经验、概念关联 | 记忆的权威组件，不与 System Graph 合并数据库 |
| [claw-ctx](https://github.com/opensourceclaw/claw-ctx) | v6.24.1 | 上下文组装、预算、压缩、置信度 | Context Provider，不负责流程状态 |
| [claw-graph](https://github.com/opensourceclaw/claw-graph) | v0.17.0 | 任务组织图、Agent 协同图、状态与谱系、受治理写入 | System Graph / Workflow Persistence 候选 |
| [claw-cog](https://github.com/opensourceclaw/claw-cog) | v7.1.0 | 认知、全局工作空间、元认知能力 | Agent 智能能力，可由活动按需消费 |
| [claw-rl](https://github.com/opensourceclaw/claw-rl) | v6.8.3 | 反馈学习与策略优化 | 候选优化器，不直接修改正在运行的流程 |
| [claw-rsi](https://github.com/opensourceclaw/claw-rsi) | v6.13.2 | 递归自我改进、观察、建议、验证 | 改进建议及候选晋升流程 |
| [claw-eva](https://github.com/opensourceclaw/claw-eva) | v2.10.0 | 评估、验收、轨迹与质量评价 | 评估结果权威，Workflow 只传递 Handoff |
| [claw-gov](https://github.com/opensourceclaw/claw-gov) | v7.9.0 | L1–L6 治理、风险、审批、权限 | 治理决策/政策，不被 Workflow 取代 |

**家族规划资料另列以下组件**，不应因没有出现在公开组织项目列表中而从总体架构遗漏：

| 家族成员 | 本轮可依据的信息 | 目标职责／边界 |
|---|---|---|
| **claw-obs** | 2026-12-31 家族评审材料报告 v2.7.0；此前家族概述记录 v2.5.0。本轮公开仓库地址未成功独立读取。 | **可观测性平台：Trace、Metrics、Logs、异常、成本、性能**；列为一等集成组件，版本/API 待对账 |
| claw-decision | 家族材料报告 v0.1.0，另有 V1.1 项目启动计划与 `DecisionPort` 目标契约 | 概率决策建议，Advisory Only，不授予执行权限 |
| claw-sec | 家族材料报告 v2.6.0 | 安全能力；与宿主 PEP 和 claw-gov 分工待核查 |
| **claw-workflow** | 目标方案报告 0.0.0 占位 | 本报告建议启动的共享 Workflow Kernel |
| **claw-verify**（规划） | 当前未见可独立验收的仓库及稳定接口 | 将来承担更专门的验证工程能力；不将尚未实现的接口列为首发强制依赖 |

> **证据原则**：明确区分“GitHub 公开可见”“规划/材料报告”“实现通过测试”“跨组件真实接通”“生产认证”五个层级。本文不以公开与否推定组件必然不存在，也不凭规划版本推定接口已可调用。

### 2.2 四大基础能力域（建议性分组，不改变组件所有权）

| 领域 | 组件 | 提供给上层 Agentic App 的能力 |
|---|---|---|
| Intelligence & Context | claw-cog、claw-ctx、claw-mem、claw-decision | 推理建议、认知策略、上下文和记忆 |
| Workflow & Coordination | **claw-workflow**、claw-graph | 任务过程语义、动态剖面、执行关系、状态与谱系 |
| Trust & Assurance | claw-gov、claw-sec、claw-eva、未来 claw-verify | 受保护操作授权、质量与结果验证、安全保证 |
| Observability & Improvement | **claw-obs**、claw-rl、claw-rsi | 运行洞察、归因、反馈、策略改进与候选晋升 |

这些能力域通过版本化契约协同；**不要求所有组件在每次 WorkflowRun 中同时启动或被直接调用**。

---

## 3. 最终逻辑架构与非目标

```text
┌─────────────────────────────────────────────────────────────┐
│ Agentic Applications                                        │
│ DevClaw │ NeoClaw │ SciAgent │ WorkClaw │ future domains       │
└──────────────────────────────┬──────────────────────────────┘
                               │ Domain Profiles / Policies
┌──────────────────────────────▼──────────────────────────────┐
│ claw-workflow  — Lightweight Embedded Workflow Kernel       │
│                                                             │
│ WorkflowSpec / Profile  →  EffectiveWorkflowPlan + Hash      │
│ Invariant Checker       →  Transition Controller             │
│ Lifecycle Events        →  Recovery & Command Coordination   │
│                                                             │
│ [DecisionPort] [GovernancePort] [EvaluationPort]             │
│ [EvidencePort] [GraphPersistencePort] [ObservabilityPort]    │
└──────────────┬─────────────────┬─────────────────┬────────────┘
               │                 │                 │
     Claw Family Services     Graph + Ledger    Agent Runtime
       decision, gov, eva     graph: state/     OpenClaw / Pi
       ctx, mem, cog, sec     lineage; Ledger:  host PEP/tools
       obs, rl, rsi           audit authority    (actual effects)
               │
      Evaluation + Telemetry → Controlled improvement proposals

Optional, NOT required in v1.0: external workflow execution backends
(e.g. LangGraph / Temporal) when workload justifies them.
```

### 3.1 必须严格区分的三个主体

1. **Application Host**：DevClaw 等应用，负责业务语义、权限环境、任务定义和用户/租户上下文。
2. **Agent Runtime**：OpenClaw、Pi Agent 等，提供 Agent 与工具调用等运行能力。Kernel 不可假定二者具有完全一致的 Hook、权限或会话接口。
3. **Workflow Execution Backend**：负责特定活动调度、暂停和恢复的执行能力，可直接复用宿主，也可未来扩展为外部引擎；它不是 Kernel 的必然依赖。

### 3.2 不创建“第二套权威”

- **单个 Run 的流程语义**由 WorkflowSpec/EffectivePlan 决定。
- **受保护动作的最终授权**属于宿主 PEP 与 claw-gov 约定的执行边界；Workflow 仅检查请求、状态及回包引用。
- **真实工具副作用**由宿主实际执行并负责核对，Workflow 不伪造结果。
- **权威执行事实及证据本体**继续由现有 Ledger/相应证据系统保有；Graph 是关系与运行状态的候选存储，不自动取代审计 Ledger。
- **评估结论**属于 claw-eva；**遥测洞察**属于 claw-obs。Graph、Obs、Eva 的职责不可混用。
- **Checkpoint/状态权威**需按宿主明确单写者及迁移阶段，不能由旧 Harness、Workflow 和 Graph 同时竞争写入。

---

## 4. claw-workflow 内核：最小可复用范围

### 4.1 需要具备

- 领域无关 `WorkflowSpec`：活动、合法转换、入口/出口、执行上限、版本。
- 领域可配置 `WorkflowProfile`：`namespace + schemaRef + attributes`；DevClaw 的 Full/Core/Lite、风险 T1–T4 属于宿主 Schema，而不是写死在 Core。
- 编译生成不可变的 `EffectiveWorkflowPlan`：编译后的活动/转换、适用义务、裁剪说明、编译器版本、内容 Hash。
- `WorkflowRunBinding`：固定有效计划、活动实现/Predicate/Prompt 版本；**不冻结未来每次受保护操作的授权**。
- 规范化状态机与 Transition Controller：只允许合法迁移；支持等待、风险升级、结果未知的安全处理。
- `WorkflowLifecycleEvent` 和 Family Ports：关联 Run、活动、尝试、授权、评估、证据、观测。
- 恢复语义：幂等、补偿、人工核对及安全切换；首发只实现必要范围，不建设通用 Saga 平台。

### 4.2 强制义务与“动态裁剪”的精确定义

原家族方案 K-3 写作“任何携带强制义务的活动不得裁剪”。该规则简单但过严，可能阻止另一条等价且获准的履行路径。建议修改为以下三条：

- **K-1 / Obligation Preservation**：有效计划保留所有**本次适用**的 Spec、Host、Regulatory 等强制义务；Profile 只能增加，不能静默删除或降低义务。
- **K-2 / Fulfillment Coverage**：所有允许的完成路径必须具备**满足每条适用义务的可验证履行方式**。义务与单个 Activity 不必一一对应，但“替代履行方式”必须明确注册、证明满足前置要求且可以取得验收证据。
- **K-3 / Safe Profile Transformation**：裁剪或改变某个 Activity 只有在不破坏必需授权、验收、独立验证、证据及风险升级规则时才合法。无法证明等价或无法处理例外时 Fail Closed。

**Mandatory Obligations Are Invariant; Fulfillment Paths May Vary Under Approved Rules.**

静态检查只能证明**所建模条件下**的计划路径性质；真实结果是否达到验收、工具是否发生越权、证据是否真实，仍需运行时的宿主 PEP 和评估/验证系统。

### 4.3 DecisionPort 不可自行重定义

与 `claw-decision` V1.1 的目标契约对齐，至少保留 `DECIDED / ABSTAINED / NEEDS_EVIDENCE / UNAVAILABLE`、`candidateSetHash`、`specHash`、过期/候选变化检查，以及 `executionAuthority: NONE`。选择建议必须从本次合法候选集合中产生，回包时再次验证。初次 Profile 选择可能发生在 `runId` 创建前，不应为所有 DecisionRequest 强制要求既有 Run ID。

### 4.4 双轴恢复处理

- `ExternalOperationFact`：确认成功、确认未执行、确认失败或 `UNKNOWN`；**超时不会将 UNKNOWN 变成 FAILED**。
- `InvestigationDisposition`：OPEN、ESCALATED、CLOSED_UNRESOLVED 等处置状态，允许人工升级及行政关闭，但不能改写外部操作事实或静默再次执行。
- `ActivityExecutionStatus`、`ActivityAttemptOutcome`、`WorkflowRunStatus`、`WorkflowViolationEvent` 分开建模，不混为单个枚举。
- 仅在已批准安全点完成 Profile 或执行后端切换；不承诺任意时刻撤销不可逆的外部操作。

---

## 5. claw-graph：共享图与持久化复用方案

### 5.1 已公开的能力与限制

根据 `claw-graph` 公开 README（v0.17.0）：

- 三个图视图（任务组织、Agent 协同、状态与谱系）；节点类型目前为 `task / agent / artifact`，具有严格 Schema。
- `GovernedWriteGate` 提供 schema、permission、invariant、conflict 检查后原子图写入及审计记录。
- 默认 Memory；可选 `better-sqlite3` 的 SQLite；JSON 为小规模快照后端。
- JSON 后端不持久化审计记录，重启后审计历史会丢失；正式可审计运行不宜选择 JSON。
- OpenClaw 与 Pi 插件接口已有公开说明，但真实多租户身份与跨版本打包仍需要联合验证。

参考：<https://github.com/opensourceclaw/claw-graph>。

### 5.2 推荐数据分工

| 数据对象 | 责任建议 |
|---|---|
| WorkflowSpec / Profile 原文 | 版本化 Artifact 或配置源；Graph 存引用/关联关系 |
| EffectiveWorkflowPlan | 内容可复现、可哈希、版本固定；Graph 关联 Plan/Run |
| WorkflowRun / Activity / Attempt | Graph 可承担关系与状态投影；作为权威运行存储必须另行验收 |
| Pending Commands / Checkpoint | 通过专门 WorkflowPersistencePort 原子提交，不视 Graph 现有图写入等于已实现 |
| Governance、Evaluation、Evidence | 保存可靠引用及关联关系；原始权威记录由对应系统拥有 |
| Metrics、Traces、Logs | claw-obs 拥有遥测流水线；Graph 仅按需保存关联索引，不复制遥测主存储 |

### 5.3 建议最小端口

```ts
interface WorkflowPersistencePort {
  loadRun(runId: string): Promise<WorkflowRunSnapshot>;
  commitTransition(input: {
    runId: string;
    expectedRevision: number;
    nextState: WorkflowRunState;
    events: WorkflowDomainEvent[];
    pendingCommands: WorkflowCommand[];
  }): Promise<{ revision: number }>;
  listPendingCommands(runId: string): Promise<WorkflowCommand[]>;
  recordAttemptResult(result: ActivityAttemptResult): Promise<void>;
}
```

> 以上是**新建议的 Workflow 端口**，不是 `claw-graph` v0.17.0 已核实存在的 API。

### 5.4 权威迁移的两个阶段

**阶段 A（优先）**：旧 DevClaw Harness/Ledger 保留既有权威，Workflow/Graph 从受控事件形成可查询、可重建的状态与谱系投影；Shadow 不写入权威执行事实。

**阶段 B（条件成立后）**：若 Graph SQLite 经 CAS/冲突检测、事务性 Pending Command（Outbox）、重启恢复、重复回调、未知结果核对和审计一致性测试，才将**明确范围内**的 WorkflowRun 运行状态写入责任迁移到 Graph。权威 Ledger 的证据和审计职责不因此转移。

**重要约束**：图存储提供“持久保存数据”，不自动提供“持久执行语义”。必须处理提交状态后、执行前崩溃和执行后、回写前崩溃的双窗口。外部副作用需要幂等、可核对或人工介入。

---

## 6. claw-obs：新增并明确的一等家族 Observability Contract（FAM-007）

### 6.1 为什么必须单独存在

`claw-graph` 回答“实体及因果关系如何连接、可恢复状态在哪里”；`claw-obs` 回答“运行中发生了什么、耗时和成本如何、何处失败”；`claw-eva` 回答“过程/结果是否达到要求”；权威 Ledger 回答“哪些执行与审批事实具有可审计的证据来源”。

| 组件 | 主要数据 | 不应承担的职责 |
|---|---|---|
| **claw-graph** | 任务/Agent/运行谱系、状态及关系 | 不取代完整 Trace/Metrics/Logs 平台 |
| **claw-obs** | Trace/Span、Metric、Log、异常、性能、成本 | 不判定权限，不成为权威执行状态或验收事实 |
| **claw-eva** | EvaluationResult、验收/质量结果 | 不重复建设遥测基础设施 |
| **Ledger** | 审批与执行审计事实、证据引用/本体 | 不强制成为高频分析遥测数据库 |

### 6.2 最小遥测事件契约（建议）

```ts
interface WorkflowTelemetryEvent {
  schemaVersion: string;
  eventId: string;
  timestamp: string;
  eventType:
    | 'workflow.started' | 'workflow.profile.selected'
    | 'workflow.transition' | 'workflow.risk.escalated'
    | 'activity.started' | 'activity.completed' | 'activity.failed'
    | 'activity.waiting_reconciliation'
    | 'governance.checked' | 'governance.denied'
    | 'evaluation.completed' | 'workflow.completed';
  traceId: string;
  spanId?: string;
  parentSpanId?: string;
  hostRef: string;
  securityDomainRef?: string; // 避免泄漏敏感标识
  runId: string;
  effectivePlanHash: string;
  activityId?: string;
  attemptId?: string;
  correlationId?: string;
  evidenceRefs?: string[];     // 引用而非证据本体
  attributes?: Record<string, string | number | boolean>;
}
```

> 此处是 **claw-workflow × claw-obs 待评审的建议接口**，非已核实的 claw-obs 现行公共 API。实际实现优先映射到 claw-obs 已有事件/追踪协议，并评估与 OpenTelemetry 的兼容性；避免重新发明两套追踪上下文。

### 6.3 必须统一的关联键

同一 WorkflowRun 里的 Workflow、Agent、Tool、Governance、Evaluation、Graph 事件至少能够通过 `runId`、`effectivePlanHash`、`activityId/attemptId` 和 Trace/Correlation ID 关联。跨租户或跨宿主时，身份信息必须来自宿主可信上下文，而不是由 Agent 自报。

### 6.4 可观测性验收场景

- 追踪 Profile 选择及从 Lite → Full 的风险升级原因。
- 从一个失败 Activity 关联到执行 Agent、工具调用、权限结果、Graph 节点和 Eva 评估结论。
- 报告端到端耗时、分 Activity 耗时、Token/模型成本、重试次数、等待人工时间及恢复成功率。
- 关联但不复制敏感 Prompt、凭据或证据本体；采样/脱敏策略由 Obs 和宿主协商。
- 遥测后端临时故障不能令不相关的普通任务永久阻塞，但不能因此吞掉**安全关键、必须持久审计的事件**；这些事件仍须通过可靠审计/Outbox 通道保存并具备补发与告警策略。

### 6.5 FAM-007 设计原则

**Unified Workflow Observability Contract**：共享 Trace Context、结构化事件、脱敏策略、端到端关联和受控指标定义；各组件保留独立数据所有权，不能为了“统一”制造新的中央事实数据库。

---

## 7. Claw Family 集成契约与依赖原则

### 7.1 首批强约束的 Family Ports

| Port | 主责组件 | Kernel 的合法行为 | 明确禁止 |
|---|---|---|---|
| DecisionPort | claw-decision | 给合法候选、采纳/拒绝 Advice、处理弃权与过期 | 将建议解释为执行许可；以置信度取代治理规则 |
| GovernancePort | claw-gov + Host PEP | 发起执行前检查、处理审批/失效、保留决策引用 | 自己颁发权限；跳过实际工具边界检查 |
| EvaluationPort | claw-eva（未来验证接口另议） | 传递计划/尝试/遗漏/未决和证据引用 | 自行宣布任务质量合格 |
| EvidencePort | Ledger / 宿主证据系统 | 关联可信证据引用与事件 | 第二套权威 Ledger 写入者 |
| GraphPersistencePort | claw-graph | 持久状态/谱系、查询与恢复投影 | 未验证 CAS/恢复即宣称等价 Durable Engine |
| ObservabilityPort | **claw-obs** | 记录生命周期遥测与关联上下文 | 混用审计事实、评估和遥测数据 |

### 7.2 可按场景选择的辅助集成

- **claw-ctx / claw-mem**：提供活动上下文、记忆和恢复后必要上下文；Workflow 通过 Activity/Provider 按需获取，不直接复制记忆库。
- **claw-cog**：Agent 认知能力，通常通过宿主 Agent/Activity 使用，不进入 Flow 的强制前置依赖。
- **claw-sec**：安全扫描、约束或评估等能力要与 claw-gov/PEP 边界明确，不能因为“已经接 sec”就绕过授权。
- **claw-rl / claw-rsi**：提供候选 Profile/策略改进建议，必须经过验证、评估和治理批准后晋升；不得实时更改正在执行的冻结 Plan。
- **claw-verify（未来）**：补充更严格的结果/证据验证，待真实契约定义后集成；不得用占位接口声称验证能力完成。

### 7.3 失败处理的必备策略

授权/必须验收不可用 → **Fail Closed**；可选指标/性能分析不可用 → 按明确策略降级并告警；Decision Advice 弃权 → 受控人工或保守候选；外部结果未知 → 保持 UNKNOWN，核对/升级，不能超时自动重试；Graph/Outbox 持久化不可用 → 不继续派发无法安全恢复的受保护副作用。

---

## 8. 三种部署模式：默认轻量、按需提升

| 模式 | 典型场景 | 配置 | 对可靠性的声明 |
|---|---|---|---|
| **Minimal Embedded** | 单测、可丢失任务、Demo | Kernel + Host + Memory Graph / Stub Ports | 不承诺跨重启恢复和持久审计 |
| **Local Durable（首发优先）** | DevClaw、本地 NeoClaw | Embedded Kernel + claw-graph SQLite + Host + 原有 Ledger + claw-obs Adapter | 通过恢复/并发/审计验收后，才声明本地持久 Workflow 能力 |
| **Extended Execution（可选）** | 分布式 SciAgent、长时 WorkClaw 工作 | 保持 Kernel/Fam Ports；按需接已有可靠后端/外部执行引擎 | 具体后端单独验证调度/重试/高可用边界 |

**首发不应强制引入**：Temporal Service、独立 Workflow API Server、消息队列、远程图数据库和多套 Checkpoint。使用 claw-graph SQLite 的本地持久化会引入可选原生依赖 `better-sqlite3`；仍需对 Node 版本、打包、干净安装、原生模块升级和多进程并发进行测试。

LangGraph 的 JS/TS 进程内库与 Temporal 的服务化架构不同；二者不应被笼统描述为同等“重量”。但对当前 Claw Family 的首发目标，**没有必要强制集成其中任何一个**。

---

## 9. DevClaw 作为首个真实闭环

建议最小端到端演示采用一个现有 Bugfix 任务，在不更改生产授权或权威 Ledger 的情况下：

1. DevClaw Host 提供任务、风险与 Context；Profile Compiler 选择候选 Lite/Full，固定 `effectivePlanHash`。
2. claw-decision（如已实际可用）只对合法 Profile/Transition 给建议，缺失时使用可解释的确定性规则，不伪装 AI 决策已经上线。
3. 编译器证明本任务的强制授权、验收、独立检查与证据义务未因 Lite 裁剪而消失；风险增加时自动上调约束，不未经授权降低。
4. Kernel 生成 Activity Command，宿主工具边界/PEP 在实际执行前进行权限核对；Shadow 用 Mock 替代所有外部副作用。
5. claw-graph 将 Run、活动与谱系写入可查询状态视图；权威 Ledger 保留真实审计事实。
6. **claw-obs 记录完整生命周期 Trace/Metric/Log 关联**；发生失败时可以从 runId 追踪到活动、工具、治理结果和 Graph 的对应节点。
7. claw-eva 获取 EvaluationHandoff 并独立返回评估结论；未知外部结果单独记录，不伪装失败或成功。
8. 后续 claw-rl/rsi 通过脱敏后的观测和评估证据生成候选优化建议，经过独立验证与批准后才变成新版本 Profile。

**端到端验收**：流程可裁剪、强制义务不丢、授权不可绕过、图状态可查询、遥测可跨组件关联、评估独立、审计事实不混淆、Shadow 零真实副作用。

---

## 10. 建议实施里程碑与 Release Gates

| 里程碑 | 实施范围 | 必须交付的证据 |
|---|---|---|
| **F0 / Contract Baseline** | 核查公开仓库与内建组件、契约所有权、版本兼容、DevClaw 当前实际流程、claw-obs 实际 API | 组件现状矩阵；权威数据责任表；可运行 Contract Fixtures；对未核实数据显式标注 |
| **F1 / Kernel MVP** | WorkflowSpec、Domain Profile、EffectivePlan、K-1～K-3、状态迁移 | Full/Lite 编译；非法裁剪拒绝；替代履行路径的正负例；基础确定性 Hash |
| **F2 / Graph Persistence Spike** | claw-graph SQLite Adapter、Run 投影、Checkpoint/Outbox 试验 | 重启恢复、CAS/冲突、执行前后崩溃、重复投递和未知结果核对报告 |
| **F3 / DevClaw Integrated Shadow** | DevClaw Host + Gov + Eva + Graph + Obs（Decision 条件接入） | 零真实副作用；Mock/真实 PEP 边界清晰；Trace 跨组件关联；无权威 Ledger 污染 |
| **F4 / Family Reuse** | 第二领域 Profile、OpenClaw/Pi Adapter 兼容、打包/升级 | 不因第二领域修改 Core；至少一个真实消费者、干净安装和跨仓契约测试 |
| **Stable Release Gate** | API、规则维护、语义与迁移兼容、支持政策、安全/性能 | 真实宿主持续消费；明确支持矩阵；没有未关闭 P0；发布标识与实际成熟度一致 |

**不预先承诺 4–6 周或其他固定 GA 日期**；时间估算须以现有源码核查、人员能力及 F0 工程数据为基础。对于测试过的“WorkClaw-like 桩”，只允许宣称**领域契约兼容性**，不可宣称真实第二宿主已经生产接入。

### 优先启动的三件事

1. **`claw-workflow × claw-graph` 联合 Spike**：在真实 SQLite 上测试 WorkflowRun 投影、状态版本、恢复、待命令和审计一致性；决定是否需要给 Graph 新增最小 Workflow 专用 API。
2. **DevClaw Full/Lite + K-1～K-3 测试**：明确适用义务、可替代履行路径、风险升级与规范过程基线；不要为了兼容旧流程固化已知缺陷。
3. **`claw-workflow × claw-obs` Telemetry Contract Spike**：核实 obs 的真实 API，贯通一条 WorkflowRun → Agent/Tool → Governance → Graph/Eva 的 Trace；让 Metrics/Logs 可诊断，但不把遥测当成审计证据。

---

## 11. 家族级 ADR 建议（正式登记后才生效）

| ADR | 名称 | 待批准核心决议 |
|---|---|---|
| FAM-001 | Claw Family Composable Agentic Infrastructure | 组件能力独立、统一契约、宿主按需组合，拒绝巨型一体化仓库 |
| FAM-002 | Embedded Workflow Kernel | 默认进程内、轻量、无强制 LangGraph/Temporal 依赖 |
| FAM-003 | Shared System Graph & Persistence | claw-graph 为首选持久化底座；状态/证据唯一权威，迁移以测试批准 |
| FAM-004 | Contract Ownership & Compatibility | 每类接口由责任组件维护，独立版本与消费者契约测试 |
| FAM-005 | Trusted Execution & Evidence | 强制授权在宿主 PEP，审计事实与遥测/评估分离，受保护副作用可恢复 |
| FAM-006 | Evidence-Driven Self-Improvement | 改进建议 → 验证 → 评估 → 治理批准 → 候选晋升 |
| **FAM-007** | **Unified Workflow Observability Contract** | **claw-obs 为一等组件；Trace Context、Lifecycle Events、Metrics/Logs、脱敏和关联统一** |

另建议在 claw-workflow 仓库单独维护 `WORKFLOW-ADR`：Spec/Profile/Obligation 语义、DecisionPort 对齐、持久化与恢复、状态机、运行时权威边界。

---

## 12. 保留的风险、待验证事实与 No-Go 条件

| 项 | 风险及现实边界 | 必要动作 |
|---|---|---|
| 当前 `claw-obs` 公开状态与 API | 家族材料有版本信息，但本轮未独立读取其最新仓库 | 核对源码/发行包后再冻结 FAM-007 接口与兼容矩阵 |
| `claw-graph` 的 Workflow 写入能力 | 图原子写入 ≠ Workflow CAS + Outbox + 恢复 | F2 的真实数据库/进程崩溃负向测试 |
| DevClaw 当前流程状态 | 曾引用 2026-12-10 阶段履约差距“44%”，缺独立原始核对 | F0 从当前代码/审计文件重新统计，不作为既定事实宣传 |
| 第二宿主复用 | 模拟 Schema 不能证明真实应用端到端消费 | F4 至少一个真实非 DevClaw 消费方 |
| Decision/Verify 完成度 | 目标契约并非已实现事实 | 以实际接口/能力发现接入，不以 Stub 通过宣称生产联通 |
| 状态与证据双写 | Graph、Harness 和 Ledger 若并行充当权威，会破坏一致性 | 明确单写者、权威边界及分阶段安全切换点 |
| 家族过度耦合 | 无关组件变成每次 Run 的硬依赖会增加部署与升级成本 | 最小 Ports、可选适配、能力发现与降级矩阵 |
| 隐私及成本 | Trace 可能携带 Prompt、工具参数或敏感资源 | 端到端脱敏、采样、权限隔离和数据保留策略 |

**不得批准生产迁移**的情况包括：可以通过非受控工具旁路绕过必需授权；未知副作用能够自动重复执行；迁移前后存在两个相互竞争的状态权威；审计/证据假写成功；Shadow 可以触发真实副作用；Graph 故障时继续派发无法可靠恢复的受保护操作。

---

## 13. 最终决议与评审签署建议

| 评审项 | 结论 |
|---|---|
| Claw Family Composable Agentic Infrastructure 战略 | **ACCEPT** |
| claw-workflow 共享 Embedded Kernel 立项 | **GO** |
| 首发强制集成 LangGraph / Temporal | **NOT REQUIRED** |
| claw-graph 作为系统图与持久化首选 | **ACCEPT；Workflow 权威状态迁移待测试** |
| **claw-obs 作为运行观测一等组件** | **ACCEPT；FAM-007 必须实施，真实 API 待核对** |
| Family Ports 与各组件权威边界 | **ACCEPT IN PRINCIPLE；协议版本/实际集成需要对账** |
| K-1～K-3 强制义务保持语义 | **REVISE & VALIDATE** |
| F0–F3 原型与 Shadow 实施 | **CONDITIONAL GO** |
| 生产迁移、公共 API Freeze、v1.0.0 稳定发布 | **DEFER UNTIL EVIDENCE GATES PASS** |

> **最终判断**：真正值得建设的是一个**可复用的家族级 Workflow 语义和控制层**，不是新的分布式编排平台。claw-workflow 负责过程；claw-decision 提供判断建议；claw-gov 与宿主保证授权；OpenClaw/Pi Agent 执行；claw-graph 保存系统状态及谱系；**claw-obs 提供贯穿各组件的可观测性**；claw-eva/未来 claw-verify 负责质量与验证；claw-rl/rsi 基于可信证据推动受控改进。  
> **家族统一的是契约、执行关联与治理语义；不应把所有组件实现耦合为一个巨型框架。**

---

## 14. 证据来源与使用边界

### 本次直接参考的材料

- [OpenSourceClaw GitHub 组织主页](https://github.com/opensourceclaw)（公开八组件列表及展示版本；核查日期 2026-12-31）。
- [claw-graph GitHub 仓库与 README](https://github.com/opensourceclaw/claw-graph)（三图视图、节点 Schema、GovernedWriteGate、Memory/SQLite/JSON 后端、持久审计限制及 Host Adapter 说明）。
- 《claw-workflow v1.0.0 新方案：六方联合评审卷（共享）》（2026-12-31；用户提供，家族 Kernel 定位、三层架构、四份契约、版本阶梯）。
- 《claw-decision 独立开源项目启动计划书 V1.1 — Claw Family Workflow Integration》（用户提供；DecisionPort/Advisory-Only、候选集合与 SpecHash 约束均标记为目标设计）。
- 《2026-10-26-claw-family-overview-for-chatgpt.md》（用户提供；家族项目背景，其中 claw-obs 的历史版本低于 2026-12-31 评审材料）。
- 《ai4swe-buaa-exchange-20261225.md》（用户提供；DevClaw 九阶段、现有流程与治理债务背景，部分历史统计尚需独立验证）。
- 本会话中连续的架构审查及对 claw-workflow、claw-graph、claw-obs、OpenClaw/Pi 的职责修订。

### 可靠性声明

本报告综合了公开仓库 README、用户提供的计划/评审材料以及本次设计分析。**没有对全部家族仓库完成同一提交版本的独立编译、端到端测试、安全审计和生产运行测量**；公开八仓列表不等于家族计划只有八个组件，家族计划中版本与能力也不应当自动视为已上线事实。建议所有“正式可用”“跨宿主兼容”“可靠恢复”“零副作用”等交付宣称均附实际测试工件、版本和环境。

---

**评审最终结论：APPROVE FAMILY ARCHITECTURE + PROCEED WITH CONTROLLED IMPLEMENTATION；DEFER GA UNTIL CROSS-COMPONENT EVIDENCE IS AVAILABLE。**
