# claw-workflow 家族 Kernel 计划 v2 — 送审稿

> **致评审者**：这是 v2，**已采纳你上一轮的全部主要建议**。
>
> 上一轮你评审的对象是「v1 家族 kernel 方案（六方评审卷）」。你给出了 7 项架构决策、K-1~K-3 三分解、claw-graph 持久化、claw-obs 一等组件（FAM-007）、F0–F4 阶梯。
>
> **Peter 裁定：第 1 项（K-1~K-3 三分解）与第 2 项（F0–F4 阶梯）全部采纳。** 本文是执行结果，请你复核「我理解得对不对」。
>
> **本文自包含，无需仓库访问。**

---

## 0. 一句话说明本次送审目的

**不是请你重审架构方向**（你已 ACCEPT），**而是请你检查：我把你的建议落实成了什么，有没有走形。**

**特别请你验证三件事**：

1. **K-2（Fulfillment Coverage）我写对了吗**——这是你的原创，我最没把握
2. **六个 Port 的权威边界有没有互相污染**
3. **F 阶梯的每段出口是否真的可验收**（还是我又写成了自证）

---

## 1. v1 → v2 的六项改动

| # | 项 | v1 | v2 |
|---|---|---|---|
| 1 | **不变量** | 一条（携带义务的活动不得裁剪） | **三条（K-1 保持 / K-2 履行覆盖 / K-3 安全变换）** |
| 2 | **Ports** | 四份契约 + 事件流 | **六个 Port（+ GraphPersistence + Observability）** |
| 3 | **持久化** | 无 | **claw-graph SQLite + CAS/Outbox + 双崩溃窗口** |
| 4 | **可观测性** | 附带事件流 | **FAM-007 一等契约 + 两条通道** |
| 5 | **版本阶梯** | beta.1–3 / rc.1–3 / v1.0.0 | **F0–F4 + Stable Gate（DEFER）** |
| 6 | **时间承诺** | 「4–6 周」 | **作废，不设日期** |

---

## 2. K-1 / K-2 / K-3：我落实成了什么

### 2.1 三条规则的定义（v2 原文）

| # | 规则 | 内容 |
|---|---|---|
| **K-1** | **Obligation Preservation**（义务保持） | 有效计划必须保留所有**本次适用**的 Spec / Host / Regulatory 强制义务；Profile **只能增加，不能静默删除或降低**义务 |
| **K-2** | **Fulfillment Coverage**（履行覆盖） | 所有允许的完成路径必须具备**满足每条适用义务的可验证履行方式**。**义务与单个 Activity 不必一一对应**——但「替代履行方式」必须：①明确注册 ②证明满足前置要求 ③可取得验收证据 |
| **K-3** | **Safe Profile Transformation**（安全剖面变换） | 裁剪或改变某活动，**只有在不破坏必需授权、验收、独立验证、证据及风险升级规则时才合法**。无法证明等价或无法处理例外时 **Fail Closed** |

**指导原则（你的原话，我照录）**：

> **Mandatory Obligations Are Invariant; Fulfillment Paths May Vary Under Approved Rules.**

### 2.2 我为什么接受这个分解（自述）

**我原来的立场**：携带义务的活动**不得**裁剪。
**Vision 的立场**：冲突时 PROFILE > INVARIANT。

**你的判断**：我的太死（若活动 A 被裁但义务由等价活动 B 履行，我的规则会错误拒绝）；Vision 的太松（义务变建议）。

**我接受的关键洞察**：

> **义务是承诺；活动只是承诺的一种履行方式。**
>
> 我七轮一直把「义务」和「承载义务的活动」混为一谈。

### 2.3 K-2 的实现机制（这是我需要你验证的部分）

**我在 v2 里写了「替代履行路径」需要三个条件，但没有给出具体的数据结构。以下是我打算在 F1 实现的草案，请判断方向对不对：**

```ts
export interface MandatoryObligation {
  id: string;
  kind: 'authorization_required' | 'minimum_acceptance'
      | 'evidence_continuity' | 'independent_verification';
  basisRef: string;
  source: 'spec' | 'host' | 'regulatory' | 'profile_additional';

  // K-2 新增：履行方式的声明
  fulfillmentPaths?: FulfillmentPath[];
}

export interface FulfillmentPath {
  pathId: string;
  // 哪个活动（或哪组活动）履行这条义务
  fulfilledBy: string[];        // activityId[]
  // 前置要求：这个替代路径成立需要什么
  preconditions: string[];
  // 证据：这条路径能产出什么验收证据
  acceptanceEvidenceKind: 'artifact' | 'trace' | 'approval' | 'metric';
  // 谁批准了这个替代方案（K-3 的 Fail Closed 依据）
  approvedBy?: string;
  approvalRef?: string;
}
```

