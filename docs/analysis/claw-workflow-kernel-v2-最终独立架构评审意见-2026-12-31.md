# claw-workflow Kernel v2 — 最终独立架构评审意见

**评审日期**：2026-12-31  
**评审角色**：外部独立架构评审  
**评审材料**：`claw-workflow-kernel-v2-review-package-20261231.md`（Jarvis 六方意见汇总后的 v2 送审卷）  
**总体结论**：**Conditional Go — 架构方向通过，有条件进入工程实施；公共 API 稳定与生产迁移暂缓。**

> **评审边界**：本次是对 v2 送审卷及本轮讨论的独立设计复核。送审卷声明其自包含，其中引用的完整 v2 主计划约 1170 行，但本次直接审阅的是 340 行送审卷；没有完成全部相关仓库的源码、运行测试和真实跨组件集成审计。文中将设计结论与待验证能力明确区分。

---

## 一、执行摘要与正式决议

我认可 v2 的整体架构，支持正式进入 **F0 现状核查** 和 **F1 Kernel MVP** 工程实施。但目前不能直接冻结 K-2 的实现契约，也不建议以现有 F2/F3 的验收定义批准生产集成。

v2 相对于先前版本解决了三项根本问题：

1. **定位正确**：`claw-workflow` 是 Claw Family 的共享、轻量嵌入式 Workflow Kernel，不是与 LangGraph / Temporal 竞争的通用工作流引擎。
2. **职责收敛**：Workflow 管理流程语义、动态 Profile、合法状态迁移与强制义务保持，通过六个 Port 协调已有家族能力，不重复建设决策、授权、评估、持久化或可观测系统。
3. **实施方向合理**：F0–F4 以真实跨组件证据为验收目标，不再依据未经证实的固定工期或单纯的功能清单推进。

关键设计原则：

> **Mandatory Obligations Are Invariant; Fulfillment Paths May Vary Under Approved Rules.**  
> 强制义务保持不变；在获准规则下，履行路径可以改变。

### 优先级最高的审查发现

| 优先级 | 问题 | 原因与要求 |
|---|---|---|
| **P0** | K-2 将“存在一条合格履行方案”当作“所有合法完成路径均合规” | 存在量词与全称量词混淆；必须验证路径覆盖，并区分编译期与运行期保证。 |
| **P0** | GP-3 要求恢复后先重放全部待命令 | 对外部副作用存在重复执行风险；必须先分类、核对、授权，再按规则决定是否派发。 |
| **P1** | F3 使用审计流缺少非 Mock 工具调用作为“零真实副作用”证明 | 只能证明该审计通道未观察到调用；需要独立环境隔离、网络和文件系统等外部证据。 |
| **P1** | OB-1/OB-2 只列出三个可靠审计事件 | 应由宿主治理政策定义安全关键事件，而不是硬编码少量事件名称。 |
| **P1** | F4 用第二真实消费者作为所有 Stable 发布的绝对门槛 | 应区分核心稳定、DevClaw 集成稳定与真正跨家族应用复用验证。 |

### 总表决

| 评审对象 | 决议 |
|---|---|
| Claw Family Kernel 定位 | **ACCEPT** |
| 无强制 LangGraph / Temporal 依赖的 Embedded Kernel | **ACCEPT** |
| K-1 / K-2 / K-3 原则 | **ACCEPT** |
| K-2 当前数据结构及存在性算法 | **REQUEST CHANGES** |
| 六个 Port 的职责分界 | **ACCEPT IN PRINCIPLE** |
| F0 现状核查 | **GO** |
| F1 Kernel MVP | **CONDITIONAL GO** |
| F2 Graph Persistence | **REVISE GP-3** |
| F3 DevClaw Shadow | **STRENGTHEN INDEPENDENT ISOLATION EVIDENCE** |
| 公共 API 稳定及生产迁移 | **DEFERRED** |

**建议停止继续撰写下一版完整架构文档**。下一步直接修正 K-2 最小契约，核查 F0 事实，并执行第一批可复现的正反例。

---

## 二、Q1：K-2 的数据结构方向是否正确？

