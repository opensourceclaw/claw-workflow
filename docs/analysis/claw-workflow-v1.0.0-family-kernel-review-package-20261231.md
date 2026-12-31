# claw-workflow v1.0.0 新方案：六方联合评审卷（共享）

> ## ⚠️ 重要更正（2026-12-31 17:2x，Friday 评审后补）
>
> **本文 §4 的四份契约是「按想象写的」，已被方案文档 §3.0–3.8 取代。**
>
> 核实家族实际接口后发现：`claw-gov` 的签名是 `checkPermission(action, params?)` 返回 `PermissionResult`（不是本文的 `GovernanceDecision`）；`claw-eva` 已有 owner 契约 `EvaluationResult`，verdict 是四值 `pass/fail/partial/neutral`（不是本文的三值）；`claw-decision` 是 40 行占位无 API；且本文**完全漏了事件流契约**。
>
> **请以 `docs/plans/claw-workflow-v1.0.0-family-kernel-plan-20261231.md` 的 §3.0–3.8 为准。**
>
> 本文 §4 保留作为「错误样本」——它正是「没读接口就写契约」的实物证据。

> **本文是所有六方共用的评审材料。** 各席位另有自己的任务书，说明各自的视角与必须回答的问题。
>
> **请先读本文，再看你的任务书。**

---

## 0. 一句话

**这一轮不是修订 r7，是换掉 r7 的定位框架后重写。**

**r1–r7 的技术发现全部保留（23 项技术债），但定位框架整体作废。**

---

## 1. 为什么重写：我搞错了什么

**r1–r7 共七版、约两万五千字，全部在回答一个问题**：

> 「这个独立开源产品凭什么在市场里活下去？」

**Peter 的原始意图（2026-12-31 16:05）**：

> 我们**不是**要做一个与现有市场上的 AI agentic workflow **竞争的独立项目**，而是从 devclaw 项目自身的需求出发，以及 claw-xxx 整个家族项目体系的规划和建设，**补齐在这个大体系中对于构建 devclaw 这类应用需要支持 ai 驱动 workflow 这个组件的一块短板**，并能够和所有的 claw-xxx 组件形成协同，构建在 openclaw、pi agent 这类 agent runtime 上的一个完整的 agentic ai 应用的架构体系。

**这个表述早就在 `package.json` 里，我七轮从没读过**：

> **"Claw Workflow — the shared trusted-workflow kernel for the Claw family."**

**⇒ 我一直在用「产品经理」的视角写一份「组件工程师」的文档。**

**六方评审也没纠正我——因为他们拿到的输入是我自己写的错误框架。**

---

## 2. 定位：家族 kernel

### 2.1 家族实况（12 组件，2026-12-31 核实）

| 组件 | 版本 | 职责 |
|---|---|---|
| claw-cog | 7.1.0 | 意识层（GNWT） |
| claw-ctx | 6.24.1 | 上下文引擎 |
| claw-decision | 0.1.0 | 决策基础设施 |
| claw-eva | 2.10.0 | 五阶段评估 |
| claw-gov | 7.9.0 | L1–L6 治理管线 |
| claw-graph | 0.17.0 | 系统图存储 |
| claw-mem | 8.0.0 | 三层记忆 |
| claw-obs | 2.7.0 | 可观测性平台 |
| claw-rl | 6.8.3 | 自我改进 |
| claw-rsi | 6.13.2 | 递归自我改进 |
| claw-sec | 2.6.0 | 安全模块 |
| **claw-workflow** | **0.0.0** | **← 唯一还是占位的** |

### 2.2 定位陈述

> **claw-workflow 是 Claw 家族的 workflow kernel：它把「一个任务该走哪些步骤」变成可校验、可裁剪、可审计的对象，并把这四个决定交给家族里已经存在的四个权威——决策、治理、评估、证据——而不是自己重做一遍。**

### 2.3 明确不宣称

- ❌ 不宣称「补齐 Agent Observability 最薄弱的一环」（那是 claw-obs）
- ❌ 不宣称「通用 Agent Framework」（它是 kernel）
- ❌ 不宣称「跨宿主已验证」（除非真有第二宿主）
- ❌ 不引用「44% 阶段履约差距」作为既定事实（未核实）

---

## 3. 架构：三层 + 一条不变量

### 3.1 三层

