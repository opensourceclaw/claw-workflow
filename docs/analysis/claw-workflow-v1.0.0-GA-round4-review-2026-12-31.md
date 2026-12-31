# claw-workflow v1.0.0-GA 第四轮独立架构评审结论

> **评审日期**：2026-12-31  
> **评审对象**：`claw-workflow-v1.0.0-GA-r6-c1c4-for-review-20261231.md`（r6：C1–C4 契约修订）  
> **评审轮次**：第四轮独立架构评审（R4）  
> **评审结果**：**Conditional Go — 允许 G0 工程验证；尚不批准公共 API Freeze、DevClaw 生产迁移及 v1.0.0-GA 发布**  
> **文件性质**：架构设计评审意见；不代表已经对 DevClaw 当前源码完成独立安全审计或生产级认证。

---

## 一、总体评审结论

r6 已基本解决前三轮评审的架构分层问题，可以批准进入 **G0 工程验证**，但不能宣布 C1–C4 四项契约已经全部闭合，也不建议立即冻结公共 API。

本轮重要进步：

- **C1**：引入领域无关的 `ProfileSelector`、`EffectiveWorkflowPlan`、`MandatoryObligation` 与 `effectivePlanHash`，试图隔离定义图、有效执行图和强制义务。
- **C2**：将 Activity 的 Profile 处置、执行状态、单次尝试结果、Run 生命周期和违规事件分层，并补充 `UNKNOWN_OUTCOME` 的核对协议。
- **C3**：审批由宿主可解析的 `approvalRefs` 证明，并增加 `argumentDigest` 约束调用参数变更。
- **C4**：引入 `ShadowIsolationContract`，明确 Mock-only、副作用隔离及 Shadow/生产验证边界。

仍有四项实质问题：

| 契约 | 第四轮结果 | 剩余问题 |
|---|---|---|
| **C1：Profile 与有效执行计划** | 原则通过 | Profile 匹配、冲突消解、强制义务合成、确定性编译及版本闭包尚不完整 |
| **C2：恢复与结果核对** | 有条件通过 | 未知操作结果必须保持未知，但业务流程需要可审计的安全终结路径 |
| **C3：授权与身份边界** | 要求修改 | 参数指纹不足以覆盖主体身份、安全域、目标资源、授权时效和动态环境 |
| **C4：Shadow 隔离** | 设计方向通过 | `MOCK_ONLY` 等声明尚不能证明运行环境确实零真实副作用 |

**总决议**：G0 **GO**；受约束 MVP **CONDITIONAL GO**；公共 API 冻结 **REQUEST CHANGES**；生产迁移与 v1.0.0-GA **DEFERRED**。

---

## 二、U1–U8 八个问题的直接答复

| 问题 | 答复 |
|---|---|
| **U1：`namespace + schemaRef + attributes` 是否真正领域无关？** | **基本成立**：不再固化 DevClaw 的任务形态、风险和覆盖维度。但只描述属性结构，仍缺 Profile 匹配、优先级、冲突和无匹配的确定语义。 |
| **U2：定义图 / 有效图 / 强制义务是否完整分离？** | **架构正确，契约仍不完整**：需确定性编译、依赖版本闭包、强制义务合成及风险升级后安全切换规则。 |
| **U3：`still_unknown` 永不转 `FAILED` 是否正确？** | **对操作结果正确，对业务流程过于绝对**：必须允许 `UNKNOWN` 操作经授权进入调查已关闭但未解决的状态，而不能伪装为操作失败或未执行。 |
| **U4：五层分离、九个 Activity 执行状态是否穷尽？** | **分层基本正确，不宜仅靠固定枚举宣称穷尽**：需补充严格转移契约、等待原因、Attempt 历史、Run 聚合语义。 |
| **U5：TOCTOU 用参数指纹是否足够？** | **不足**：还需绑定可信身份、目标资源、操作、执行上下文、授权时效及实时环境条件。 |
| **U6：绕过 Flow 与跨租户身份归谁负责？** | **Flow 规定必须传递的可信执行上下文及宿主能力前提；Runtime/PEP 实施身份认证、授权和旁路拦截**。不能让 Flow 重新制造第二个权限系统。 |
| **U7：Shadow 已验证/未验证表是否充分？** | **方向正确，但没有实测前不能列作“已验证”**：需要实际隔离、Mock 覆盖、凭据隔离、Ledger 不污染等证据。 |
| **U8：25 条 ERROR 是否足够？** | **目前无法认定完整**：本稿仅展示 E19–E25，未给出 E1–E18 全文与覆盖证据；部分新增规则还有类型不匹配，并缺少关键安全负测。 |

---