**静态检查（K-2 的可测形式，我的草案）**：

```
对每条 applicable obligation o：
  ∃ 至少一条 FulfillmentPath p ∈ o.fulfillmentPaths 满足：
    ① p.fulfilledBy ⊆ 有效计划的活动集
    ② p.preconditions 全部在编译期可判定为满足
    ③ p.acceptanceEvidenceKind ∈ 合法证据类型
    ④ 若 p 不是「原始指定路径」，则 p.approvedBy 必须存在（K-3 要求）
  否则 ERROR（Fail Closed）
```

**⚠️ 我需要你判断的三个点**：

1. **「前置要求」（`preconditions`）怎么表达才可判定？** 我现在留成 `string[]`，这等于没定义。是应该用谓词 DSL？还是引用宿主提供的检查器？
2. **「原始指定路径」如何区分？** 是 spec 里声明的默认活动？还是没有 `approvedBy` 的那条？
3. **多路径之间的关系**：如果两条路径都能满足义务，是「任一条即可」（OR）还是「都要满足」（AND）？我倾向 OR，但没写。

### 2.4 「静态检查的边界」（你在原文里的提醒，我照录进方案）

> 静态检查只能证明**所建模条件下**的计划路径性质；真实结果是否达到验收、工具是否越权、证据是否真实，仍需运行时的宿主 PEP 和评估/验证系统。

**⇒ 我在 v2 §2.3b 里明确写了：K-2 的「可验证履行方式」是**编译期证明 + 运行期证据**两段，不是纯静态。

---

## 3. 六个 Port：我的落实

### 3.1 Port 与权威边界

| Port | 主责组件 | kernel 只能做什么 | 明确禁止 |
|---|---|---|---|
| **DecisionPort** | claw-decision | 给合法候选、采纳/拒绝建议、处理弃权与过期 | 把建议当许可；以置信度取代治理规则 |
| **GovernancePort** | **宿主 PEP** + claw-gov | 发起检查、处理审批/失效、保留引用 | 自己颁发权限；跳过实际工具边界 |
| **EvaluationPort** | claw-eva | 传递计划/尝试/遗漏/未决与证据引用 | 自行宣布任务合格 |
| **EvidencePort** | Ledger / 宿主 | 关联引用 | 做第二写入者 |
| **GraphPersistencePort** | claw-graph | 持久状态/谱系、查询、恢复投影 | 未验证 CAS/恢复即宣称等价 Durable Engine |
| **ObservabilityPort** | **claw-obs** | 记录生命周期遥测与关联 | 混用审计事实、评估和遥测 |

### 3.2 GraphPersistencePort（你的定义，我照录）

```ts
interface WorkflowPersistencePort {
  loadRun(runId: string): Promise<WorkflowRunSnapshot>;

  commitTransition(input: {
    runId: string;
    expectedRevision: number;            // CAS
    nextState: WorkflowRunState;
    events: WorkflowDomainEvent[];
    pendingCommands: WorkflowCommand[];  // Outbox，同事务
  }): Promise<{ revision: number }>;

  listPendingCommands(runId: string): Promise<WorkflowCommand[]>;
  recordAttemptResult(result: ActivityAttemptResult): Promise<void>;
}
```

**我加的三条约束（请判断是否过度或不足）**：

| # | 约束 | 理由 |
|---|---|---|
| GP-1 | `commitTransition` 必须在**单事务**内同时写状态、事件、待命令 | 否则「状态已提交但命令丢失」或反之 |
| GP-2 | `expectedRevision` 必须 CAS，冲突即拒绝 | 防并发覆盖 |
| GP-3 | 恢复时必须先 `listPendingCommands` 重放，再决定下一步 | 「持久化 ≠ 可靠执行」的唯一补救 |

**⚠️ 我的疑问**：**GP-3 的「重放」如果遇到未知结果（UNKNOWN）怎么办？** 是停止重放转人工，还是继续？我倾向停止并升级，但没有依据。

### 3.3 ObservabilityPort（FAM-007）

**你给的 `WorkflowTelemetryEvent` 我照录**，包括 `traceId/spanId/parentSpanId`、`securityDomainRef`（注明「避免泄漏敏感标识」）、`evidenceRefs`（引用非本体）。

**你给的两条张力约束（我原样保留，且认为是关键）**：