**裁决：理念正确，算法有 P0 错误。**

### 2.1 “存在候选”不等于“每条执行路径均得到覆盖”

v2 的 K-2 静态伪代码要求：针对每条适用义务，存在至少一条 `FulfillmentPath`，其活动均包含在有效计划活动集中，满足前置条件和证据类型要求。

这只能证明某条履行路线**可选**，无法证明实际运行不会绕过它。

例如：

```text
START ─┬─> TEST + ACCEPTANCE ─┬─> RELEASE
       └─> SKIP VERIFICATION ─┘
```

只要 `TEST`、`ACCEPTANCE` 存在于计划中，当前存在性算法便可能接受；但右侧分支没有履行最低验收义务，应该被拒绝。

需要区分三种性质：

1. **Candidate Coverage**：计划里存在已登记且合格的履行候选。
2. **Path Coverage**：所有被允许的完成路径，都具有满足每条适用义务的履行机制。
3. **Runtime Discharge**：实际执行路径已经满足对应义务，且取得可信验收证据。

K-2 的目标语义应为：

\[
\forall p\in\mathrm{AllowedCompletionPaths},\quad
\forall o\in\mathrm{ApplicableObligations}(p),\quad
\exists f\in\mathrm{ApprovedFulfillments}(o):\mathrm{Satisfied}(f,p).
\]

这不要求 F1 实现任意复杂 Agent 程序的形式化证明。静态检查只承诺在其支持的模型范围内成立；不可静态判断的动态条件应由运行时检查，并在安全关键执行点 **Fail Closed**。

### 2.2 `preconditions: string[]` 如何替换？

**建议 F1 不创建通用 Predicate DSL。** 使用具名、版本固定、可注册的 `PredicateRef`。根据执行时机分为编译时与运行时检查：

```ts
interface PredicateRef {
  id: string;
  version: string;
  phase: 'compile' | 'runtime';
}

interface FulfillmentAlternative {
  id: string;
  allOfActivities: string[];
  orderConstraints?: Array<{ before: string; after: string }>;
  guardRef?: PredicateRef;
  evidenceRequirements: Array<{
    kind: 'artifact' | 'trace' | 'approval' | 'metric';
    validatorRef: string;
  }>;
  registrationRef: string;
}

interface ObligationContract {
  id: string;
  applicabilityRef?: PredicateRef;
  enforcementPoint:
    | { kind: 'before_activity'; activityId: string }
    | { kind: 'before_run_success' };
  anyOf: FulfillmentAlternative[];
}
```

**注意**：这是推荐的 F1 最小契约草案，尚未冻结。其语义和可判定性必须通过正反例确定。

检查器注册表需具有明确版本、结果类型、输入来源与失败语义；不能让 Agent 自行声称谓词已经满足。编译期无法判定的安全条件不得默认通过；应变成执行时必须验证的条件。

### 2.3 “原始指定路径”如何识别？

建议**取消以“是否原始”决定是否获批**的设计。原始履行路径和替代履行路径都应有版本化注册记录，只有权威规则拥有者可以批准或变更它们。

不要以 `approvedBy?: string` 或某个字符串是否存在判断授权真实有效。已获准的版本化方案可以重复使用；新增、撤销或修改方案应受治理和版本检查控制。

### 2.4 OR / AND 关系如何表达？

- 同一义务的多个获准履行方案：**OR**。
- 一份方案中的必要活动：**AND**。
- 不同的强制义务：**AND**。

例如代码审核和发布授权不能相互替代；某一条代码审核义务可以在已获准的几种等价机制中选择其一。

### 2.5 必须增加履行检查点

某些义务必须在实际副作用发生**之前**满足，而不是只在 Workflow 终态满足。比如发布审批必须在部署前通过。

因此加入 `before_activity` / `before_run_success` 一类受限的 Enforcement Point。运行时授权仍在宿主 PEP 的真实工具边界执行；Workflow 只能协调或提供上下文，不能自证已授权。

