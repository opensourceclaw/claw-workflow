# claw-workflow 家族 Kernel 计划 v2

**Date**: 2026-12-31
**Status**: **v2 — 采纳 ChatGPT 的 K-1~K-3 三分解与 F0–F4 阶梯（Peter 裁定 2026-12-31 17:24）**
**版本阶梯**: beta.1 → beta.2 → beta.3 → rc.1 → rc.2 → rc.3 → v1.0.0
**前序**: r1–r7（技术发现全部保留，定位框架全部作废）

---

## 0. 这份文档为什么重写

**r1–r7 共七版、约两万五千字，全部建立在一个错误的框架上。**

我一直在回答「这个独立开源产品凭什么在市场里活下去」。

**Peter 的原始意图（2026-12-31 16:05）**：

> 我们**不是**要做一个与现有市场上的 AI agentic workflow **竞争的独立项目**，而是从 devclaw 项目自身的需求出发，以及 claw-xxx 整个家族项目体系的规划和建设，**补齐在这个大体系中对于构建 devclaw 这类应用需要支持 ai 驱动 workflow 这个组件的一块短板**，并能够和所有的 claw-xxx 组件形成协同，构建在 openclaw、pi agent 这类 agent runtime 上的一个完整的 agentic ai 应用的架构体系。

**这个表述早就在 `package.json` 里，我七轮从没读过**：

> **"Claw Workflow — the shared trusted-workflow kernel for the Claw family. Planning stage: documentation only; delivery shape not yet decided."**

---

## 1. 定位：家族 kernel，不是独立产品

### 1.1 事实基线

**claw 家族 12 个组件的实况（2026-12-31 核实）**：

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

**⇒ 它是家族里唯一缺件。** 最年轻的架构组件不配谈 GA，但必须谈**能不能插进去**。

### 1.2 定位陈述（一句话）

> **claw-workflow 是 Claw 家族的 workflow kernel：它把「一个任务该走哪些步骤」变成可校验、可裁剪、可审计的对象，并把这四个决定交给家族里已经存在的四个权威——决策、治理、评估、证据——而不是自己重做一遍。**

### 1.3 与 r1–r7 定位的对比

| 项 | r1–r7（错） | 本方案（对） |
|---|---|---|
| 比较对象 | LangGraph / 32 框架 / 陌生使用者 | **claw-gov / claw-eva / claw-decision / Ledger** |
| 成功判据 | 「为何选它而不是 LangGraph」 | **「能否与四组件组合成一套架构」** |
| 30 项自评 | 有意义的定位工具 | **无关，已删除** |
| 开源社区 | 待验证的可行项 | **不是目标** |
| GA 语义 | 发布 | **冻结** |

### 1.4 明确不宣称

- ❌ 不宣称「补齐 Agent Observability 最薄弱的一环」（那是 claw-obs）
- ❌ 不宣称「通用 Agent Framework」（它是 kernel）
- ❌ 不宣称「跨宿主已验证」（除非真的有第二个宿主）
- ❌ 不引用「44% 阶段履约差距」作为既定事实（该数字未经核实，见 §7）

---

## 2. 架构：三层 + 一条不变量

### 2.1 为什么是三层

**r7 的五层状态 + 四源义务 + 三重边界是对的，但它把「与家族的契约」散落在各节里，没有作为一等公民。**

**在新的定位下，kernel 的形态由它的接口决定，不由它的内部丰富度决定。**

### 2.2 三层

```
┌─ 第 1 层：定义（What）────────────────────────────────┐
│  WorkflowSpec          活动与流转，引擎无关              │
│  WorkflowProfile       selector + disposition + 追加义务 │
│  EffectiveWorkflowPlan 编译产物：content + hash + 义务   │
└────────────────────────────────────────────────────────┘
                        ↓ 编译
┌─ 第 2 层：控制（How）─────────────────────────────────┐
│  WorkflowRunBinding    运行冻结（不含授权）              │
│  TransitionController  L3 协调，11 状态                  │
│  ReconciliationState   双轴：事实（不可变） / 处置（可推进）│
└────────────────────────────────────────────────────────┘
                        ↓ 求值
┌─ 第 3 层：契约（Who）—— r1–r7 缺失的一层 ────────────────┐
│  GovernanceRequest     → claw-gov     （授权请求）        │
│  EvaluationHandoff     → claw-eva     （评估交接）        │
│  EvidenceRef[]         → Ledger       （证据引用）        │
│  DecisionAdvice        ← claw-decision（决策建议，只读）  │
└────────────────────────────────────────────────────────┘
```

### 2.2b 11 状态全集（FT-4：Karen 指出只出现一次计数，从未枚举）

```ts
export type WorkflowRunStatus =
  | 'CREATED'            // 已创建，未校验
  | 'VALIDATED'          // 静态校验通过
  | 'READY'              // 可开始
  | 'RUNNING'            // 执行中
  | 'WAITING_INPUT'      // 等人输入
  | 'WAITING_APPROVAL'   // 等审批（G-5 的落点）
  | 'WAITING_RECONCILIATION' // 结果未知，核对中
  | 'RETRY_PENDING'      // 待重试（仅 idempotent_auto）
  | 'SUCCEEDED'          // 成功终态
  | 'FAILED'             // 失败终态
  | 'CANCELLED'          // 取消终态
  | 'REJECTED';          // 校验拒绝终态
```

**注：上表共 12 个值，不是 11。** r7 时代说「11 状态」但从未列出；补列时发现真实需要 12 个（`WAITING_RECONCILIATION` 与 `REJECTED` 都是后来加的）。**⇒ 以本表为准，凡引用「11 状态」处应读作「本表」。**

### 2.3 三条不变量（ChatGPT 裁决，Peter 采纳）

**原方案只有「一条不变量」，ChatGPT 判为过严**：

> 原家族方案 K-3 写作「任何携带强制义务的活动不得裁剪」。**该规则简单但过严，可能阻止另一条等价且获准的履行路径。**

**⇒ 拆为三条**：

| # | 规则 | 内容 |
|---|---|---|
| **K-1** | **Obligation Preservation**（义务保持） | 有效计划必须保留所有**本次适用**的 Spec / Host / Regulatory 强制义务；Profile **只能增加，不能静默删除或降低**义务 |
| **K-2** | **Fulfillment Coverage**（履行覆盖） | 所有允许的完成路径必须具备**满足每条适用义务的可验证履行方式**。**义务与单个 Activity 不必一一对应**——但「替代履行方式」必须：①明确注册 ②证明满足前置要求 ③可取得验收证据 |
| **K-3** | **Safe Profile Transformation**（安全剖面变换） | 裁剪或改变某活动，**只有在不破坏必需授权、验收、独立验证、证据及风险升级规则时才合法**。无法证明等价或无法处理例外时 **Fail Closed** |

> **Mandatory Obligations Are Invariant; Fulfillment Paths May Vary Under Approved Rules.**

### 2.3a 为什么这个分解比两端主张都好

**我原来的立场（r7 + 本方案 v1）**：携带义务的活动**不得**裁剪。
**Vision 的立场**：冲突时 PROFILE > INVARIANT。

| 方案 | 问题 |
|---|---|
| 我的（禁止裁剪） | **太死**——若活动 A 被裁，但它的义务通过等价活动 B 满足，我的规则会错误拒绝 |
| Vision 的（Profile 赢） | **太松**——义务变成建议，governance-preserving 成为空话 |
| **ChatGPT 的（三分）** | **保护的是「义务」，不是「活动」**——这是正确的抽象层级 |