## 三、U3：`UNKNOWN_OUTCOME` 不误判，同时允许业务安全终结

### 3.1 正确原则与现有缺口

“**宁可卡住，不可重复**”用于未知外部副作用时是正确的：网络超时不能自动证明操作未执行，不能把未收到响应等同于失败，更不能因此自动重试。

但必须区分两条轴：

1. **外部操作的事实状态**：操作已经成功、确认失败、确认未执行，或仍然未知。
2. **调查和业务流程的处置状态**：核对中、升级人工、经授权行政终结但未解决。

建议：

| 外部操作结果 | 调查 / 流程处置 | 允许的行为 |
|---|---|---|
| `SUCCEEDED` | 可正常结束 | 依据实际证据确认成功 |
| `FAILED_CONFIRMED` | 可按既定策略继续 | 重试仍必须满足幂等与权限条件 |
| `UNKNOWN` | `OPEN` | 继续核对，禁止自动重试 |
| `UNKNOWN` | `ESCALATED` | 自动升级责任人、保留证据，禁止自动重试 |
| `UNKNOWN` | `CLOSED_UNRESOLVED` | 经授权关闭当前业务流程，但保留未知操作及未结风险 |

**`CLOSED_UNRESOLVED` 只属于调查/行政处置维度，不能充当外部操作的 `FAILED`、`NOT_EXECUTED` 或 `ROLLED_BACK`。**

### 3.2 四条必须固化的不变量

1. 未取得可信核对结果前，不得把未知副作用自动判为未执行。
2. 核对超时可以发起责任升级，不得触发未知副作用的自动重试。
3. 经授权可以行政终结 Workflow，但必须保留未解决记录、责任人、后续追踪和审计事实。
4. 行政终结后若出现新证据，应追加核对记录，不能覆盖历史事实。

### 3.3 具体契约修正

- `lastObservedExternalStateRef` 不宜作为一律必填字段：首次请求超时可能根本没有外部状态观测，应允许缺省，并明确记录“尚无可用外部状态证据”。
- `confirmed_not_executed` 的判定必须有足够强的一致性保证。单次查询“未找到”不能必然证明“未执行”，外部系统可能存在最终一致性延迟。
- 应保留 `reconciliationDeadline`、责任人和升级策略，同时允许核对失败或超时继续保持事实上的 `UNKNOWN`。
- Activity Attempt 的结果、Activity 的执行状态、WorkflowRun 状态、调查处置状态必须分离并给出合法转换表。

**C2 验收关键：超时只能改变核对/处理责任，不能凭时间流逝将事实上的 UNKNOWN 改成 FAILED。**

---

## 四、U6：Flow 与 Runtime/PEP 的职责边界

### 4.1 绕过 Flow 的直接工具调用

WorkflowSpec 无法阻止 Agent 通过其持有的 Shell、HTTP、Git、部署或其他可执行入口直接执行受保护操作。

正确的边界是：

```text
Agent / Workflow / Other Components
                |
                v
Host Runtime — Protected Tool Boundary (PEP)
  - 身份认证、权限与政策判断
  - 工具 / 资源 / 参数核验
  - 凭据约束、动态撤权、审计
                |
                v
External Tools / Git / Deployment / APIs
```

**所有受保护工具调用必须经过宿主 PEP，无论是否经过 Flow。** Flow 负责提供流程上下文并校验宿主能力前提；宿主负责实际认证、授权和不可绕过的强制执行。

G0 需在真实宿主集成路径中设计负向测试，至少覆盖 Agent 直接调用、间接代理调用、其他可执行入口等。仅使用 Mock PEP 不能宣称完成生产旁路测试。

### 4.2 跨宿主 / 跨租户可信执行上下文

自由格式 `actorRef: string` 不足以表达信任边界。建议由宿主认证、并由 Flow 带入执行请求的上下文至少包括：

| 字段 | 作用 |
|---|---|
| `hostRef` | 调用来自哪个已识别的宿主 |
| `securityDomainRef` | 租户、工作区或等价安全域 |
| `principalRef` | 实际执行主体身份 |
| `delegationRef` | 如适用，记录委托链与授权来源 |
| `runId` | 具体工作流实例 |
| `effectivePlanHash` | 已批准执行计划内容指纹 |
| `activityId` | 本次受约束的活动 |
| `toolRef` / `resourceRef` | 工具及目标资源 |
| `argumentDigest` | 规范化参数指纹 |

**这些字段不是“Agent 自报即可信”。** 必须由宿主基于身份认证、会话或受保护执行凭据赋予权威语义，并由 PEP 验证。

### 4.3 参数指纹不能穷尽 TOCTOU

即使参数相同，也可能发生：