**Q1 结论**：K-2 理念批准；目前 `FulfillmentPath` 结构与“存在一条路径”的算法不能冻结，按上述最小模型修改后进入 F1 可执行验证。

---

## 三、Q2：K-2 会不会使证明负担过重？

**担忧成立，但不应削弱治理保证；应将证明负担从 Profile 作者转移到可复用规则注册表、编译器及运行时。**

采用：

> **Registered Fulfillment Rules + Automatic Conformance Checks + Runtime Evidence**

| 责任层次 | 工作内容 | 成本模型 |
|---|---|---|
| 家族规则拥有者 | 登记强制义务、可接受的履行方案、检查器版本 | 一次性并可复用 |
| Profile 作者 | 选择方案并配置活动路径 | 低成本 |
| 编译器 | 检查路径、前置条件、顺序和不可删除的义务 | 自动化 |
| Runtime | 对动态条件及执行时授权进行检查 | 每次相关执行 |
| claw-eva / 未来 claw-verify | 独立判定履行证据的结果有效性 | 按业务风险 |

**F1 建议仅支持有限子集**：有限 Activity Graph、版本化 PredicateRef、`anyOf` 方案与 `allOf` 必要活动、简单顺序约束、受保护活动前检查、成功终态检查，以及可重复正反例。

不在 F1 引入通用定理证明器、全面 SMT 体系或任意复杂逻辑 DSL。对于不可判定的动态条件，明确将其转为运行时强制义务，不把“未知”视为“满足”。

**Q2 结论**：保持 K-2 的强语义，但让 Profile 作者只需复用已批准的履行规则，而非逐份撰写形式化证明。

---

## 四、Q3：六个 Port 是否合适？为什么 Obs 是一等组件而 Ctx/Mem 不是？

**六 Port 分层总体合适，不建议为每一个 claw-xxx 仓库都创建必须注入的 Workflow Port。**

必须区分“在架构中有一等契约”与“每次 Run 都有真实运行依赖”。

| 能力 / 组件 | Kernel 的协作契约 | 每次运行是否要求真实实现 |
|---|---|---|
| DecisionPort / claw-decision | 候选建议、弃权、过期和重评估 | 非必需；可以采用确定性合法路径策略 |
| GovernancePort / claw-gov + 宿主 PEP | 受保护操作授权和必要审批 | 对受保护操作必须有真实强制边界 |
| EvaluationPort / claw-eva | 验收计划、尝试、遗漏和证据交接 | 依照验收要求接入，不能伪造通过 |
| EvidencePort / Ledger | 可解析的权威证据和审计引用 | 关键事件必须可靠持久 |
| GraphPersistencePort / claw-graph | 状态、谱系、并发与恢复 | 测试可注入桩；可靠运行需要合格持久后端 |
| ObservabilityPort / claw-obs | 统一 Trace、Metrics、Logs 和生命周期关联 | 事件契约应稳定；遥测后端故障不应普遍阻塞 |
| ctx / mem / cog | 上下文、记忆和认知能力 | 根据领域活动需要接入 |
| sec / verify | 安全检查、验证能力 | 根据任务政策和风险约束接入 |

`claw-obs` 一等化意味着所有 Workflow 生命周期事件应有规范化的 Trace Context、标识及事件语义；**不意味着 Obs 失效必须导致所有任务失败**。

### OB-1 / OB-2：可靠审计与尽力遥测

v2 将 `governance.denied`、`obligation.violated`、`activity.waiting_reconciliation` 三种事件纳入可靠审计，这是正确但不充分的起点。

还可能包括：受保护工具实际执行、重要授权获准、审批撤销、Profile / Plan 变更、未决副作用的行政终结与重新开放、生产部署等。

应由宿主或治理权威定义 **AuditEventPolicy**（可以根据事件种类、动作风险、受保护资源来确定），而非在 Kernel 内硬编码恰好三个事件。

| 通道 | 职责 | 故障语义 |
|---|---|---|
| **Reliable Audit** | 关键授权、执行、违规、状态变化和证据引用 | 可靠写入或持久 Outbox；无法满足受保护操作的必要审计要求时不得放行 |
| **Best-effort Telemetry** | 普通 Trace、耗时、Token、成本与一般指标 | 可采样、限流、缓冲或降级；不影响无关的普通任务 |

