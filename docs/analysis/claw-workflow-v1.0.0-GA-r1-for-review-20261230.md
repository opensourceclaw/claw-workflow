# claw-workflow v1.0.0-GA 计划 r1（第二轮独立评审版）

> **致评审者**：这是**初版计划的修订版（r1）**，已按第一轮评审意见做了 12 项实质改动。
>
> **请特别验证**：
> 1. §1 的创新性主张收缩后**是否仍然站得住**
> 2. §11 的能力从 9 项扩到 **17 项**，是否又回到了「范围过宽」
> 3. §14 的 8 个新问题
>
> **请不要默认这些修订是正确的。** r1 的第一版就在「学术空白」上犯过错误。

---

## 0. 第一轮评审的结果与本版改动

**第一轮评审结论**：**Conditional Go**（批准方向，要求修改 GA 方案）

**评审指出的六项 P0/P1 问题，与 r1 的对应改动**：

| 评审发现 | 严重度 | r1 改动 |
|---|---|---|
| 将 Sherlock 的结果验证与 `PolicyPort` 授权混淆 | P0 | **R2：四分法** |
| M1 要求两个 Adapter，X5 又认为一个足够 | P0 | **R5：首发单引擎** |
| 认为「已验证输出」必然可以回滚 | P0 | **R4：M8 拆四类** |
| 未定义动态流程剖面的核心不变量 | P0 | **R3：新增 M10/M11/M12** |
| 将三阶段全部打包成一次 GA | P1 | **R10：三层 Release Gate** |
| 声称过程审计研究空白、部分论文具有唯一性 | P1 | **R1：主张收缩** |

**另有评审补充的三个洞察，r1 全部采纳**：

1. M10/M11/M12（Profile / Invariants / Migration）—— 我初版完全遗漏
2. `NOT_APPLICABLE` 不得伪造为 `COMPLETED`
3. G0 要做 A/B/C 三组对照（含「直接用 LangGraph」的 B 组）

---

## 1. R1：创新性主张的收缩（最重要的改动）

### 1.1 初版的错误（我承认）

初版写：

> 扫遍 197 篇，**没有一篇以「过程审计/可信证据链」为主要贡献**⋯⋯「谁在什么权限下做了什么怎么证明」这一格**仍然空着**。

**评审给出三个反例。我已全部下载并精读，三篇都真实存在且直接命中。**

### 1.2 三个反例（读后的准确内容）

#### `2604.05485` Auditable Agents（USC / ASU / UTK / JHU，2026-09）

**核心主张**：

> We distinguish **accountability**（确定合规与分配责任的能力）、**auditability**（使问责成为可能的系统属性）、**auditing**（从可信证据重建行为的过程）。Our claim is direct: **no agent system can be accountable without auditability.**

**五维审计能力框架**：

1. **action recoverability**（动作可恢复性）
2. **lifecycle coverage**（生命周期覆盖）
3. **policy checkability**（政策可检查性）
4. **responsibility attribution**（责任归属）
5. **evidence integrity**（证据完整性）

**三类机制**：detect / enforce / recover，论证「三者的时间信息与干预约束解释了为什么实践中没有单一方法够用」。

**实验数据**：
- 6 个开源项目共 **617 个安全问题**（基本审计前提广泛未满足）
- 执行前中介 + 防篡改记录，中位开销 **8.3 ms**
- 传统日志缺失时，责任相关信息仍可**部分恢复**

**产出物**：`Auditability Card`

#### `2603.16586` Runtime Governance for AI Agents: Policies on Paths（Eindhoven，2026-03）

**核心主张**：

> We argue that **the execution path is the central object for effective runtime governance** and formalize compliance policies as deterministic functions mapping **agent identity, partial path, proposed next action, and organizational state → policy violation probability**.

**关键论证**：

- **prompt 级指令** = 塑造路径分布，但**不评估**路径
- **静态访问控制** = 评估确定性政策，但**忽略路径**
- **⇒ 运行时求值是「一般情形」**，对路径相关政策是必需的

**背景**：2026 KPMG 调查 75% 大企业视安全/合规/可审计为最关键要求；EU AI Act 高风险条款 2026-08 生效。

#### `2503.18666` AgentSpec（SMU，2025-03）

**核心主张**：

> AgentSpec, a **lightweight domain-specific language** for specifying and enforcing **runtime constraints** on LLM agents. Users define structured rules that incorporate **triggers, predicates, and enforcement mechanisms**.