- 授权被撤销、权限或组织政策收紧；
- 资源实际指向改变，或资源状态已不再满足执行前提；
- 工具别名解析到不同目标；
- 异步 `claw-decision` Advice 过期，候选集合变更；
- 跨宿主或安全域上下文被错误复用。

因此应同时执行：**调用参数完整性绑定 + 每次实际执行时的当前授权与资源状态校验**。高风险操作还应在真正的执行边界核对目标资源与必要的环境前置条件。

---

## 五、C1、C4 及 E19–E25 的其他关键修订

### 5.1 E19 存在类型与逻辑不一致

r6 的 `profile.requiredInvariants` 是 `string[]`，`EffectiveWorkflowPlan.mandatoryObligations` 是结构化对象数组，不能直接用“前者是后者超集”作为类型正确的检查规则。

建议将有效义务定义为各层**适用强制义务的合成**：

```text
EffectiveMandatoryObligations
  = SpecMandatoryObligations
  ∪ HostMandatoryObligations
  ∪ ApplicableRegulatoryObligations
  ∪ ProfileAdditionalObligations
```

Profile 只能增加义务或提供已批准的适用性证明，不能移除、覆盖或弱化基础义务。编译器不仅要检查义务 ID 是否被保留，还应验证引用可解析、约束兼容，并检查每条实际允许路径是否满足必要前置条件。

### 5.2 EffectiveWorkflowPlan 需要确定性编译与版本闭包

建议补充：

| 契约项 | 目的 |
|---|---|
| 规范化序列化与明确 Hash 算法 | 同一逻辑计划生成相同内容指纹 |
| Activity / Predicate 实现引用与版本 | 运行中不能无痕替换执行逻辑 |
| `selector.schemaRef` 版本 | 保证 Profile 匹配语义可重放 |
| 强制义务来源及合成结果 | 证明裁剪没有删除必需约束 |
| 编译后完整 Transition 图 | 检查断边、死路、无效路径和非法终点 |
| Profile 切换策略和安全切换点 | 约束风险升级时的计划替换和重新审批 |

`createdAt` 等易变审计字段不应未经区分就进入内容 Hash，否则逻辑相同的计划可能产生不同指纹。

`selector.attributes` 目前只说明属性如何校验，仍未规定**任务如何匹配 Profile、多个 Profile 同时匹配如何处理、没有匹配时如何安全拒绝或回退**。这属于动态流程选择的核心语义，应在 G0-A 完成。

### 5.3 Shadow 声明不等于隔离证明

`ShadowIsolationContract` 的 `mode: 'shadow'`、`sideEffectPolicy: 'MOCK_ONLY'`、`ledgerTarget: 'SHADOW_NAMESPACE_ONLY'` 和 `proofs` 字符串只是契约表达，不是实测证据。

G0 至少应验证：

- 未知外部工具解析默认拒绝，不能自动落入真实 Tool Handler；
- 所有外部活动确实绑定 Mock；
- Shadow Agent 不具备生产写入凭据；
- Shell、网络、文件系统与 Git 等潜在写操作受环境约束；
- 模拟事件不能作为真实执行事实进入权威 Ledger；
- 测试结果能区分“Mock PEP 通过”与“生产 PEP 已验证”。

**在完成对应测试之前，应将“已验证”栏改为“计划验证范围”。**

另外，不建议将 `pure_computation + llm_agent` 一律静态拒绝作为通用安全不变量。实际是否可能产生副作用，应依据可用工具能力、环境权限和执行效果契约判断，而不能仅依据调用者是否为 LLM。

---

## 六、25 条 ERROR 规则：现有证据不足以认定完整

本次 r6 文件只完整展示 E19–E25，未展示 E1–E18 的全文、实际实现及测试覆盖，因此不能仅依据“25 条”断言规则体系已经完整。

建议优先补充以下校验或负向测试；并非全部都应实现为编译期 ERROR，部分应由运行期或宿主 PEP 实施。

| 建议规则 / 负测 | 必须覆盖的场景 |
|---|---|
| Selector Ambiguity | 多个 Profile 匹配、无匹配时不得选择不安全默认路径 |
| Obligation Preservation | 有效计划没有删除、弱化或绕过适用强制义务 |
| Approval Scope Binding | 审批记录匹配主体、域、Spec、Profile 和 Effective Plan |
| Cross-domain Isolation | A 安全域上下文无法调用 B 安全域资源 |
| Tool Boundary Coverage | 绕过 Flow 的受保护工具调用仍需经过 PEP |
| Predicate/Handler Integrity | Run 内的实现引用不得无授权漂移 |
| Event Ordering / Replay | 重复、乱序、重放事件不造成重复副作用或非法转移 |
| Plan Migration Safety | Profile 升级后不能直接沿用旧计划授权 |
| Shadow Capability Isolation | Shadow 无生产写权限且不污染权威 Ledger |
| Reconciliation Liveness | 结果长期未知时可升级、追踪、行政终结，但不可自动重试 |