权威审计应归原 Ledger / 宿主。`claw-obs` 消费或关联这些事件，不形成第二套权威审计数据库。

**Q3 结论**：保留六 Port；其他 Claw Family 组件通过 Capability Providers、Activity 或可选 Adapter 接入，防止强制依赖扩大。

---

## 五、Q4：F0–F4 的出口是否可验收？

### 5.1 F0：原则上可验收

明确提交：当前仓库 / 版本 / 构建标识、真实公共 API、能力所有权、权威数据责任表、接口可消费性和所有未核实事项。

不能仅以 `package.json` 存在或 README 宣称来证明某个集成已经真正运行。

### 5.2 F1：需要将 K-2 作为正反例驱动

至少验证：同一 Spec 可生成合法 Full / Lite Profile；保留适用强制义务；获准替代履行方案通过；非法跳过必要验收的分支被拒绝；受保护操作之前的义务检查点不能绕过；确定性编译和 Hash 一致。

### 5.3 F2：GP-3 的“先重放”必须改为“先核对”

当前 GP-3 要求恢复时先列出待命令并重放，不够安全。Outbox 保证状态和命令记录同事务写入，并不保证外部调用的**恰好一次副作用**。

建议状态分类：

| 命令状态 | 恢复动作 |
|---|---|
| `PENDING` 且能证明未派发 | 检查实时授权、资源条件后派发 |
| `IN_FLIGHT` 且外部结果可能已产生 | 核对外部事实；不得仅凭超时自动认定失败 |
| `SUCCEEDED` 且有可信成功记录 | 不重新执行 |
| `FAILED_CONFIRMED` | 依据已批准的重试政策决定 |
| `UNKNOWN_OUTCOME` | 不自动重试；进入 Reconciliation，并按策略升级 |

同一个 Run 中互不依赖的活动可依照政策继续，但依赖未决事实的下游活动必须阻断。

**必须补齐**：持久命令 ID、Claim/Lease、幂等语义、Ack、重复投递处理、外部状态查询、处理者可信性和执行时授权复核。

GP-1“状态 + 事件 + 待命令同事务”和 GP-2 CAS 应保留。能否以现有 `claw-graph` SQLite 实现，需要通过代码及故障注入实验验证。

### 5.4 F3：“审计流没有调用”不是零副作用证明

仅检查 DevClaw 审计流无真实工具调用，无法排除未被该审计通道观察的访问。建议增加独立控制与验证：

| 证明对象 | 独立证据 |
|---|---|
| 网络 | 网络出口策略限制，外部测试端点调用计数为零 |
| 文件 / Git | 隔离或只读工作区，执行前后文件系统与仓库状态核对 |
| 凭据 | Shadow 进程不具有真实生产写凭据 |
| 工具 | 未注册工具拒绝；Mock Resolver 以外的受保护出口被阻断 |
| Ledger | 正式命名空间由独立检查器核实未被写入 |
| Trace | Workflow/Graph/Gov/Eva/Obs 关联标识一致 |

Mock PEP 的测试通过不能宣称宿主生产 PEP 已验证；Shadow 结果必须标注测试能力边界。

### 5.5 F4：第二宿主与稳定版拆分

区别三类成熟度：

| 层级 | 最低证据 | 可宣称范围 |
|---|---|---|
| **Kernel Stable** | 真实 DevClaw 消费、核心契约与可靠性/安全测试 | 共享内核已达到定义好的稳定范围 |
| **DevClaw Integrated** | DevClaw Shadow/Canary 及治理验收 | DevClaw 集成受验证 |
| **Family Reuse Validated** | 另一个真实、非 DevClaw 应用独立消费 | 跨应用复用已验证 |

WorkClaw-like 模拟宿主只能支持“第二领域模型兼容性”，不能当成真实应用集成；OpenClaw 作为 Runtime 本身也不能算独立业务应用。