**实验结果**：
- 阻止 >90% 代码 agent 不安全执行
- 消除全部具身 agent 危险动作
- 自动驾驶 100% 合规
- 开销毫秒级
- LLM 自动生成规则：OpenAI o1 精确率 **95.56%**、召回 **70.96%**

### 1.3 收缩后的主张

**不能说**：
- ❌「过程审计是空白」
- ❌「无人占据治理位置」
- ❌「路径即治理对象是新的」

**r1 的主张**：

> **面向受治理的自主软件工程，研究可动态裁剪的 Agentic Workflow 如何保持授权不变量、验证要求与证据连续性。**

### 1.4 这个主张为什么仍然成立（关键论证）

**三篇反例的覆盖范围对比**：

| 论文 | 它覆盖 | **它没覆盖** |
|---|---|---|
| **Auditable Agents** | 审计能力的**度量框架**（五维）+ 机制分类 | **如何让流程裁剪后仍可审计** |
| **Policies on Paths** | 路径作为治理对象的**形式化** | **流程本身如何被定义与裁剪** |
| **AgentSpec** | 运行时约束的 **DSL 与强制** | **流程结构、阶段、剖面** |

**共同点**：三篇都**假设流程已存在**，讨论的是「在流程之上如何治理 / 审计 / 约束」。

**claw-workflow 的位置**：**定义流程本身，并保证「裁剪」不破坏前两者的前提。**

**具体问题**：如果 claw-workflow 让 bugfix 走 Lite 剖面（跳过 5 个 stage），那么：

- Auditable Agents 的**五维审计能力**还能满足吗？（尤其 `lifecycle coverage`）
- Policies on Paths 要的 **partial path** 还有意义吗？
- AgentSpec 的规则还挂得住吗？

**这个问题三篇都没回答，因为它们不定义流程。**

**⇒ 这是一个可辩护的差异化——不是「空白」，是「相邻工作的前提条件」。**

### 1.5 完整相关工作（r1 新增）

| 工作 | 与 claw-workflow 的关系 | 层次 |
|---|---|---|
| **Auditable Agents** (2604.05485) | 提供审计能力的**目标函数**（五维）。Profile 设计必须论证「裁剪后五维仍成立」 | 审计/度量 |
| **Policies on Paths** (2603.16586) | 提供**路径治理的形式化**。`Transition` 是路径的**生成器** | 治理/形式化 |
| **AgentSpec** (2503.18666) | 提供**运行时约束 DSL**。`WorkflowSpec` 是**结构 DSL** | 约束/强制 |
| **Open Workflow Specification** | 与引擎解耦的 workflow DSL 方向。**需评估是否可复用** | 标准 |
| **Agentic Workflow Protocol v1** | 工作流 + 工具权限 + 审计事件 + 决策轨迹。**成熟度待评估** | 标准 |
| **PayPal DSL** (2512.19769) | 声明式 spec 的生产级证据 | 实现证据 |
| **Birmingham Failure Taxonomy** (2610.17418) | 失败分类 → 诊断需求 | 诊断 |
| **Sherlock** (2511.00330) | 选择性验证的成本优化 | 验证成本 |

**r1 立场**：claw-workflow **站在这些工作之上**，不声称替代它们。

---

## 2. R2：四分法（架构重写）

### 2.1 初版的混淆

初版把 `PolicyPort`（授权）和「选择性验证」写在一起——**把治理授权与质量验证混为一谈**。

### 2.2 r1 的四层

| 层次 | 检查什么 | 责任归属 | claw-workflow 做什么 |
|---|---|---|---|
| **① Structural Validation** | 节点、边、可达性、循环上界、IO 类型 | **claw-workflow** | 静态校验 WorkflowSpec |
| **② Process Invariant Verification** | 必要步骤、版本与路径约束是否被遵守 | **claw-workflow + 宿主契约** | 检查 Profile Invariants |
| **③ Governance Authorization** | 主体是否有权执行具体动作 | **claw-gov / Role Gate** | **只发请求，不裁决** |
| **④ Result & Evidence Verification** | 产物是否正确、证据是否充分 | **claw-eva / 宿主验收 / 未来 claw-verify** | **只发引用，不裁决** |

### 2.3 设计不变量

> **Mandatory Controls Are Invariant; Optional Verification Is Risk-Adaptive.**