```
第 1 层：定义（What）
  WorkflowSpec          活动与流转，引擎无关
  WorkflowProfile       selector + disposition + 追加义务
  EffectiveWorkflowPlan 编译产物：content + hash + 义务

第 2 层：控制（How）
  WorkflowRunBinding    运行冻结（不含授权）
  TransitionController  L3 协调，11 状态
  ReconciliationState   双轴：事实（不可变）/ 处置（可推进）

第 3 层：契约（Who）← r1–r7 缺失的一层
  GovernanceRequest     → claw-gov
  EvaluationHandoff     → claw-eva
  EvidenceRef[]         → Ledger
  DecisionAdvice        ← claw-decision
```

### 3.2 一条不变量

> **任何被编译通过的 `EffectiveWorkflowPlan`，其强制义务集合必须是 Spec、Host、Regulatory 三源义务的并集超集；且任何携带强制义务的活动不得被裁剪。**

**三条推论（即三条规则）**：

| # | 规则 |
|---|---|
| **K-1** | `plan.obligations.composite ⊇ spec ∪ host ∪ regulatory` |
| **K-2** | 每个可达活动的 `mandatoryObligationIds ⊆ composite` |
| **K-3** | 任何携带 `mandatoryObligation` 的活动不得被标为 `NOT_APPLICABLE` / `OMITTED_BY_PROFILE`（`REQUIRED` 活动同样） |

**⇒ 这三条如果能被独立测试，kernel 就成立。其他都是支撑。**

### 3.3 与综述分层栈的对应

综述 `2612.03811` 的分层：L0 访问 / L1 任务 / **L2 编排** / **L3 协调** / L4 agent / L5 资源 / **Ω 治理平面（横切）**。

**我们的三层正好填满 L2 + L3，且不侵入 Ω。**

---

## 4. 四份家族契约

### 4.1 → claw-gov：授权请求

```ts
export interface GovernanceRequest {
  // 谁（10 字段 Trusted Execution Context）
  hostRef: string;
  securityDomainRef: string;
  principalRef: string;
  delegationRef?: string;
  runId: string;
  effectivePlanHash: string;
  activityId: string;
  toolRef: string;
  resourceRef: string;
  argumentDigest: string;

  // 为何
  obligationIds: string[];

  // 来源
  provenance: 'host_asserted';
}

export interface GovernanceDecision {
  verdict: 'allow' | 'deny' | 'require_approval';
  policyDecisionRef: string;
  approvalRef?: string;
  expiresAt: string;
}
```

**约束**：kernel 不改写 provenance；`argumentDigest` 必须与实际参数一致（TOCTOU）；过期决策不复用；**不缓存 allow**（缓存=第二套权限系统）。

### 4.2 → claw-eva：评估交接

```ts
export interface EvaluationHandoff {
  runId: string;
  effectivePlanHash: string;

  planned: Array<{ activityId: string; acceptanceRef: string; obligationIds: string[] }>;
  attempts: Array<{
    activityId: string; attemptId: string;
    outcome: ActivityAttemptOutcome;
    evidenceRefs: EvidenceRef[];
  }>;
  unresolved: Array<{
    activityId: string;
    fact: ExternalOperationFact;
    disposition: InvestigationDisposition;
    responsiblePartyRef?: string;
  }>;
  omissions: OmissionRecord[];
}
```

**约束**：`unresolved` 必须与 `attempts` 分开（不得把未决混入失败）；`omissions` 必须完整；kernel 不评价通过与否。

### 4.3 → Ledger：证据引用

```ts
export interface EvidenceRef {
  kind: 'artifact' | 'trace' | 'approval' | 'metric';
  ref: string;      // 必须可被 Ledger 解析
  hash: string;
  correlationId?: string;
}
```

**约束**：kernel 不存证据本体，只存引用；`ref` 不可解析即校验失败；Shadow 写独立命名空间。

### 4.4 ← claw-decision：决策建议

```ts
export interface DecisionAdvice {
  forRunId: string;
  scope: 'profile_selection' | 'risk_escalation';
  recommended: { profileId?: string; riskLevel?: string };
  confidence: number;
  basisRef: string;
  authority: 'ADVISORY_ONLY';   // 不是授权
  expiresAt: string;            // 过期必须重取
}
```

**约束**：`authority` 只能是 `ADVISORY_ONLY`；过期 advice 不得使用；advice 不能影响义务集合。

### 4.5 四份契约的相互关系

```
DecisionAdvice ──建议──→ Profile 选择
                              ↓
                     EffectiveWorkflowPlan（含义务）
                     ↓           ↓            ↓
        GovernanceRequest  EvaluationHandoff  EvidenceRef[]
              ↓                  ↓               ↓
          claw-gov           claw-eva         Ledger
```