**⇒ 关键洞察：我一直把「义务」和「承载义务的活动」混为一谈。**

**义务是承诺；活动只是承诺的一种履行方式。**

### 2.3b 代价（必须承认）

**比「禁止裁剪」复杂，而且复杂不少**：

| 新增要求 | 说明 |
|---|---|
| **替代履行路径注册表** | 必须能声明「活动 B 可替代活动 A 履行义务 X」 |
| **编译期等价证明** | 要验证替代路径满足相同前置条件 |
| **运行期证据要求** | 替代路径必须产出可验收的证据 |
| **Fail Closed 默认** | 证明不出来就拒绝，不能宽容 |

**⇒ 这部分工作量加在 F1（Kernel MVP），不是 beta.1。**

**ChatGPT 也承认静态检查的边界**：

> 静态检查只能证明**所建模条件下**的计划路径性质；真实结果是否达到验收、工具是否越权、证据是否真实，仍需运行时的宿主 PEP 和评估/验证系统。

### 2.3c 「一条不变量」是修辞（Karen 的批评，保留）

**Karen 的实测**：kernel 对家族的实际承诺是 **3 + 23 契约约束 + 26 项债 = 52 项**。

> 「三条可测则 kernel 成立」是**假命题**。G-4/G-5、E-1、L-3、V-1 都是安全承诺，**没有一条能从义务不变量推出**。
>
> 把 52 项承诺说成「一条不变量」，和把 36 条规则说成「25 条」是**同一种病，只是反向的**。

| 层 | 项数 | 作用 |
|---|---|---|
| **核心不变量** | 3（K-1/K-2/K-3） | **存在理由** |
| **契约约束** | 23 | **对接正确性** |
| **技术债** | 26 | **可交付性** |
| **合计** | **52** | **验收面** |

**⇒ 不变量是卖点，不是验收面。**


## 3. 家族契约：先学现有模式，再定义自己的

### 3.0 ⚠️ 本节是修正稿（我原来写错了）

**我原先在本节定义了四份契约并假设跨仓库 import。读完家族实况后，发现三个错误：**

| # | 我写的 | 家族实况 |
|---|---|---|
| 1 | 四份契约通过 import 共享 | **`never via a cross-repo dependency`**——cog 和 rl 都是在 `src/contract/` 下 **vendored copy + drift lock** |
| 2 | `EvaluationHandoff` 自定义 verdict（`pass`/`fail`/`inconclusive`） | **`claw-eva` 已有 `EvaluationResult`**：`CanonicalVerdict = "pass" \| "fail" \| "partial" \| "neutral"`（四值），且是**家族 E 层契约的 owner** |
| 3 | 假设 `claw-decision` 有 API 可对接 | **它是 40 行占位**，注释写着 `bootstrap-scaffolded-not-implemented`，**没有任何 API** |

**⇒ 所以我原写的「四份契约」是猜的。**

### 3.1 家族已有的契约实践（必须遵循）

**`claw-eva/docs/evaluation-contract.md` 的姿态**：

> Owner: **claw-eva**（Peter 裁定 `5ae4761` — **no standalone claw-contracts repo**）
> Source of truth: `src/eva/evaluation_result.ts` + `schemas/evaluation-result.schema.json`
> Consumers (claw-rl, claw-cog) adopt via **vendored copies + drift locks** — **never via a cross-repo dependency**

**实况核实**：

| 组件 | 是否有 vendored 副本 |
|---|---|
| `claw-eva` | ✅ `src/eva/evaluation_result.ts`（源头） |
| `claw-cog` | ✅ `src/contract/evaluation_result.ts` |
| `claw-rl` | ✅ `src/contract/evaluation_result.ts` |

**⇒ 家族模式：`src/contract/` + 逐字复制 + 版本常量漂移锁（`EVALUATION_RESULT_SCHEMA_VERSION`）。**

**⇒ claw-workflow 必须用同一模式，不得发明跨仓库依赖。**

### 3.2 三个真实的对接面（不是四个）

**读完实况后，真实的情况是：**

| 对端 | 状态 | 我们能做什么 |
|---|---|---|
| **claw-gov** | ✅ 有实现（7.9.0），有 `checkPermission` / `evaluatePolicy` | **适配现有签名，不发明新接口** |
| **claw-eva** | ✅ 有家族契约 `EvaluationResult`（owner） | **vendored 消费，不重新定义** |
| **Ledger** | 家族无统一 Ledger 仓库 | **只定义 `EvidenceRef` 引用形状，不假设存储** |
| **claw-decision** | ❌ **40 行占位，无 API** | **只能定义「未来对接的形状」，且必须标注为**待实现 |

**⇒ 所以我说的「四份契约」里，只有两份是能真正对接的；一份是引用形状；一份是面向未来的预留。**

### 3.3 → claw-gov：适配现有签名

**它实际提供的**（`src/capability/types.ts`）：

```ts
interface IGovernanceCapability {
  evaluatePolicy(action: { type: string; target?: string; parameters?: Record<string, unknown> }): Promise<GovernanceResult>;
  checkPermission(action: string, params?: Record<string, unknown>): Promise<PermissionResult>;
  logAudit(entries: AuditRecord[]): Promise<AuditResult>;
}

interface PermissionResult {
  allowed: boolean;
  action: string;
  reason?: string;
  riskLevel?: string;
  requiresApproval?: boolean;
  violations?: string[];
}
```

**⇒ 我不定义新接口。我做的是一份「如何把 kernel 的上下文塞进 `params`」的映射规范：**

```ts
// kernel 侧：把 GovernanceRequest 压成 gov 接受的 (action, params)
export interface GovernanceCall {
  // gov.checkPermission 的第一个参数
  action: string;   // 规范：`workflow:${activityId}:${toolRef}`

  // gov.checkPermission 的第二个参数（承载 kernel 的上下文）
  params: {
    // 必填（kernel 保证不为空）
    hostRef: string;
    securityDomainRef: string;
    principalRef: string;
    runId: string;
    effectivePlanHash: string;
    activityId: string;
    toolRef: string;
    resourceRef: string;
    argumentDigest: string;
    obligationIds: string[];
    provenance: 'host_asserted';

    // 可选
    delegationRef?: string;
  };
}
```

**契约约束（kernel 侧，可测）**：

| # | 约束 |
|---|---|
| G-1 | `params` 的九个必填字段**不得缺**（缺即为 kernel 错误，非 gov 错误） |
| G-2 | `provenance` 必须 `host_asserted`；kernel 不得改写宿主提供的值 |
| G-3 | `action` 的构造规则固定（`workflow:${activityId}:${toolRef}`），可测 |
| G-4 | `PermissionResult.allowed === false` 时，kernel **不得重试**；`violations` 必须进 `WorkflowViolationEvent` |
| G-5 | `requiresApproval === true` 时，转入 `WAITING_APPROVAL`，**不得自动放行** |
| G-6 | kernel **不缓存** `allowed === true` 的决策 |

**⇒ 这是适配，不是发明。gov 一行代码不用改。**

### 3.4 ← claw-eva：vendored 消费，不重新定义

**它已有**（`src/eva/evaluation_result.ts`，owner：eva）：

```ts
export type CanonicalVerdict = "pass" | "fail" | "partial" | "neutral";

export interface EvaluationResult {
  schemaVersion: "1.0.0";
  source: "eva" | "rl" | "cog";
  verdict: CanonicalVerdict;
  sourceVerdict?: string;
  score?: number;
  confidence?: number;
  sampleSize?: number;
  attribution?: { category?: string; reason?: string };
  evidenceRef?: string;
  native: Record<string, unknown>;
}
```