**Q4 结论**：F0/F1/F4 门槛方向正确；F2 改 GP-3，F3 加独立隔离与观测证据后才可验收。

---

## 六、Q5：缺少第二个真实应用时，F4 如何处理？

**不应因为 NeoClaw/SciAgent/WorkClaw 尚未成熟而无限期阻断一个范围明确的 Kernel Stable；也不能未经验证宣称家族跨应用复用。**

建议将 F4 两部分分开：

1. **F4a — Second Domain Compatibility**：使用明显不同的 Selector / Profile Schema 测试 Core 无领域硬编码；可由模拟消费方验证，但须如实标注其性质。
2. **F4b — Real Family Reuse**：当另一个真实应用存在时，通过它真实消费 Kernel；方可宣称 Family Reuse Validated。

稳定版标签应与已经验证的功能范围及兼容承诺一致。若没有第二应用，但真实 DevClaw 和 Kernel 可靠性门槛均通过，可以发布明确限定支持范围的稳定 Kernel；不应宣称第二宿主验证已完成。

**Q5 结论**：第二真实应用是跨家族复用宣称的必备证据，不是首个范围明确 Kernel 稳定版本的绝对前置条件。

---

## 七、Q6：是否再次用文档替代实验？

**答案：已经出现同一倾向，但架构方向现已足够稳定，应该停止大规模方案重写。**

送审卷仍明确列出 F0 尚未完成的关键事实核查：

- `claw-obs` 的真实 API 尚未通读。
- `claw-graph` 的持久化事务实现仍未检查。
- DevClaw 阶段履约差异数字尚未重新统计。
- 权威数据责任表尚未形成。
- 可运行 Contract Fixtures 尚未开发。

这些都比继续增加文档篇幅更应优先解决。当前架构有必要的稳定性，但还缺少可以复现的真实证据。

### 建议停止“文档循环”，建立首批工程验收包

1. **F0：仓库与契约事实表**。核对构造函数、导出、Schema、后端、权限与版本；所有项标注为源码可见 / 测试通过 / 未验证。
2. **F1：K-2 最小反例**。一个义务、两个合法履行方案、一条非法绕过分支；同时证明合法替代接受、非法路径拒绝。
3. **F2：Graph Persistence Spike**。真实完成事务提交、CAS、崩溃前后两个窗口、重复派发、`UNKNOWN_OUTCOME` 核对与故障恢复。
4. **F3：受控 DevClaw Shadow**。使用受限环境、Mock 工具、独立零副作用证明与跨组件 Trace。

下一次架构评审应以代码、测试、独立 Trace 和失败反例为主要输入，不以又一份长篇计划为主要输入。

**Q6 结论**：停止继续扩写 v3；执行 F0 和第一组 F1 正反例。

---

## 八、四种实验状态与 Pivot 出口

“接通 / 未接通”适用于局部技术验收，但不足以表达完整项目决策。

| 验收状态 | 含义 |
|---|---|
| `PASS` | 已取得真实、可复现的证据 |
| `FAIL` | 已发现违反验收要求的反例 |
| `BLOCKED` | 依赖、资源或环境阻止验证 |
| `NOT_RUN` | 未执行，不能声称通过 |

项目决策应另外保留继续、修复、推迟、收缩等选择。

**Pivot 有意义**：假如通用 Kernel 的成本明显高于其跨领域价值，但 DevClaw Profile 与不变量能力已经可靠落地，可以收缩为更小的共享流程语义包，并将业务逻辑留在 DevClaw Adapter。不能因为第二个真实应用尚未开发就自动判定共享 Kernel 失败。

---

## 九、v2 必须落实的四项工程决议

| 编号 | 决议 | 开工与验收边界 |
|---|---|---|
| **V2-01** | K-2 改为 **Path Coverage + Runtime Discharge**，不再只验证存在合法候选 | F0 可立即开始；F1 完成前必须修正并提供正反例 |
| **V2-02** | GP-3 改为 **分类、核对、按策略重新派发** | F1 不受阻；F2 完成前必须有状态与故障测试 |
| **V2-03** | OB-1/OB-2 改为 **政策驱动的 Reliable Audit 与 Best-effort Telemetry 双通道** | F3 前明确事件政策、故障语义和权威写入责任 |
| **V2-04** | F4 区分跨领域契约兼容、真实第二应用复用与范围明确的稳定发布 | 不阻断首期 Kernel 核心开发；不得提前宣称多宿主成熟 |