**⇒ 四份契约必须从同一份 plan 派生且互相一致。这是 kernel 唯一真正的工作。**

---

## 5. 版本阶梯：7 个版本各回答一个家族问题

### beta.1 — 契约集

**问题**：四份契约形状对不对？

| 内容 |
|---|
| 三层类型定义 + 四份契约类型（TS） |
| 四个**桩实现**（gov / eva / ledger / decision 各一个确定性桩） |
| 规则登记表（唯一事实来源） |
| **只做 10 条规则**：结构 4 + 互斥 3 + 能力 1 + 义务 2（K-1/K-2） |
| TS 工具链 |

**出口**：四份契约集成测试对桩跑通；规则条数机器可复现；每条规则 ≥1 拒绝 + ≥1 通过 fixture

---

### beta.2 — DevClaw 剖面

**问题**：一个 spec 能否派生出 devclaw full 与 lite？

| 内容 |
|---|
| 两个真实剖面（full 9-stage / lite bugfix） |
| **K-3 完整实现**（E11′ + E37） |
| 义务四源合成 |
| **义务→活动适用性映射**（Karen 指出的缺失字段） |
| 风险升级（自动升级可，自动降级不可） |
| 第一个 Profile schema |

**出口**：两剖面从同一 spec 编译通过；**裁掉携带义务的活动 → 拒绝**；升级路径可演示

---

### beta.3 — 影子执行

**问题**：能否真的跑一个 devclaw 子流程，且不碰真实副作用？

| 内容 |
|---|
| LangGraph 适配器（`resume` = 下一个安全点） |
| Mock-only 副作用（只记录意图） |
| Shadow Ledger 命名空间 |
| 治理负测 T1–T5 |
| Shadow 隔离 S1–S6 |

**出口**：真实 bugfix 子流程 shadow 运行完成；**零真实副作用**；报告标注「依据：Mock PEP，生产边界未验证」

---

### rc.1 — 确定性

**问题**：同一份计划，两台机器能否算出同一指纹？

| 内容 |
|---|
| **RFC 8785 JCS**（contentHash 具名标准） |
| content / 审计字段分离 |
| 确定性编译（数组序=语义，键序=hash 层排序） |
| 双轴状态机完整（`CLOSED_UNRESOLVED` 出口 + 重开语义 + E30 拒绝写入） |
| E24 触发器全表 |
| **分母自证**（预注册清单 + 集合表达式） |
| 证据包（Karen §4 的 10 项） |

**出口**：**双机 / 双键序 hash 一致**；盲反例复跑记录；分母输出含集合表达式

---

### rc.2 — 第二宿主

**问题**：换一个宿主，Core 要不要改？

| 内容 |
|---|
| **WorkClaw-like 桩宿主**：完全不同的 selector schema |
| **零 Core 改动验证**（`src/` diff 必须为 0） |

**出口**：第二宿主编译通过 + Core 零改动。**若需改动 → P0-1 未解决，回 beta.2**

**⇒ 这一版是整个定位的关键验证。**

---

### rc.3 — 加固

**问题**：这份契约能否交给别人维护？

| 内容 |
|---|
| 规则维护流程（Vision N-1） |
| 安全切换点定义（Edith K3） |
| 冻结物定义（契约包 + tag） |
| 三层版本兼容矩阵 |
| contentHash 存储位置 |
| 文档全量自洽 |

**出口**：契约包可哈希校验；规则新增流程演练一次；无数字漂移

---

### v1.0.0 — 契约稳定

**问题**：可以冻结了吗？

| 内容 |
|---|
| **不引入任何新东西**，只声明稳定 |
| 两个宿主消费 |
| 维护流程跑过一次 |

**出口**：tag 已打；两宿主消费中；规则变更走完流程

**⇒ v1.0.0 不是「发布」，是「冻结」。**

---

## 6. 从 r7 砍掉 12 项

| # | 砍掉 | 理由 |
|---|---|---|
| 1 | 30 项自评表 | 招来「凭什么叫框架」 |
| 2 | 「42.2% 最薄弱的一环」 | 把自己放进不在的市场 |
| 3 | A/B-lite/C-lite 三组对照 | 竞争语言；改为「四接通 + 第二宿主」 |
| 4 | Go/Pivot/No-Go | 三值不完备；改二值「接通/未接通」 |
| 5 | M9 A/B 变体 | 家族无需求 |
| 6 | M7b 可选质量验证 | 属 claw-eva |
| 7 | W2 纯函数替代启发式 | Friday+Karen：不可实现 |
| 8 | W1 多职责正则 | 降为人工评审 |
| 9 | E18「枚举或有限集合」 | 不可判定；只认 JSON Schema `enum` |
| 10 | 「v1.0.0-GA」 | 最年轻组件不谈 GA |
| 11 | 17 项能力平铺 | 改 7 版本各答一问 |
| 12 | 「独立 Core 增量价值」 | 问题框架错误 |