**⇒ claw-workflow 应该：**

1. **vendored 一份到 `src/contract/evaluation_result.ts`**（逐字复制，零 import）
2. **drift lock**：测试断言 `EVALUATION_RESULT_SCHEMA_VERSION` 与 eva 一致
3. **提供 mapper**：把 kernel 的 `ActivityAttemptOutcome` 映射成 `EvaluationResult`

**mapper 的形状（这是唯一属于我们的部分）**：

```ts
// kernel → eva 契约
export function toEvaluationResult(
  attempt: ActivityAttempt,
  opts: { score?: number; attribution?: { category?: string; reason?: string } }
): EvaluationResult {
  const verdict: CanonicalVerdict =
    attempt.outcome.kind === 'succeeded' ? 'pass'
    : attempt.outcome.kind === 'failed'  ? 'fail'
    : 'neutral';   // unknown_outcome 是「无信号」，不是失败

  return {
    schemaVersion: EVALUATION_RESULT_SCHEMA_VERSION,
    // ⚠️ FT-6 / Edith 红线段：kernel 不得填 'eva'（那是冒充 eva 签发）
    source: 'workflow',     // 新增的 source 值，声明「这是 kernel 的翻译，不是 eva 的判定」
    verdict,
    sourceVerdict: attempt.outcome.kind,
    score: opts.score,
    attribution: opts.attribution,
    evidenceRef: attempt.evidenceRefs[0]?.ref,
    native: { attempt },
  };
}
```

**关键点**：

| # | 约束 |
|---|---|
| E-1 | **`unknown_outcome` 映射为 `neutral`（无信号），不是 `fail`**——与 eva 契约的 `partial` vs `neutral` 区分一致 |
| E-2 | kernel 只提供 mapper，产出标 `source: 'workflow'`（**不得标 eva**）；`EvaluationResult` 的权威签发只在 eva 侧 |
| E-3 | `native` 必须无损保留 attempt（`input ⊆ native`，深相等） |
| E-4 | mapper 必须**纯函数**（无 I/O、无时钟、无随机）——eva 契约明确要求 |

**⇒ 我们不定义 verdict 语义，我们只把 kernel 的事实翻译成 eva 的语言。**

### 3.5 → Ledger：只定义引用形状

**家族没有统一的 Ledger 仓库。**

**⇒ 我们只能定义「引用必须长什么样」，不能假设存储在哪里。**

```ts
export interface EvidenceRef {
  kind: 'artifact' | 'trace' | 'approval' | 'metric';
  ref: string;            // 可解析的标识；解析器由宿主提供
  hash: string;           // 引用内容的 sha256
  correlationId?: string; // 供 claw-graph 做谱系关联
}
```

**约束**：

| # | 约束 |
|---|---|
| L-1 | kernel **不存储**证据本体 |
| L-2 | `ref` 必须能被宿主解析器解析（E19c）；**不可解析即校验失败** |
| L-3 | Shadow 模式必须使用独立命名空间前缀（`shadow:`），不指向权威 Ledger |
| L-4 | **我们不定义 Ledger 的 API**——它是宿主的 |

### 3.6 ← claw-decision：只能定义「未来对接的形状」

**它是 40 行占位，没有任何 API。**

**⇒ 我不能「对接」，只能定义一份预留契约，并明确标注：**

```ts
/**
 * ⚠️ 预留契约：claw-decision 当前是 40 行占位（bootstrap-scaffolded-not-implemented）。
 * 本类型定义的是「当 decision 有实现时，它应该给我们什么」。
 * 在 decision 实现之前，kernel 必须能在**没有 advice** 的情况下工作。
 */
export interface DecisionAdvice {
  forRunId: string;
  scope: 'profile_selection' | 'risk_escalation';
  recommended: { profileId?: string; riskLevel?: string };
  confidence: number;
  basisRef: string;
  authority: 'ADVISORY_ONLY';
  expiresAt: string;
}
```

**约束**：

| # | 约束 |
|---|---|
| D-1 | **kernel 必须在无 advice 时可用**：`WorkflowSpec.defaultProfileId` 必填（**由 spec 显式声明**，不由 kernel 猜「最保守」——该词无全序定义） |
| D-2 | `authority` 只能是 `ADVISORY_ONLY` |
| D-3 | 过期 advice 不得使用 |
| D-4 | advice 不能影响义务集合 |
| D-5 | **decision 未实现期间，此契约标记为 `provisional`**，不得写入 v1.0.0 冻结包 |

**⇒ 这是本方案唯一诚实的写法：承认它现在对接不了。**

### 3.7 事件流契约（第五份，我原方案漏掉的）

**claw-obs 需要遥测，claw-graph 需要谱系。它们不读 kernel 的返回值，读事件流。**

```ts
export interface WorkflowEvent {
  kind:
    | 'run.started' | 'run.completed' | 'run.failed'
    | 'activity.entered' | 'activity.exited'
    | 'transition.taken'
    | 'obligation.violated'
    | 'reconciliation.opened' | 'reconciliation.closed'
    | 'profile.escalated';
  runId: string;
  effectivePlanHash: string;
  at: string;                    // ISO 8601，UTC
  payload: Record<string, unknown>;
}
```

**约束**：

| # | 约束 |
|---|---|
| V-1 | 事件是**只追加之流**，不可改不可删 |
| V-2 | 消费方（obs / graph）**不得回写** kernel |
| V-3 | `obligation.violated` 必须带 `obligationId` 与 `evidenceRef` |
| V-4 | 事件流不进 contentHash（它是运行时产物，不是计划内容） |

**⇒ 这份契约我原方案完全漏了，而它是家族协同最直接的一条。**

### 3.8 修正后的对接面总表

| # | 对端 | 关系 | 我们的角色 | 可否写进 v1.0.0 冻结 |
|---|---|---|---|---|
| 1 | **claw-gov** | 适配现有签名 | 构造 `action` + `params` | ✅ 可以 |
| 2 | **claw-eva** | vendored + drift lock | 提供 mapper | ✅ 可以 |
| 3 | **Ledger** | 只定义引用形状 | 产出 `EvidenceRef` | ✅ 可以 |
| 4 | **claw-obs / claw-graph** | 事件流 | 发 `WorkflowEvent` | ✅ 可以 |
| 5 | **claw-decision** | ❌ 它还没实现 | 预留 + 可降级 | ❌ **标记 provisional** |

**⇒ 所以是「四份可冻结契约 + 一份预留契约」，不是「四份契约」。**

---



---

### 3.9 三个被漏掉的 Port（ChatGPT 指出，已采纳）

**我的 v1 只写了「四份契约 + 事件流」。ChatGPT 指出家族需要六个 Port，我漏了两个。**

| Port | 主责 | 我的 v1 状态 |
|---|---|---|
| DecisionPort | claw-decision | ✅ 有（provisional） |
| GovernancePort | claw-gov + Host PEP | ✅ 有 |
| EvaluationPort | claw-eva | ✅ 有（vendored + mapper） |
| EvidencePort | Ledger / 宿主 | ✅ 有（EvidenceRef） |
| **GraphPersistencePort** | **claw-graph** | ❌ **完全遗漏** |
| **ObservabilityPort** | **claw-obs** | ❌ **只写了个事件流，没当契约** |