**E23 的额外问题**：外部副作用核对所需字段目前分布于 Activity 定义与 Attempt 结果之中，应明确哪些是执行前可静态校验的核对配置，哪些是运行时生成的核对实例及证据。否则静态校验器无法保证“配置阶段必有核对协议”。

---

## 七、G0 验收门槛与 Go/Pivot/No-Go

不建议为追求纸面完整性继续无限扩展规则，建议将本轮发现转为有限、可执行的 G0 验收。

| 门槛 | 必须完成 | 结果 |
|---|---|---|
| **G0-A：契约一致性** | Profile 选择、有效计划编译、义务合成、状态分层、可信身份上下文和规则类型一致 | 允许冻结 MVP 内部契约 |
| **G0-B：安全负测** | 审批伪造、参数变化、跨安全域、工具旁路、事件重放及结果未知等测试 | 可批准受控 Shadow 执行 |
| **G0-C：增量价值** | A/B-lite/C-lite 使用相同 Fixture 证明流程适配或治理一致性的实际增量收益 | 形成 **Go / Pivot / No-Go** 决定 |
| **G1：公共 API 评审** | 独立 Core 兼容性、可维护性、宿主真实集成及安全边界证据 | 再决定 Public API Freeze |

针对 G0-C：

- **Go**：相对直接使用 LangGraph，可复现地改善安全一致性、维护成本或契约复用，继续独立 Core。
- **Pivot**：收益仅在 DevClaw 适配层，保留轻量 SDK/Adapter，停止扩大通用 Core。
- **No-Go**：没有可辨别的增量价值或维护成本更高，停止独立包装层，保留 Spec、Fixtures 和研究成果。

**文件口径修订**：r6 称 G0-2 至 G0-5 的“契约部分已完成”，建议改为：**“C1–C4 的契约草案已形成；工程实现、负向测试与隔离证据尚未完成。”**

---

## 八、第四轮正式评审决议

| 决策项 | 结论 |
|---|---|
| 领域无关 Workflow 模型 | **ACCEPT IN PRINCIPLE** |
| UNKNOWN_OUTCOME 与恢复原则 | **ACCEPT IN PRINCIPLE** |
| 可信身份和授权绑定 | **REQUEST CHANGES** |
| Shadow 隔离设计 | **ACCEPT FOR TESTING** |
| G0 架构实验 | **GO** |
| 受约束 MVP | **CONDITIONAL GO** |
| MVP 内部契约冻结 | 完成 G0-A 后审议 |
| 公共 API 冻结 | **DEFERRED** |
| DevClaw 生产集成 | 独立安全与兼容验收，不在本轮批准范围内 |
| v1.0.0-GA | **DEFERRED** |

### 建议下一步最小行动

1. 选择一个真实 DevClaw 子流程，固定 A/B-lite/C-lite 共用 Fixture 和 Golden Trace。
2. 完成 Profile 匹配、EffectiveWorkflowPlan 确定性编译与强制义务合成的契约测试。
3. 完成 UNKNOWN_OUTCOME、可信核对、行政终结与自动重试禁止的状态测试。
4. 完成宿主身份、安全域、授权与执行参数绑定的负向测试。
5. 通过真实隔离测试证明 Shadow 模式零真实副作用，且不污染权威 Ledger。
6. 在 G0-C 对照结果基础上形成书面 Go/Pivot/No-Go，之后再讨论公共 API 冻结。

### 最终结论

> **第四轮评审结论：r6 通过架构方向评审，获准进入 G0 实施；尚未完成全部契约闭合和工程验证。**
>
> 下一步不宜继续扩张抽象层，而应以可重复的执行证据证明 Profile 编译、不变量保持、未知结果处理及宿主安全边界成立，再根据实际增量价值决定独立 Core 的规模和发展方向。

---

## 九、评审依据与范围说明

- 第一轮至第三轮独立架构评审中已建立的职责划分、MVP 和 Go/Pivot/No-Go 基础原则。
- 本轮直接评审材料：`claw-workflow-v1.0.0-GA-r6-c1c4-for-review-20261231.md`。
- 既有 Claw Family 原则：**Flow orchestrates. Decision recommends. Governance authorizes. Runtime executes. Evidence verifies.**
- 本文件是设计评审及工程建议，**未对 DevClaw 最新仓库、真实 PEP 覆盖率、Identity Boundary 或 4–6 周工时完成独立实证验证**。

**文档结束。**