**没有一项是技术债**——全是叙事、指标、或不属于我们的能力。

---

## 7. 技术债：23 项，全部保留

| # | 债 | 来自 | 关闭于 |
|---|---|---|---|
| 1 | E19d 主语不在类型系统 → 节点级 K-2 | Friday/Karen | beta.1 |
| 2 | 义务→活动适用性映射缺失 | Karen | beta.2 |
| 3 | 「弱化」无定义 → 同 id 逐字段相等 | Friday/Karen | beta.2 |
| 4 | `requiredInvariants: string[]` 类型缺口 | Friday | beta.1 |
| 5 | `OmissionRecord` 未定义 | Friday | beta.1 |
| 6 | 规则登记表缺失、编号三套重叠 | Friday/Karen/Edith | **beta.1** |
| 7 | **E6a 可被「不写 capability」绕过** | **Karen** | beta.1 |
| 8 | E27 需具名标准 → RFC 8785 | Friday/Karen | rc.1 |
| 9 | E30「降级」与不可变冲突 → 拒绝写入 | Friday/Karen | rc.1 |
| 10 | `CLOSED_UNRESOLVED` 无出口/重开/归档 | Friday/Karen | rc.1 |
| 11 | E24「自动」触发器未枚举 | Karen | rc.1 |
| 12 | E36 判定时刻未定义 | Karen | rc.1 |
| 13 | E29「无效路径/非法终点」未定义 | Karen | beta.1 |
| 14 | **分母可被静默操纵** | **Karen** | rc.1 |
| 15 | TS 工具链缺失 | Friday | beta.1 |
| 16 | 冻结物未定义 | Edith | rc.3 |
| 17 | 安全切换点未定义 | Edith | rc.3 |
| 18 | 三层版本兼容矩阵缺失 | Edith | rc.3 |
| 19 | **规则维护者未定** | **Vision** | rc.3 |
| 20 | 第一个 Profile schema 谁写 | Vision | beta.2 |
| 21 | contentHash 存储位置 | Vision | rc.3 |
| 22 | 44% 未核实 | ChatGPT | beta.1（标注） |
| 23 | Reuse/Extend/Build 决策表 | ChatGPT | beta.1 |

---

## 8. 我拒绝的两条外部建议

### 8.1 Vision：PROFILE > INVARIANT

**它提议**：`requiredInvariants` 与 `OMITTED_BY_PROFILE` 冲突时 Profile 赢。

**我拒绝**：那等于说「裁剪可以破坏治理」，而 governance-preserving 是 kernel 的全部承诺。**改为 K-3（不变量赢）。**

**但这是产品决策。若 Peter 裁定 Profile 赢，整个定位要改。**

### 8.2 ChatGPT：应接受「作为标准扩展或 LangGraph 插件」

**在新定位下不适用**：claw-workflow 不是要独立，是要插进家族。**家族接口是它存在的理由，不是任何公开标准。**

**但采纳其下一句**：不发明新标准，只定义家族内部契约。

---

## 9. 与 r7 的差异

| 项 | r7 | 本方案 |
|---|---|---|
| 定位 | 独立开源框架 | **家族 kernel** |
| 架构 | 五层 + 四源 + 三重边界（散落） | **三层 + 一条不变量 + 四份契约（一等公民）** |
| 版本 | G0-A/B/C → G1 → GA | **beta.1–3 → rc.1–3 → v1.0.0** |
| 判据 | Go/Pivot/No-Go | **接通/未接通**（二值） |
| 验证 | A/B-lite/C-lite | **四契约集成 + 第二宿主零改动** |
| 规则 | 36（实际 40+） | **10 条起步** |
| 自评 | 30 项 | **无** |
| 篇幅 | 2551 行 | **608 行** |

---

## 10. 诚实声明

1. **定位错误是我的**，七轮没读 `package.json`
2. **「全球研究共识」我无法支撑**——只有 11 篇，5 篇全文
3. **自理发现率 0%**（七轮），所以「我可能哪里还理解错了」答案是「有几项」
4. **23 项技术债全部来自外部评审**
5. **beta.1 的 10 条规则是我拍的数字**
6. **6.41 分与 15 分只是引用，用方向不用量级**

---

**本文结束。请按你的任务书回答。**