| # | 约束 |
|---|---|
| **OB-1** | 遥测后端临时故障**不能**令不相关的普通任务永久阻塞 |
| **OB-2** | **但也不能因此吞掉安全关键、必须持久审计的事件**——仍须通过可靠审计/Outbox 通道保存，并具备补发与告警策略 |

**⚠️ 我的疑问**：**OB-1 与 OB-2 的边界如何判定？** 什么算「安全关键、必须持久审计的事件」？我打算定义为「`governance.denied` / `obligation.violated` / `activity.waiting_reconciliation` 三类走可靠通道，其余走尽力而为通道」——**这个划分对吗？**

---

## 4. F0–F4 阶梯：我的落实

| 阶段 | 回答什么 | 出口（我认为可验收的形态） |
|---|---|---|
| **F0 Contract Baseline** | 现状到底是什么 | 组件现状矩阵 + 权威数据责任表 + **未核实项显式标注** |
| **F1 Kernel MVP** | 三条不变量能不能编译 | Full/Lite 编译 + 非法裁剪拒绝 + **替代履行路径正负例** + hash 确定性 |
| **F2 Graph Persistence Spike** | SQLite 能否当持久化底座 | **六个负测**：重启恢复 / CAS 冲突 / 执行前崩溃 / 执行后崩溃 / 重复投递 / 未知结果核对 |
| **F3 DevClaw Integrated Shadow** | 真实子流程能跑通且零副作用 | 零真实副作用（**外部观察者证据**）+ Mock/真实边界清晰 + **Trace 跨组件关联** + 无 Ledger 污染 |
| **F4 Family Reuse** | 换真实宿主要不要改 Core | `src/{types,compile,validate}/` 零 diff + **至少一个真实消费者** + 干净安装 |
| **Stable Gate** | 可以冻结了吗 | 真实宿主持续消费 + 明确支持矩阵 + 无未关闭 P0 + **发布标识与实际成熟度一致** |

### 4.1 我采纳的三条限制（你的原话）

1. **不预先承诺 4–6 周或其他固定 GA 日期** → **我七轮重复的「4–6 周」已作废**
2. **对测试过的「WorkClaw-like 桩」，只允许宣称领域契约兼容性** → F4 要求真实消费者，我原计划的「自己写桩」被否
3. **公开八仓 ≠ 家族只有八个组件；规划版本 ≠ 已上线事实** → F0 必须三层标注

### 4.2 F0 的现状矩阵（我正在做，尚无完整结果）

**已核实的（2026-12-31 本地仓库）**：

| 组件 | 版本 | 证据 |
|---|---|---|
| claw-cog | 7.1.0 | package.json |
| claw-ctx | 6.24.1 | package.json |
| claw-decision | 0.1.0 | package.json，**40 行占位，无 API** |
| claw-eva | 2.10.0 | package.json + `evaluation-contract.md`（owner 契约） |
| claw-gov | 7.9.0 | package.json + `checkPermission(action, params?)` 实测 |
| claw-graph | 0.17.0 | package.json |
| claw-mem | 8.0.0 | package.json |
| claw-obs | 2.7.0 | package.json（**API 尚未读完**） |
| claw-rl | 6.8.3 | package.json |
| claw-rsi | 6.13.2 | package.json |
| claw-sec | 2.6.0 | package.json |
| claw-workflow | 0.0.0 | package.json，**39 行 CommonJS 占位** |

**⚠️ 我发现的差异**：你的报告说 claw-mem 组织页版本是 **v8.0.1**，本地是 **8.0.0**。这可能是未推送的本地提交或组织页更新——**F0 要记录这种差异**。

---

## 5. 我仍未做的事（F0 的剩余工作）

| # | 项 | 为什么没做 |
|---|---|---|
| 1 | **claw-obs 真实 API** | 刚开始读（`src/` 有 alerting/metrics/obs/process 四个目录），尚未完成 |
| 2 | **DevClaw 当前流程状态** | 「44%」必须重新统计，尚未开始 |
| 3 | **claw-graph 持久化实现细节** | 只读了 README 摘要（你提供的），未读代码 |
| 4 | **权威数据责任表** | 未起草 |
| 5 | **可运行 Contract Fixtures** | 未开始 |

---

## 6. 请你评审的具体问题

### Q1. K-2 的数据结构方向对吗

见 §2.3 的三个疑问：`preconditions` 怎么表达才可判定、「原始指定路径」如何区分、多路径是 OR 还是 AND。