| 类型 | 能否因成本跳过 | 能否因 profile 跳过 |
|---|---|---|
| 结构校验 | ❌ | ❌ |
| 过程不变量 | ❌ | ❌ |
| 治理授权 | ❌ | ❌ |
| 结果验证（最低验收） | ❌ | ❌ |
| 额外质量检查（多模型交叉等） | ✅ | ✅ |

### 2.4 边界声明

> **正确的 WorkflowSpec 不代表 Agent 产物正确。**

**claw-workflow 能保证**：流程结构合法、过程不变量成立、授权请求被正确发出。

**不能保证**：产物正确、测试充分、证据真实。

---

## 3. R3：新增 M10/M11/M12

### 3.1 初版的重大遗漏

初版 M1–M9 **完全没有 workflow profiles**。

**而项目负责人 2026-12-18 的原话**：

> 大里程碑版本走 9 stages 全流程，**bug 修复、增量开发走简化流程**

**⇒ 初版忘了本项目的原始诉求。**

### 3.2 M10：Workflow Profiles

| Profile（候选） | 适用场景（候选） | 目标 |
|---|---|---|
| **Full** | 大里程碑 / 重大变更 | 完整生命周期（9 stage） |
| **Core** | 常规功能增量 | 保留主要交付环节 |
| **Lite** | 低风险小型变更 | 精简非必要流程 |

**这是候选命名。实际剖面必须由 devclaw 当前代码、任务分类、治理规则确定。**

### 3.3 M11：Profile Invariants & Escalation

**共享强制不变量**（所有 profile 必须满足）：

1. **身份与授权**
2. **必需验证**（该任务类型的最低验收条件）
3. **独立验收**（不能自己验自己）
4. **证据连续性**（跨裁剪边界仍能证明「做了什么」）
5. **风险升级**

**升级机制**：记录原剖面、触发原因、目标剖面、新增约束；**升级后不得回退**（除显式人工决定并留证）。

### 3.4 M12：Incremental Migration & Conformance

| 要求 | 判据 |
|---|---|
| 差异清单 | 每个 stage 在新旧流程下的行为差异，逐项列出 |
| 等价性证据 | 「不应变化」的部分提供自动化等价证据 |
| 安全回退 | 任一时点可切回旧流程，不丢失已完成工作 |
| 并行运行 | Shadow 模式下两套流程同时跑，对比结果 |

### 3.5 R7：`NOT_APPLICABLE` 不得伪造为 `COMPLETED`

**硬约束**：

- `NOT_APPLICABLE` 必须附带**适用性判定依据**（谁判的、依据什么规则）
- 报告必须区分 `COMPLETED` / `NOT_APPLICABLE` / `SKIPPED`（后者违规）
- `NOT_APPLICABLE` 不计入成功率分母，**但必须可查**

---

## 4. R4：M8 拆四类

### 4.1 初版的错误

初版：「验证失败能回滚到已验证状态」。

**评审反驳**：

> Sherlock 的回滚主要是**计算结果**回滚。**这不等于撤销一个已经发生的 Git Commit、PR、部署或外部 API 副作用。**

**评审还指出一个具体陷阱**：

> LangGraph 的 Interrupt/Resume 在特定情况下会**重新执行节点内 Interrupt 之前的代码**。

### 4.2 r1 的四类

| # | 类型 | 语义 | 适用 |
|---|---|---|---|
| **M8a** | 计算状态回退 | 回滚到上一已验证快照 | 纯计算节点 |
| **M8b** | 幂等重试 | 声明幂等键，重试不产生重复副作用 | 可幂等的工具调用 |
| **M8c** | 补偿动作 | 声明补偿策略（如撤销 PR），执行补偿而非回滚 | 有明确逆操作的外部动作 |
| **M8d** | 不可逆副作用 | **禁止自动重试**，必须人工介入 | 发送邮件、支付、删除数据 |

**每个 `ActivitySpec` 必须声明它属于哪一类。未声明默认按 M8d（最保守）。**

### 4.3 与 LangGraph Interrupt 的关系

**要求**：`WorkflowEngineAdapter` 契约里明确：

- `signal(resume)` 的语义是「从下一个安全点继续」，**不是**「从原代码行继续」
- 适配器必须能报告「恢复时可能重跑哪些前置代码」
- 对 M8d 类活动，**禁止用 Interrupt/Resume 恢复**

---

## 5. R5/R6：范围收敛与事实修正