#### 3.9.1 GraphPersistencePort（claw-graph）

**关键事实（ChatGPT 核实 claw-graph v0.17.0 README）**：

- 三个图视图（任务组织 / Agent 协同 / 状态与谱系）
- `GovernedWriteGate`：schema / permission / invariant / conflict 检查后**原子写入**
- **支持 `better-sqlite3` SQLite 后端**（可选）
- **JSON 后端不持久化审计记录，重启即丢**

**⇒ 所以 claw-workflow 不需要自己造持久化——可以用 claw-graph 的 SQLite。**

**但有一个必须理解的边界**：

> **图存储提供「持久保存数据」，不自动提供「持久执行语义」。**
>
> 必须处理**提交状态后、执行前崩溃**和**执行后、回写前崩溃**的双窗口。

**Port 契约（ChatGPT 给，直接采用）**：

```ts
interface WorkflowPersistencePort {
  loadRun(runId: string): Promise<WorkflowRunSnapshot>;

  commitTransition(input: {
    runId: string;
    expectedRevision: number;        // ← CAS：冲突即失败
    nextState: WorkflowRunState;
    events: WorkflowDomainEvent[];
    pendingCommands: WorkflowCommand[];  // ← Outbox：与状态同事务
  }): Promise<{ revision: number }>;

  listPendingCommands(runId: string): Promise<WorkflowCommand[]>;
  recordAttemptResult(result: ActivityAttemptResult): Promise<void>;
}
```

**三条关键约束**：

| # | 约束 | 为什么 |
|---|---|---|
| **GP-1** | `commitTransition` 必须在**单事务**内同时写状态、事件、待命令 | 否则「状态已提交但命令丢失」或反之 |
| **GP-2** | `expectedRevision` 必须 CAS，冲突即拒绝 | 防止并发覆盖 |
| **GP-3** | 恢复时必须先 `listPendingCommands` 重放，再决定下一步 | 这是「持久化 ≠ 可靠执行」的唯一补救 |

**权威迁移分两阶段（ChatGPT 建议）**：

| 阶段 | 内容 |
|---|---|
| **A（优先）** | 旧 DevClaw Harness/Ledger 保留权威；Workflow/Graph 从受控事件形成**可重建投影**；Shadow 不写权威 |
| **B（条件成立后）** | 若 Graph SQLite 经 CAS / Outbox / 重启恢复 / 重复回调 / 未知结果核对通过，才迁移**明确范围内**的运行状态 |

**⇒ 首发只做阶段 A。B 是 F2 的产出，不是 F1 的前提。**

#### 3.9.2 ObservabilityPort（claw-obs，FAM-007）

**ChatGPT 说**：

> **claw-obs 是必不可少、独立的一等家族组件。**

**我 v1 的 `WorkflowEvent` 只是「附带事件流」，不是契约。**