**这是我最没把握的部分。** 如果方向错了，F1 的工作量估算会差一个量级。

### Q2. K-2 会不会导致「证明负担过重」

**你的规则要求「替代履行路径必须证明满足前置要求」。**

**我的担心**：如果每个要用替代路径的义务都要写一份证明，Profile 的作者会倾向于**不做替代**，直接用原始活动——**那 K-2 就成了摆设（等于回到我的「禁止裁剪」）。**

**这个担心成立吗？如果成立，有没有更轻的证明形式？**

### Q3. 六个 Port 是否有遗漏或多余

**你没提 `claw-ctx` / `claw-mem` / `claw-cog` / `claw-sec` 作为 Port**，只把它们列为「可选辅助」。

**我判断这是对的**（它们不是 Run 的必需依赖）。**但你上一轮说 `claw-obs` 是「必不可少的一等组件」——为什么 obs 是必需，而 ctx/mem 不是？**

### Q4. F 阶梯的出口是否真的可验收

**我特别担心 F3 的「零真实副作用」**：我在 v2 里写「外部观察者证据（devclaw 审计流里无非 mock 工具调用）」。

**这个证据够吗？还是仍然是我自己证明自己？**

### Q5. F4 的「真实消费者」在当前没有第二宿主的情况下怎么办

**现实是：家族里只有 devclaw 一个真实应用。**

**⇒ 如果 F4 要求「至少一个真实非 DevClaw 消费方」，而这样的消费方不存在，F4 就永远无法通过。**

**应该怎么办？**
- 推迟 F4 到真的出现第二应用？
- 降低 F4 到「契约兼容性」并明确标注？
- 还是先用 OpenClaw 本身作为一个「非 DevClaw 宿主」（因为 OpenClaw 是 runtime，不是应用）？

### Q6. 我是不是又在「写文档代替做实验」

**这是我七轮的病**：r1–r7 共两万五千行文档，从未核查过现状。

**现在 v2 又是 1170 行文档。**

**请直接判断：这份 v2 是否又犯了同样的病？** 如果是，应该砍到什么程度再开始动手？

---

## 7. 我接受的家族级 ADR（你列的 7 条）

| ADR | 名称 |
|---|---|
| FAM-001 | Claw Family Composable Agentic Infrastructure |
| FAM-002 | Embedded Workflow Kernel |
| FAM-003 | Shared System Graph & Persistence |
| FAM-004 | Contract Ownership & Compatibility |
| FAM-005 | Trusted Execution & Evidence |
| FAM-006 | Evidence-Driven Self-Improvement |
| **FAM-007** | **Unified Workflow Observability Contract** |

**这些是家族 ADR，不是 claw-workflow 的。** 我的计划里只记录，不自作主张。

---

## 8. 我接受的六个「不得批准生产迁移」条件

1. 可通过非受控工具旁路绕过必需授权
2. 未知副作用能自动重复执行
3. 迁移前后存在两个竞争的状态权威
4. 审计/证据假写成功
5. Shadow 能触发真实副作用
6. Graph 故障时继续派发无法可靠恢复的受保护操作

---

## 9. 诚实声明

1. **K-1~K-3 是你的，不是我的**——我七轮的「禁止裁剪」是错的抽象层级
2. **两个 Port 是我漏的**——Graph 持久化与 Obs 契约
3. **F0 是我七轮从没做过的事**（核查现状）
4. **「4–6 周」已作废**——我重复了七次未验证的估算
5. **K-2 的具体数据结构我还没设计好**——§2.3 是草案
6. **claw-obs 的 API 我只读到目录结构，没读完**
7. **v2 是 1170 行，超过我自定的 900 行目标**

---

## 10. 四个候选结局（上一轮 Karen 提出的判据不完整问题）

**上一轮 Karen 指出**：我的 Go/Pivot/No-Go 三判据互斥且不完备——打平时两个判据同时咬合。

**这一轮我改用二值**：

| 结局 | 判据 |
|---|---|
| **接通** | F1/F2/F3 出口全部通过 |
| **未接通** | 任一出口失败 |

**但没有「Pivot」的出口**——如果最终发现只对 devclaw 有用，怎么办？

**请判断：是否需要保留一个 Pivot 出口（收缩为 devclaw SDK）？还是「家族 kernel」的定位下 Pivot 不成立？**

---

**文档结束。**

> **最想请你回答的是 Q1、Q2、Q6。**
>
> **Q1 关系到 F1 能不能实现；Q2 关系到 K-2 会不会变成摆设；Q6 关系到我会不会第八次犯同一个病。**