### 5.1 R5：M1 改为「首发单引擎」

**初版矛盾**：M1 要求两个 adapter 等价，X5 又说一个够。

**r1**：

| 项 | 要求 |
|---|---|
| v1 首发 | **一个**生产候选引擎（LangGraph），spec 必须**引擎无关** |
| 可移植性验证 | 独立兼容性门槛，**不阻塞首发** |
| 判据 | spec 不含引擎特有构造；适配器接口不泄漏引擎细节 |

### 5.2 R6：M4 与 M5 的事实修正

**M4**：初版写「9 个状态」，实际状态图有 **11 个**（已逐字核对原始路线图）：

```
CREATED, VALIDATED, READY, RUNNING, SUCCEEDED,
WAITING_INPUT, WAITING_APPROVAL, RETRY_PENDING,
FAILED, CANCELLED, REJECTED
```

**r1 表述**：**11 个规范化状态**及其有效转换；**不要求每个状态在所有 profile 中实际可达**。

**M5**：初版写「7 个必填字段」，路线图列的是 **8 个**（已逐字核对）：

```
attemptId, idempotencyKey, actorRef, policyDecisionRef,
inputDigest, outputRef, traceRef, evidenceRefs[]
```

**r1 表述**：

> Workflow 保留**关联字段**（指向证据）；**证据原始内容与完整性由已有证据系统负责**（Ledger / claw-eva）。

即：claw-workflow 记录 `evidenceRefs[]`（引用），不复制证据本体。

---

## 6. R8：G0 的 A/B/C 三组对照

### 6.1 初版的问题

初版只有一个「DSL 试写」实验，**无法证明 claw-workflow 相对直接使用 LangGraph 有增量价值**。

### 6.2 r1 的三组

| 组 | 实现 | 目的 |
|---|---|---|
| **A** | 当前 devclaw 专用 harness | 性能与可靠性基线 |
| **B** | **直接用 LangGraph 构建相同流程** | 通用引擎自身贡献 |
| **C** | 用 claw-workflow 构建相同流程 | **抽象层的增量价值** |

### 6.3 决定性判据（写入计划）

> **如果 C 相比 B 没有可观察的架构收益，就应重新审视 claw-workflow 的独立 Core 有多少是必要的。**

**「可观察的架构收益」的测量维度**：

| 维度 | 怎么测 |
|---|---|
| 新增 profile 的成本 | 加一个 Lite 剖面需要改多少文件 / 多少行 |
| 修改条件分支的成本 | 改一个 transition 的认知负荷与出错率 |
| 维护治理一致性 | 裁剪后不变量检查是否仍全绿 |
| 测试覆盖 | 新增流程需要写多少测试 |
| 升级/回滚成本 | 从 Lite 升 Full 的操作步骤数 |

**如果 C 只在「代码行数更少」上赢 B，那不算架构收益——那只是 DSL 的表达力。**

---

## 7. R9/R10：排期与发布解耦

### 7.1 R9：18–24 周的降级

**初版**：18–24 周 = 完整 GA。
**r1**：18–24 周 = **原型 + Core 集成**，**不含**：

- 多引擎等价验证
- 完整故障注入矩阵
- A/B 生产试验
- 版本迁移全路径
- 安全验证全套

**GA 不按日期自动批准。GA 由 Release Gate 决定。**

### 7.2 R10：三层 Release Gate

| 成熟度 | 条件 | 可以宣称什么 |
|---|---|---|
| **Core Stable** | Spec、静态验证、单后端、状态控制、独立运行稳定 | 「可用的独立 Core」 |
| **DevClaw Integration Ready** | 9-stage Reference Workflow、动态剖面、治理负测、Shadow/Canary 与回滚通过 | 「devclaw 可接入」 |
| **Family Validated** | 第二个真实宿主接入，证明跨域契约可复用 | 「跨宿主已验证」 |

**关键**：**即使第二宿主未接入，也可为 Core + DevClaw 集成发布 GA**——但**不能**宣称「跨宿主已验证」。

### 7.3 路线图（保留 v0.1–v0.3）

| 版本 | 目标 |
|---|---|
| **G0** | Architecture & DSL Feasibility |
| **v0.1** | Workflow Composition（Spec + Profile + 单引擎 + Golden Trace） |
| **v0.2** | Adaptive & Reliable（DecisionPort + 风险升级 + 幂等补偿） |
| **v0.3** | Evaluated & Optimizable（A/B + 双轨评估 + 候选晋升） |
| **v1.0** | GA（冻结契约 + 真实案例 + Release Gate） |