另一个重要现状：送审卷报告 `claw-decision` 目前仍是占位模块，尚无真实 API。因此 F1 可以使用**显式标记为测试用途**的确定性合法路径策略，但不能宣称 claw-decision 已真实接通。`claw-obs` 的真实接口、`claw-graph` 的 SQLite 事务能力及家族版本矩阵，也必须通过 F0 核实。

---

## 十、建议的首条 Claw Family 端到端闭环

建议将第一个 DevClaw Bugfix 场景作为所有实施证据的共同 Fixture：

```text
DevClaw Bugfix
    ↓
WorkflowSpec + Profile
    ↓
K-1/K-2/K-3：合法路径与义务检查
    ↓
GovernancePort：经宿主 PEP 执行时授权
    ↓
Host Runtime：真实工具或隔离 Mock 执行
    ↓
GraphPersistencePort：状态、关系、恢复线索
    ├── EvidencePort / Ledger：权威审计与证据
    └── ObservabilityPort / claw-obs：Trace、Metrics、Logs 关联
    ↓
EvaluationPort / claw-eva：验收结果
    ↓
受控学习与流程改进反馈
```

早期在无真实副作用的 Shadow 环境中证明流程语义和跨组件关联；随后分别证明持久化恢复与生产工具授权边界。不将 Mock 能力和生产安全验证混为一谈。

**家族级原则**：

> Reuse Before Rebuild. Integrate by Contract. Compose by Design. Govern by Default. Evolve through Evidence.

---

## 十一、最后评审决议与给 Jarvis 的反馈

### 最终决议

**Conditional Go**：批准 v2 的家族 Kernel 设计方向，有条件进入 F0/F1 工程实施；不要求再进行一轮完整方案重写；K-2 实现契约、GP-3 恢复规则和 F3 独立隔离证据必须分别在对应阶段验收前修正；公共 API Freeze、Graph 权威状态迁移及正式稳定发布继续推迟。

### 给 Jarvis 的反馈

> 这份 v2 已经具备成为正式工程计划的基础，不需要再通过更多文档证明架构合理性。
>
> **K-2 要保持严格，但实现要轻；Graph 要可靠，但不要重造执行引擎；Obs 要统一，但不要成为第二套审计权威；六个 Port 要清晰，但不要让所有家族组件成为强制依赖。**
>
> 下一轮请提交可运行 Fixtures、持久化故障注入结果和真实跨组件 Trace，不再提交另一份以设计推演为主的长篇计划。

### 给 Claw Family 的总建议

通过以 `claw-workflow` 管理过程语义、`claw-graph` 复用持久化与谱系、`claw-obs` 形成观测关联、`claw-gov` / 宿主 PEP 强制授权、`claw-eva` 验收、已有 Ledger 保障权威审计，再借助各类 Agent Runtime 实际执行，Claw Family 有条件发展成为轻量、可组合、受治理、可验证、自我改进的 Agentic Infrastructure。

**最后一句**：v2 可以开工，不能自证成熟；下一步应该由代码和实验决定架构，而不是由文档继续决定文档。

---

## 参考资料与核实边界

- 用户提供：`claw-workflow-kernel-v2-review-package-20261231.md`，2026-12-31，v2 自包含送审卷。
- 此前本系列评审：Claw Family 家族 Kernel 定位、Embedded Workflow Kernel、claw-graph 持久化边界、FAM-007 可观测性契约、F0–F4 集成路线。
- 设计通则：持久 Outbox 与外部副作用的幂等/核对原则；Trace/Metrics/Logs 与审计权威职责区分。

本文件属**独立设计评审意见**，不是产品测试报告，也不代表其他五个评审席位的独立结论。所有尚未通过实际测试的能力均保留为待验证项。