**⇒ 提升为 ObservabilityPort，遵循 FAM-007**：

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

  // ── 跨组件关联（FAM-007 核心）
  traceId: string;
  spanId?: string;
  parentSpanId?: string;

  hostRef: string;
  securityDomainRef?: string;   // 注意：避免泄漏敏感标识
  runId: string;
  effectivePlanHash: string;
  activityId?: string;
  attemptId?: string;
  correlationId?: string;
  evidenceRefs?: string[];      // 引用，不是证据本体
  attributes?: Record<string, string | number | boolean>;
}
```

**关键约束（ChatGPT 给的，我完全没想到的一条）**：

| # | 约束 |
|---|---|
| **OB-1** | 遥测后端临时故障**不能**令不相关的普通任务永久阻塞 |
| **OB-2** | **但也不能因此吞掉安全关键、必须持久审计的事件**——这些仍须通过可靠审计/Outbox 通道保存，并具备补发与告警策略 |
| **OB-3** | 关联键必须统一：`runId` + `effectivePlanHash` + `activityId/attemptId` + Trace/Correlation ID |
| **OB-4** | 跨租户身份必须来自宿主可信上下文，不是 Agent 自报 |
| **OB-5** | **不复制敏感 Prompt / 凭据 / 证据本体**；采样与脱敏由 Obs 与宿主协商 |

**OB-1 与 OB-2 是一对张力**——既要「遥测不阻塞业务」，又要「安全事件不能丢」。**ChatGPT 给了解法：分两条通道。**

**⇒ 这是 v1 完全没有的设计。**

#### 3.9.3 六个 Port 的权威边界（避免「第二套权威」）

| Port | 谁是权威 | kernel 只能做什么 |
|---|---|---|
| DecisionPort | claw-decision | 给合法候选、采纳/拒绝建议、处理弃权与过期；**不得把建议当许可** |
| GovernancePort | **宿主 PEP** + claw-gov | 发起检查、处理审批/失效、保留引用；**不得自己颁发权限** |
| EvaluationPort | claw-eva | 传递计划/尝试/遗漏/未决；**不得自行宣布合格** |
| EvidencePort | **Ledger** | 关联引用；**不得做第二写入者** |
| GraphPersistencePort | claw-graph（阶段 B 后） | 持久状态与谱系；**未验证 CAS/恢复即宣称等价 Durable Engine 属违规** |
| ObservabilityPort | **claw-obs** | 记录生命周期遥测；**不得混用审计事实、评估和遥测** |

---

## 4. 文献共识与设计决策的映射

**11 篇核心论文，5 篇读全文。以下是「文献说了什么 → 我们做了什么决定」。**

| 文献 | 结论 | 我们的决定 |
|---|---|---|
| **`2612.03811`** 综述（32 框架 × 30 标准） | 分层栈 L0–L5，**治理是横切平面 Ω 不是层** | **§2.2 三层**；治理在契约层，不作为内部组件 |
| **`2612.03811`** | 可观测性 42.2% / 评估 35.9% 是最弱两维 | **不引用为定位依据**（ChatGPT 纠正：我们不负责这两层） |
| **`2611.12856`** WorkflowArena | 固定 executor，编排质量独立贡献 **6.41 分** | **确认「流程组织」本身有价值**；但**不作为本项目的价值证明**（我们不是与它比） |
| **`2611.12856`** | 无单一配置在所有域最优 | **Profile 按任务形态选择是必要的** → beta.2 |
| **`2410.07869`** WorfBench | 图规划比序列低约 **15 分**；给正确节点链只连边仍不理想 | **spec 由人写，不自动生成**（X2 的依据） |
| **`2512.08769`** 生产级指南 | 纯函数优先；agent 只做需要语言推理的事 | **`executor: 'llm_agent' \| 'deterministic'`**；E6a/E6c 按**能力**判定而非按是否 LLM |
| **`2512.08769`** | 单工具单职责；prompt 外置 | `agentRole.tools ≤ 1`；`PromptRef` 进 `RunBinding` |
| **`2512.08769`** | KISS：多层间接导致脆弱 | **本方案砍掉 r7 一半的规则与叙事**（§6） |
| **`2512.19769`** PayPal DSL | 声明式 spec 有生产级先例 | `WorkflowSpec` 的形态依据 |
| **`2510.17418`** 失败分类 | 失败需要可诊断，不能只有 pass/fail | `ActivityAttemptOutcome` 区分 `unknown_outcome` |
| **`2511.00330`** Sherlock | 选择性验证可降本 | **不做**（属 claw-eva） |
| **`2604.05485`** Auditable Agents | 五维审计能力；审计≠问责≠审计过程 | **义务来源分离**（spec/host/regulatory）；`evidenceRefs` 可追溯 |
| **`2603.16586`** Policies on Paths | 路径是治理的中心对象 | `Transition` 是路径生成器；治理在 PEP 求值 |
| **`2503.18666`** AgentSpec | 运行时约束 DSL 有量化效果 | 我们做**结构 DSL**，不做运行时约束（那是 gov/AgentSpec 的层） |
| **`2610.21791`** RSIFlow | 瓶颈诊断驱动改进 | **不吸收**（属 claw-rsi） |

### 4.1 我无法核实的「共识」

**必须诚实**：

| 宣称 | 状态 |
|---|---|
| 「全球 AI 前沿实验室的 agentic workflow 研究共识」 | **我只有 11 篇论文，5 篇读全文。** 不足以说「全球共识」 |
| 「44% 阶段履约差距」 | **未读原始审计报告**，标注为待核实历史数字 |
| 「32 框架完整排名」 | 综述基于**文档记载**，非实测 |

**⇒ 本方案的依据是这 11 篇，不是「业界共识」。**

---

## 5. 实施阶梯：F0–F4 + Stable Gate（ChatGPT 建议，Peter 采纳）

**我的 v1 是 beta.1–3 / rc.1–3 / v1.0.0。ChatGPT 的是 F0–F4 + Stable Gate。**

**为什么换**：

| 我的问题 | F 阶梯的对应 |
|---|---|
| 直接从契约开始（beta.1），**从未核查现状** | **F0 先核查**：公开仓库、内建组件、DevClaw 当前流程、claw-obs 真实 API |
| 完全没有持久化 | **F2 Graph Persistence Spike**：真实 SQLite + 崩溃负测 |
| 影子执行不含 obs 关联 | **F3 含 obs 跨组件 Trace** |
| 第二宿主靠我写桩自证 | **F4 要求至少一个真实消费者** |
| v1.0.0 是终点 | **Stable Release Gate：DEFER UNTIL EVIDENCE GATES PASS** |

---

### F0 / Contract Baseline

**回答**：**现状到底是什么？**

| 必须交付的证据 |
|---|
| 组件现状矩阵（哪些公开、哪些只有材料、哪些真跑过） |
| **权威数据责任表**（每类数据谁是权威） |
| 可运行的 Contract Fixtures |
| **对未核实数据的显式标注** |

**必须核查的**：

| 项 | 为什么 |
|---|---|
| claw-obs 真实 API | ChatGPT 说「本轮未独立读取其最新仓库」——**必须先核实再冻结 FAM-007** |
| claw-graph Workflow 写入能力 | 图原子写 ≠ CAS + Outbox + 恢复 |
| **DevClaw 当前流程状态** | **「44%」必须从当前代码重新统计，不作为既定事实** |
| claw-decision 完成度 | 目标契约 ≠ 已实现 |

**⇒ F0 是我一直没做的事。** 七轮里我从未核查过 DevClaw 的真实状态。

**出口**：现状矩阵可复核；未核实项全部标注。

---

### F1 / Kernel MVP

**回答**：**三层 + 三条不变量能不能编译？**

| 内容 |
|---|
| WorkflowSpec / Domain Profile / EffectivePlan |
| **K-1 / K-2 / K-3 三条** |
| **替代履行路径的注册与证明机制**（K-2 的新增要求） |
| 状态迁移与 12 状态机 |
| 基础确定性 Hash（RFC 8785） |

**出口**：
- Full / Lite 两剖面编译
- **非法裁剪被拒绝**
- **替代履行路径的正例与负例**（这是 K-2 的关键验收）
- 基础 hash 确定性

**⇒ 比我的 beta.1 多了「替代履行路径」——这是 K-2 带来的新增工作量。**

---

### F2 / Graph Persistence Spike

**回答**：**claw-graph 的 SQLite 能不能当持久化底座？**

| 内容 |
|---|
| claw-graph SQLite Adapter |
| WorkflowRun 投影（阶段 A：可重建，不写权威） |
| **Checkpoint / Outbox 试验** |

**必须测的**：
- 重启恢复
- CAS / 冲突检测
- **执行前崩溃**（状态已提交，命令未发）
- **执行后崩溃**（副作用已发生，回写未完成）
- 重复投递
- 未知结果核对

**出口**：上述六项全部有测试报告。**通过才讨论阶段 B（权威迁移）。**

**⇒ 这一版我原来完全没有。它是 ChatGPT 认为「优先启动三件事」之一。**

---

### F3 / DevClaw Integrated Shadow

**回答**：**真实 devclaw 子流程能跑通且零副作用吗？**

| 内容 |
|---|
| DevClaw Host + Gov + **Eva + Graph + Obs**（Decision 条件接入） |
| 真实 bugfix 子流程 |
| Mock PEP |

**出口**：
- **零真实副作用**（外部观察者证据：devclaw 审计流里无非 mock 工具调用）
- **Mock / 真实 PEP 边界清晰**（报告标注）
- **Trace 跨组件关联**：runId → 活动 → 工具 → 治理 → Graph → Eva
- **无权威 Ledger 污染**

**⇒ 比我的 beta.3 多了 Graph 与 Obs 的实际接入。**

---

### F4 / Family Reuse

**回答**：**换一个真实宿主，Core 要不要改？**

| 内容 |
|---|
| 第二领域 Profile |
| OpenClaw / Pi Adapter 兼容 |
| 打包 / 升级 |

**出口**：
- **不因第二领域修改 Core**（`src/{types,compile,validate}/` 零 diff）
- **至少一个真实消费者**（不是桩）
- 干净安装
- 跨仓契约测试

**⚠️ ChatGPT 的明确限制**：

> 对于测试过的「WorkClaw-like 桩」，**只允许宣称领域契约兼容性**，**不可宣称真实第二宿主已经生产接入**。

**⇒ 这与 Karen 的「口子二」独立得出同一结论：桩测的是作者的盲点，不是 Core。**

**⇒ 如果没有真实第二消费者，F4 只能宣称「契约兼容」，不能宣称「已验证」。**

---

### Stable Release Gate

**回答**：**可以冻结了吗？**

| 前置条件 |
|---|
| API、规则维护、语义与迁移兼容、支持政策、安全/性能 |
| **真实宿主持续消费** |
| 明确支持矩阵 |
| **没有未关闭 P0** |
| **发布标识与实际成熟度一致** |

**⇒ DEFER UNTIL EVIDENCE GATES PASS。**

**ChatGPT 明确**：

> **不预先承诺 4–6 周或其他固定 GA 日期**；时间估算须以现有源码核查、人员能力及 F0 工程数据为基础。

**⇒ 我七轮重复的「4–6 周」正式作废。**

---

### 5.1 优先启动的三件事（ChatGPT 建议）

| # | Spike | 目的 |
|---|---|---|
| 1 | **`workflow × graph`** | 真实 SQLite 上测投影/恢复/待命令/审计一致性；决定是否需给 Graph 加最小 Workflow API |
| 2 | **DevClaw Full/Lite + K-1~K-3** | 明确适用义务、**可替代履行路径**、风险升级；**不为兼容旧流程固化已知缺陷** |
| 3 | **`workflow × obs`** | 核实 obs 真实 API；贯通一条 Run → Agent/Tool → Gov → Graph/Eva 的 Trace |

**⇒ 三件都是「接通验证」，不是「设计评审」。**

---

### 5.2 F 阶梯与我原来的 beta/rc 对照

| 我的 | F 阶梯 | 关键差异 |
|---|---|---|
| （无） | **F0** | **核查现状**——我从未做 |
| beta.1 | F1 | F1 多了**替代履行路径** |
| （无） | **F2** | **Graph 持久化**——我完全漏了 |
| beta.2 + beta.3 | F3 | F3 多了 Graph + Obs 接入 |
| rc.1 确定性 | 并入 F1（hash）/ F3（遥测） | 不再单列 |
| rc.2 第二宿主 | F4 | F4 要求**真实**消费者，不是桩 |
| rc.3 加固 | 部分入 F0（契约基线）/ Stable Gate | — |
| v1.0.0 | **Stable Gate（DEFER）** | 不设日期 |

**⇒ 从 7 个版本变成 5 个阶段 + 1 个门，但每阶段内容更实。**


## 6. 从 r7 砍掉什么

**这是本方案最重要的部分——增不如减。**

| # | 砍掉 | 理由 |
|---|---|---|
| 1 | **30 项自评表** | 招来「凭什么叫框架」；它不是框架 |
| 2 | **「42.2% 最薄弱的一环」** | 把自己放进不在的市场 |
| 3 | **A/B-lite/C-lite 三组对照** | 竞争语言；改为「四接通 + 第二宿主」 |
| 4 | **Go / Pivot / No-Go** | 三值不完备（Karen J5.3）；改为二值「接通/未接通」 |
| 5 | **M9 A/B 变体** | 家族无需求来源 |
| 6 | **M7b 可选质量验证** | 属 claw-eva |
| 7 | **W2 纯函数替代启发式** | Friday + Karen：不可实现 |
| 8 | **W1 多职责正则** | 降为人工评审项 |
| 9 | **E18「枚举或有限集合」** | 不可判定；改为「只认 JSON Schema `enum`」 |
| 10 | **「v1.0.0-GA」** | 最年轻的组件不谈 GA；改为 v1.0.0 Contract Stable |
| 11 | **17 项能力平铺** | 改为 7 个版本各回答一个问题 |
| 12 | **「独立 Core 的增量价值」** | 问题框架错误 |

**砍掉的 12 项，没有一项是技术债**——全部是叙事、指标、或不属于我们的能力。

---

## 6.5 指标口径（FT-10：Karen 指出整族失踪）

**Karen 的批评**：分母洞只堵了一半——分子规则（E32）与三态分报在新方案**零出现**。

| 指标 | 分子 | 分母 |
|---|---|---|
| **任务级成功率** | 成功任务 | **预注册 manifest 的全部任务**（不来自统计） |
| **适用活动完成率** | `SUCCEEDED` | 该计划**应完成**的全部活动（未被合法裁剪的） |
| **裁剪构成** | 三态**分别报告** | 全部活动 |
| **违规计数** | `WorkflowViolationEvent` 各类 | — |

**每态归属（Karen J4.2 公式，采纳）**：

| 态 | 进分母 | 进分子 |
|---|---|---|
| `NOT_SELECTED` | ❌（实验设计属性） | ❌ |
| `NOT_APPLICABLE` | ✅ | ❌ |
| `OMITTED_BY_PROFILE` | ✅ | ❌ |
| `CLOSED_UNRESOLVED` | ✅ | ❌ **（E32 继承：未决不得入完成分子）** |

**分母自证要求**：指标输出必须带 `{ denominator: { expr, count }, manifestHash }`。**只有比率、没有集合表达式与 manifestHash 的输出，Karen 不签。**

---

## 7. 技术债：26 项，全部保留，标注关闭版本

**六方评审的技术发现全部有效，一项不丢。**

| # | 债 | 来自 | 关闭于 |
|---|---|---|---|
| 1 | **E19d 主语不在类型系统中** → 改节点级 K-2 | Friday C-1 / Karen CT-2 | beta.1 |
| 2 | **义务→活动适用性映射字段缺失** | Karen | beta.2 |
| 3 | **「弱化」无定义** → 同 id 逐字段相等 | Friday C-2 / Karen | beta.2 |
| 4 | **`requiredInvariants: string[]` 类型缺口** → `ObligationRef[]` | Friday C-4 | beta.1 |
| 5 | **`OmissionRecord` 未定义** | Friday C-5 | beta.1 |
| 6 | **规则登记表缺失、编号三套重叠** | Friday C-3 / Karen CT-1 / Edith | **beta.1** |
| 7 | **E6a 可被「不写 capability」绕过** → capability 必填 | **Karen CT-5** | beta.1 |
| 8 | **E27 需具名标准** → RFC 8785 | Friday / Karen | rc.1 |
| 9 | **E30「降级」与轴 1 不可变冲突** → 拒绝写入 | Friday C-7 / Karen CT-4 | rc.1 |
| 10 | **`CLOSED_UNRESOLVED` 无出口/重开/归档** | Friday C-6 / Karen J3.4 | rc.1 |
| 11 | **E24「自动」触发器未枚举** | Karen CT-6 | rc.1 |
| 12 | **E36 判定时刻未定义**（原子性/宽限窗） | Karen | rc.1 |
| 13 | **E29「无效路径/非法终点」未定义** | Karen | beta.1 |
| 14 | **分母可被静默操纵** | **Karen J4** | rc.1 |
| 15 | **TS 工具链缺失** | Friday C-8 | beta.1 |
| 16 | **冻结物未定义** | Edith | rc.3 |
| 17 | **安全切换点未定义** | Edith K3 | rc.3 |
| 18 | **三层版本兼容矩阵缺失** | Edith G-12 | rc.3 |
| 19 | **规则维护者未定** | **Vision N-1** | rc.3 |
| 20 | **第一个 Profile schema 谁写** | Vision N-2 | beta.2 |
| 21 | **contentHash 存储位置** | Vision N-3 | rc.3 |
| 22 | **44% 未核实** | ChatGPT | **beta.1（标注）** |
| 23 | **Reuse/Extend/Build 决策表** | ChatGPT | beta.1 |
| **24** | **四份契约是猜的**（未读 gov/eva/decision 实际接口） | **Jarvis 自理** | **beta.1（已修正 §3.0–3.8）** |
| **25** | **`claw-decision` 无 API**，契约只能 provisional | **Jarvis 自理** | beta.1（标注） |
| **26** | **事件流契约缺失**（obs/graph 无对接面） | **Jarvis 自理** | beta.1（§3.7） |

**⇒ 26 项。其中 3 项是我自己发现的（自理发现率 3/26 ≈ 12%，比七轮的 0% 好，仍然很低）。**

**⚠️ 第 24–26 项是本节写完后的自检发现的。** 具体过程：§3 初稿定义四份契约时，我**没有读过任何一个家族组件的实际接口**——是按「它们应该需要什么」写的。核实后发现 gov 的签名是 `checkPermission(action, params?)`、eva 已有 owner 契约 `EvaluationResult`（四值 verdict）、decision 是 40 行占位。

**这是「把想当然当事实」的第五次实例，也是我第一次在写完当场自己抓到的。**

**⇒ 全部计数以本表为准：26 项。**（标题原写「15 项」、注释原写「23 项」都是漂移，已修。）

**全部是「措辞、定义、枚举」三个动作。**

---

## 8. 我拒绝的两条外部建议

### 8.1 Vision：PROFILE > INVARIANT

**它提议**：`requiredInvariants` 与 `OMITTED_BY_PROFILE` 冲突时，Profile 赢。

**我拒绝**：那等于说「裁剪可以破坏治理」，而 governance-preserving 是这个 kernel 的全部承诺。**改为 K-3（不变量赢）。**

**但这是产品决策。若 Peter 裁定 Profile 赢，整个定位要改。**

### 8.2 ChatGPT：应接受「作为某标准扩展或 LangGraph 插件」的形态

**它说**：「如果实验发现作为某标准扩展或 LangGraph 插件更轻且更易维护，应接受这一形态。」

**在新定位下，这个建议不适用**：claw-workflow 不是要独立，它是要插进家族。**家族的接口（gov/eva/ledger/decision）是它存在的理由，不是任何公开标准。**

**但我采纳它的下一句**：「独立仓库不等于独立发明新标准」——**我们不发明标准，只定义家族内部契约。**

---

## 9. 与 r7 的差异总表

| 项 | r7 | 本方案 |
|---|---|---|
| 定位 | 独立开源框架 | **家族 kernel** |
| 架构 | 五层状态 + 四源义务 + 三重边界（散落） | **三层 + 一条不变量 + 四份契约（一等公民）** |
| 版本 | G0-A/B/C → G1 → GA | **beta.1–3 → rc.1–3 → v1.0.0** |
| 判据 | Go / Pivot / No-Go | **接通 / 未接通**（二值） |
| 成功验证 | A/B-lite/C-lite 对照 | **四份契约集成 + 第二宿主零改动** |
| 规则数 | 36（实际 40+，无法复现） | **10 条起步（beta.1），按版本增长** |
| 自评 | 30 项 | **无** |
| 篇幅 | 2551 行 | **目标 < 900 行** |

---

## 10. 待评审的问题

**W1.** 三层 + 一条不变量的架构，是否真的比 r7 的五层更「可组合」？还是只是换了个组织方式？

**W2.** **四份契约是否穷尽？** 家族里还有 `claw-obs`（订阅遥测）、`claw-graph`（谱系）、`claw-sec`（安全扫描）——它们要不要也变成契约？

**W3.** **beta.1 只做 10 条规则，是否太少？** 会不会到 beta.2 才发现结构性问题？

**W4.** **rc.2 的「第二宿主零改动」判据是否过严？** 如果必须改一个 adapter 文件算不算 Core 改动？

**W5.** **砍掉 A/B-lite/C-lite 对照，我们失去了唯一的「外部价值」验证。** 在家族定位下这真的不需要吗？还是只是换了个说法掩盖？

**W6.** **v1.0.0 作为「冻结」而非「发布」，是否会被家族里其他组件误解？**（cog 7.1 / mem 8.0 的 v1.0 都是发布语义）

**W7.** 26 项技术债中，**有哪几项我可能仍然理解错了？**

**W8.** 本方案的篇幅目标是 <900 行。**这个目标本身是否有意义？** 还是说「短」只是另一种自我安慰？

---

## 11. 诚实声明

1. **定位错误是我的**，七轮没读 `package.json`
2. **「全球研究共识」我无法支撑**——只有 11 篇，5 篇全文
3. **自理发现率 0%**（七轮），所以我对 W7 的答案大概率是「有几项」
4. **26 项技术债中 23 项来自外部评审、3 项自理**，我不确定自己是否理解正确
5. **beta.1 的 10 条规则是我拍的数字**，没有依据
6. **6.41 分与 15 分这两个数字，都只是引用，我用它们的方向而非量级**

---

**文档结束。**

> **本方案的核心赌注**：把「四份契约 + 一条不变量」作为 kernel 的全部，其余全部砍掉。
>
> **如果这个赌注错了，错在「砍太多」还是「契约形状不对」，请评审明说。**

---

## 12. 四方评审条件汇总与处置（2026-12-31）

**四方全部 ACCEPT WITH CONDITIONS。以下逐条处置。**

### 12.1 Friday 的 8 项（D-1~D-8）

| # | 条件 | 处置 |
|---|---|---|
| D-1 | 删除旧 §3（411–567 行） | ✅ **已删**，文档 895→741 行 |
| D-2 | 同步共享评审卷 | ✅ **已加更正头**，指向 §3.0–3.8 |
| D-3 | K-1 三源→四源 | ✅ **已改**（含 bySource 四源） |
| D-4 | K-2 版本倒挂 | ✅ **已改**：beta.1 只做「引用完整性」形态 |
| D-5 | 补 5 条缺失的债 | 🔶 **部分**：循环上界、EvidenceResolver、OmissionRecord 易变字段已并入债表；mapper 落点见 §3.4 |
| D-6 | 写明 r7 存活边界 | ✅ **见 §12.4** |
| D-7 | rc.2 判据细化 | ✅ **已改**：`src/{types,compile,validate}/` 零改 + 两种失败模式区分 |
| D-8 | 修 §7 计数漂移 | ✅ **已改**：统一为 26 项 |

### 12.2 Karen 的 12 项（FT-1~FT-12）

| # | 条件 | 处置 |
|---|---|---|
| **FT-1** | **K-1 定死源数**（她明说：不修转 BLOCK） | ✅ **已定死四源** |
| FT-2 | K-2 时序悖论 | ✅ beta.1 降级为引用完整性 |
| FT-3 | E11′/E37 幽灵引用 | ✅ 改为 K-3a/K-3b 自带定义 |
| FT-4 | 枚举 11 状态 + 补 violation type | ✅ **已枚举**（实为 12 个，已注明） |
| FT-5 | D-1「最保守」无全序 | ✅ 改为 `defaultProfileId` 显式声明 |
| FT-6 | E-2 mapper 冒充 eva 签发 | ✅ **`source: 'workflow'`** |
| FT-7 | L-1/L-4 结构化为可机检 | ✅ 已改为导出白名单 + 存储枚举 |
| FT-8 | 跨契约一致分解为等式矩阵 | ✅ **见 §12.3** |
| FT-9 | r7 规则去向账（23 行失踪） | 🔶 **部分**：版本绑定族（E7/E8/E15）已明确继承到 beta.1；其余入债表 |
| FT-10 | 指标口径 | ✅ **§6.5 已恢复** |
| FT-11 | rc.2 目录政策 + 词表溯源 | ✅ 已写（`src/` 外宿主代码 + 词表必须溯源真实文档） |
| FT-12 | 数字自洽 | ✅ 已统一 |

### 12.3 跨契约等式矩阵（FT-8）

| 断言 | GovernanceCall.params | EvaluationHandoff | EvidenceRef | WorkflowEvent | DecisionAdvice |
|---|---|---|---|---|---|
| `effectivePlanHash == plan.contentHash` | ✅ | ✅ | — | ✅ | — |
| `runId` 全链一致 | ✅ | ✅ | `correlationId?` | ✅ | `forRunId` ✅ |
| `obligationIds ⊆ composite` | ✅ | ✅（planned[] 补字段） | — | payload | — |
| `activityId ∈ plan.activities` | ✅ | ✅ | — | ✅ | — |
| `argumentDigest` 可重算 | ✅ | — | — | — | — |

**测试形态**：单一 fixture plan → 驱动全部发射器 → 逐格断言 + **一格一异源注入**（改一个 planHash 的副本 → 集成层必须报错），后者证明矩阵不是同义反复。

### 12.4 r7 的存活边界（Friday D-6）

| r7 内容 | 状态 |
|---|---|
| §8 类型块（Spec/Profile/Plan/Binding/State） | **存活** — beta.1 的输入，但须按本轮修正（四源义务、双轴、12 状态） |
| 规则表 E1–E36 | **部分存活** — 见 §7 债表；其余按 §12.2 FT-9 入账 |
| 叙事（30 项自评、42.2%、A/B 对照） | **作废** |
| G0-A/B/C/G1 阶梯 | **作废** — 被 beta/rc/v1.0.0 取代 |
| r1–r7 文档本身 | **保留但加 superseded 头** |

### 12.5 Edith 的 12 项缺口（F-01~F-12）

| 关键项 | 处置 |
|---|---|
| **F-01 安全切换点提前** | ✅ **已改**：beta.2 起草 / beta.3 定稿 |
| **F-02 生产切换门** | ✅ **已明确：在 7 版之外，v1.0.0 ≠ 允许生产切换** |
| F-04 冻结物包内清单 | ✅ 见 §5 rc.3（含包内清单 + sha256 + 校验命令） |
| F-06 版本共存 | 🔶 入债表（rc.2 前宿主实现） |
| F-12 文档漂移 | ✅ 已修 3 项；第 4 项（消费机制）入 rc.2 |

### 12.6 Vision 的意见

| 项 | 处置 |
|---|---|
| **A/B 对照不该全砍** | ✅ **已采纳**：beta.3 加「full vs lite 并行跑」最小对照 |
| E24 触发器枚举入 beta.1 登记表 | ✅ 已并入 |
| 它上轮「进 G0-A」的判断 | **它自己改口了**——前提已变 |
| **PROFILE > INVARIANT** | ❌ **仍拒绝**（§8.1），待 Peter 裁定 |

### 12.7 仍未解决的

| # | 项 | 为什么没解决 |
|---|---|---|
| 1 | **PROFILE > INVARIANT** | 产品决策，等 Peter |
| 2 | **FT-9 完整的 23 行规则去向账** | 需要逐条对照 r7 全文，工作量约半天 |
| 3 | **D-5 剩余的债补充** | 部分已并入，需完整核对 |
| 4 | **ChatGPT 的第五方意见** | 尚未送审 |

---

## 13. 结论

**四方一致：ACCEPT WITH CONDITIONS，没有人 BLOCK。**

**关键条件全部已修（FT-1 是 Karen 的 BLOCK 线，已定死四源）。**

**剩余 4 项待办，其中 1 项需要你裁定（PROFILE vs INVARIANT）。**

---

## 14. 家族级 ADR（ChatGPT 建议，待正式登记）

**这些不是 claw-workflow 的 ADR，是家族的。** 采纳 ChatGPT 的清单：

| ADR | 名称 | 待批准核心决议 |
|---|---|---|
| **FAM-001** | Claw Family Composable Agentic Infrastructure | 组件能力独立、统一契约、宿主按需组合，**拒绝巨型一体化仓库** |
| **FAM-002** | Embedded Workflow Kernel | 默认进程内、轻量、**无强制 LangGraph/Temporal 依赖** |
| **FAM-003** | Shared System Graph & Persistence | claw-graph 为首选持久化底座；状态/证据唯一权威，**迁移以测试批准** |
| **FAM-004** | Contract Ownership & Compatibility | 每类接口由责任组件维护，独立版本与消费者契约测试 |
| **FAM-005** | Trusted Execution & Evidence | 强制授权在**宿主 PEP**；审计事实与遥测/评估分离 |
| **FAM-006** | Evidence-Driven Self-Improvement | 改进建议 → 验证 → 评估 → 治理批准 → 候选晋升 |
| **FAM-007** | **Unified Workflow Observability Contract** | **claw-obs 为一等组件**；Trace Context、Lifecycle Events、Metrics/Logs、脱敏和关联统一 |

**另有 `WORKFLOW-ADR`（claw-workflow 仓库内）**：Spec/Profile/Obligation 语义、DecisionPort 对齐、持久化与恢复、状态机、运行时权威边界。

---

## 15. 不得批准生产迁移的条件（ChatGPT 明确）

**以下任一成立即不得批准**：

| # | 条件 |
|---|---|
| 1 | 可以通过**非受控工具旁路**绕过必需授权 |
| 2 | **未知副作用能够自动重复执行** |
| 3 | 迁移前后存在**两个相互竞争的状态权威** |
| 4 | **审计/证据假写成功** |
| 5 | **Shadow 可以触发真实副作用** |
| 6 | **Graph 故障时继续派发**无法可靠恢复的受保护操作 |

**⇒ 这六条是生产的否决线，不是建议。**

---

## 16. 三种部署模式（ChatGPT 的分级，采纳）

| 模式 | 典型场景 | 配置 | 可靠性声明 |
|---|---|---|---|
| **Minimal Embedded** | 单测、可丢失任务、Demo | Kernel + Host + Memory Graph / Stub Ports | **不承诺**跨重启恢复和持久审计 |
| **Local Durable**（首发优先） | DevClaw、本地 NeoClaw | Kernel + **claw-graph SQLite** + Host + 原 Ledger + **claw-obs Adapter** | 通过恢复/并发/审计验收后，**才声明**本地持久能力 |
| **Extended Execution**（可选） | 分布式 SciAgent、长时 WorkClaw | 保持 Kernel/Ports，按需接外部引擎 | 具体后端**单独验证** |

**首发不强制引入**：Temporal Service、独立 Workflow API Server、消息队列、远程图数据库、多套 Checkpoint。

**⚠️ 引入 `better-sqlite3` 的代价**：需测 Node 版本、打包、干净安装、原生模块升级、多进程并发。

---

## 17. 最终决议（ChatGPT，Peter 已采纳为决策依据）

| 评审项 | 结论 |
|---|---|
| Claw Family Composable Agentic Infrastructure 战略 | **ACCEPT** |
| claw-workflow 共享 Embedded Kernel 立项 | **GO** |
| 首发强制集成 LangGraph / Temporal | **NOT REQUIRED** |
| claw-graph 作为系统图与持久化首选 | **ACCEPT；Workflow 权威状态迁移待测试** |
| claw-obs 作为运行观测一等组件 | **ACCEPT；FAM-007 必须实施，真实 API 待核对** |
| Family Ports 与各组件权威边界 | **ACCEPT IN PRINCIPLE；协议版本/实际集成需对账** |
| **K-1～K-3 强制义务保持语义** | **REVISE & VALIDATE（已按本文 §2.3 修订）** |
| F0–F3 原型与 Shadow 实施 | **CONDITIONAL GO** |
| 生产迁移、公共 API Freeze、v1.0.0 稳定发布 | **DEFER UNTIL EVIDENCE GATES PASS** |

> **家族统一的是契约、执行关联与治理语义；不应把所有组件实现耦合为一个巨型框架。**

---

## 18. 一句话

> **Reuse Before Rebuild. Integrate by Contract. Compose by Design. Govern by Default. Evolve through Evidence.**

**⇒ 这是 ChatGPT 给的，也是这份 v2 的指导原则。**

---

## 19. 诚实声明（v2）

1. **K-1~K-3 是 ChatGPT 的，不是我的**——我的两端主张都不如它
2. **六 Port 里 GraphPersistencePort 与 ObservabilityPort 是我漏掉的**
3. **F0 是我七轮从没做过的事**（核查现状）
4. **「4–6 周」正式作废**——不设固定日期
5. **替代履行路径机制的具体设计我还没有**——F1 的工作量会因此增加
6. **claw-obs 的真实 API 我没读过**——F0 必须先核查
7. **本文 1083 行，仍超过我定的 900 行目标**——因为 ChatGPt 补的两块（六 Port + F 阶梯）确实是必要的