---

## 8. R12：五层验证路线

| 层 | 检查 | 技术手段 | cost |
|---|---|---|---|
| **L1 Schema Validation** | 结构、字段、类型、引用完整性 | JSON Schema / Zod | 极低 |
| **L2 Graph & State Validation** | 不可达节点、无界循环、非法转移、死锁候选 | 图遍历 | 低 |
| **L3 Invariant Checking** | 必需审批、验收、执行顺序约束 | 有限状态模型检查 | 中 |
| **L4 Trace Conformance Testing** | 真实流程轨迹 vs 模型一致性 | 用 devclaw 历史轨迹回归 | 中 |
| **L5 Optional Formal Verification** | 高危路径的强保证 | TLA+ / SMT / Lean4 | 高 |

**L1–L4 必做。L5 可选。**

**过程不变量示例**：

- 进入 RELEASE 前，必须满足该发布路径要求的测试与验收条件
- 某个步骤标记为 `NOT_APPLICABLE` 时，必须具有有效的适用性判定依据
- 工作流暂停后重新执行受保护操作，**不能直接复用已失效的授权**
- 自动选择的简化流程，**不得跳过该任务所需的强制验证**

**边界声明**：

> 上述检查仅能在约定抽象与假设下保证流程结构和状态条件，**不能单靠流程图证明实际测试结果真实有效**。

---

## 9. 目标架构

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

**关键点**：

- claw-workflow **只做 SV → IV → TC → EA 这条链**
- decision / gov / eva **都是虚线（建议/授权/验证），不是内部组件**
- **最终执行强制在宿主 Runtime**，不在 claw-workflow 内部

---

## 10. 完整能力清单（M1–M12，共 17 项）

| # | 能力 | 来源 | 验收判据 |
|---|---|---|---|
| **M1** | WorkflowSpec 声明式定义（**引擎无关**） | PayPal | spec 不含引擎特有构造 |
| **M2** | 结构校验 + 过程不变量检查 | 既有 + 评审 | 每类错误有独立错误码 + 反例 |
| **M3** | specHash + Activity/Predicate/依赖版本冻结 | 既有 + 评审 | 改动后旧 Run 不受影响 |
| **M4** | **11 个**规范化状态 + 有效转换 | 修正 | 转换有契约测试 |
| **M5** | ActivityAttempt **关联字段**（8 个） | 修正 | 证据本体归已有系统 |
| **M6** | 失败分类可诊断（允许 `UNKNOWN`/`INSUFFICIENT_EVIDENCE`） | Birmingham | 能定位阶段+能力+原因 |
| **M7a** | **Mandatory Authorization**（不可优化） | 评审拆分 | 治理负测全绿 |
| **M7b** | **Optional Quality Verification**（风险自适应） | 评审拆分 | 可按风险开关 |
| **M8a** | 计算状态回退 | 评审拆分 | 纯计算节点可回滚 |
| **M8b** | 幂等重试 | 评审拆分 | 幂等键生效 |
| **M8c** | 补偿动作 | 评审拆分 | 补偿策略可执行 |
| **M8d** | 不可逆副作用（禁止自动重试） | 评审拆分 | 自动化测试证明会拒绝 |
| **M9** | A/B 变体（先离线/Shadow） | PayPal | 两版本并行可比较 |
| **M10** | **Workflow Profiles**（Full/Core/Lite） | **评审新增** | 至少两种 profile 可运行 |
| **M11** | **Profile Invariants & Escalation** | **评审新增** | 裁剪后不变量仍全绿 |
| **M12** | **Incremental Migration & Conformance** | **评审新增** | 可切回旧流程不丢工作 |

---

## 11. 明确不做

| # | 不做 | 理由 |
|---|---|---|
| X1 | Lean4 形式化（首发） | 学习成本 > 首发收益；列 L5 可选层 |
| X2 | 自动生成 workflow | 2026 最热方向，但 v1.0.0 先做「人写 spec」 |
| X3 | 跨宿主 GA 宣称 | 需第二宿主实证 |
| X4 | 替代 claw-gov / claw-eva | 治理与验证权威不是我们的 |
| X5 | 首发实现第二个执行引擎 | spec 引擎无关即可 |
| X6 | **声称「唯一」或「空白」** | **r1 新增：三篇反例已占据相邻位置** |

---

## 12. 我不知道的（诚实声明）

1. **`claw-verify` 无任何信息** — 无仓库、无计划、无定位文档
2. **devclaw v11.9–v11.11 的细节** — 只知道三个非目标去向（EVP / Adversarial Benchmark / Harness Adapter）
3. **新读的三篇论文，我读的是前 5–8 页 + 全文摘要**，不是逐字全文
4. **语料现为 200 篇**（原 197 + 补入 3 篇反例），但其中 191 篇我依赖一份 2026-10-26 的既有导读，**没读原文**

---

## 13. 请第二轮评审回答的 8 个问题

### 13.1 关于 R1（叙事收缩）

**N1.** 我把主张收缩为「可动态裁剪的 workflow 如何保持授权不变量」，并论证三篇反例都**假设流程已存在**。**这个论证成立吗？还是我仍然高估了差异化？**

**N2.** Auditable Agents 的「五维审计能力」是否已经隐含了 profile 的概念？如果是，我的收缩还不彻底。

### 13.2 关于 R3（Profiles）

**N3.** Full/Core/Lite 三分是否够？还是有更适合 devclaw 的分类维度（如按风险等级、按变更规模）？

**N4.** M11 的「风险升级不得回退」是否过严？实践中可能需要降级（如评估后认为风险被高估）。

### 13.3 关于 R8（A/B/C）

**N5.** B 组（直接用 LangGraph）的实现工作量可能很大。**如果不做 B，还有什么办法证明 claw-workflow 的增量价值？**

**N6.** 「可观察的架构收益」我列了 5 个维度，是否漏了关键维度？

### 13.4 关于整体

**N7.** r1 从初版的 9 项能力扩到 **17 项**。**这是不是又回到了「范围过宽」的问题？** 是否应该砍掉一部分？

**N8.** **如果只能保留三项能力做出「可演示的最小闭环」，你会选哪三项？**

---

## 14. 附录：关键契约草案（供评审参考）

```ts
export type ActivityKind = 'agent' | 'tool' | 'function' | 'subworkflow';
export type RouteKind = 'always' | 'condition';

export interface ActivitySpec {
  id: string;
  kind: ActivityKind;
  uses: string;                     // 注册标识；不嵌入可执行代码
  inputSchemaRef?: string;
  outputSchemaRef?: string;
  timeout?: string;
  retryPolicyRef?: string;
  governanceRef?: string;
  acceptanceRef?: string;
  // r1 新增
  recoveryClass: 'computation' | 'idempotent' | 'compensable' | 'irreversible';
}

export interface TransitionSpec {
  from: string;
  to: string;
  route: RouteKind;
  conditionRef?: string;
}

export interface WorkflowSpec {
  schemaVersion: '0.1';
  id: string;
  version: string;
  profile: 'full' | 'core' | 'lite';   // r1 新增
  activities: ActivitySpec[];
  transitions: TransitionSpec[];
  entry: string;
  exit: string[];
  limits?: { maxTransitions?: number; maxRunDuration?: string };
}
```

**Run 状态机（11 个状态）**：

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

---

## 15. 参考的八篇论文（本计划的基础）

| # | 论文 | 在本计划中的作用 |
|---|---|---|
| 1 | `2512.19769` PayPal Declarative DSL | M1 spec 设计的生产级证据；M9 A/B 能力来源 |
| 2 | `2610.17418` Birmingham Failure Taxonomy | M6 失败分类的依据 |
| 3 | `2511.00330` Sherlock | M7b 选择性验证、M8a 计算回退的参考 |
| 4 | `2604.05485` **Auditable Agents** | **R1 反例**；M11 审计不变量的目标函数 |
| 5 | `2603.16586` **Policies on Paths** | **R1 反例**；路径治理的形式化，与 `Transition` 互补 |
| 6 | `2503.18666` **AgentSpec** | **R1 反例**；运行时约束 DSL，与 `WorkflowSpec` 层次不同 |
| 7 | Open Workflow Specification | 标准对照（需评估可复用性） |
| 8 | Agentic Workflow Protocol v1 | 标准对照（成熟度待评估） |

---

**文档结束。**

> **再次提醒**：r1 的所有改动都是对第一轮评审的回应。请验证这些回应是否充分，**而不是默认它们正确**。特别关注 §13 的 N7（范围是否过宽）——我自己也不确定 17 项能力是不是又走回了老路。
