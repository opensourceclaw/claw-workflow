# claw-workflow v1.0.0-GA r7：第四轮评审的修正（第五轮评审用）

> **第四轮结论**：**G0 — GO**（首次获准进入实施）；C1–C4 契约草案保留但要改；公共 API 冻结推迟。
>
> **本文只写 r7 相对 r6 的修正。** 不做新功能、不扩张抽象层。
>
> **请重点验证：我是否真的改对了那五处，以及 U3/U6 的答复是否接受了您的原意。**

---

## 0. 您的五处纠正，我逐条承认

| # | 您指出的 | 我的错误性质 |
|---|---|---|
| 1 | **E19 类型不匹配** | `requiredInvariants: string[]` 与 `mandatoryObligations: object[]` 不能直接比超集——**我写了一条类型错误的规则** |
| 2 | `lastObservedExternalStateRef` 一律必填 | 首次超时**可能根本没有外部状态可观测**——我把「可能有」写成了「必有」 |
| 3 | `createdAt` 计入内容 Hash | **逻辑相同的计划会得不同指纹**——我把审计字段混进了内容 |
| 4 | **E6 不是通用安全不变量** | 我只看了「是不是 LLM」，没看「能碰什么」 |
| 5 | **声称「契约部分已完成」** | 我把「写了契约」说成了「完成了契约」——**这是最该改的一条** |

**第五条我单独确认**：已在全文改为「**C1–C4 的契约草案已形成；工程实现、负向测试与隔离证据尚未完成**」。

---

## 1. 修正 1：E19 重写为四源并集

### 1.1 您给的公式

```
EffectiveMandatoryObligations
  = SpecMandatoryObligations
  ∪ HostMandatoryObligations
  ∪ ApplicableRegulatoryObligations
  ∪ ProfileAdditionalObligations
```

### 1.2 契约

```ts
export interface EffectiveMandatoryObligations {
  bySource: {
    spec: MandatoryObligation[];
    host: MandatoryObligation[];
    regulatory: MandatoryObligation[];
    profileAdditional: MandatoryObligation[];
  };
  composite: MandatoryObligation[];      // 去重后的并集
  compositionVersion: string;
}

export interface MandatoryObligation {
  id: string;
  kind:
    | 'authorization_required'
    | 'minimum_acceptance'
    | 'evidence_continuity'
    | 'independent_verification';
  basisRef: string;
  source: 'host_policy' | 'spec' | 'regulatory' | 'profile_additional';
  resolvableRef: { target: string; version: string };   // 您要求：引用必须可解析
}
```

### 1.3 E19 拆成四条

| # | 规则 |
|---|---|
| **E19a** | `composite` 必须含四源全部义务（按 id 去重无遗漏） |
| **E19b** | `profileAdditional` 只能新增 id，不得与已有冲突（除非不弱化） |
| **E19c** | 每条 `resolvableRef` 必须可解析 |
| **E19d** | **编译后每条允许路径必须满足该路径上的必要前置义务** |

**E19d 是您强调的那句**：

> 编译器不仅要检查义务 ID 是否被保留，还应验证引用可解析、约束兼容，并**检查每条实际允许路径是否满足必要前置条件**。

**⇒ 不是「义务还在列表里」，是「每条路径都真的满足了它」。**

---

## 2. 修正 2：`lastObservedExternalStateRef` 改为可选

```ts
| { kind: 'UNKNOWN';
    lastObservationRef?: string;        // 允许缺省
    noObservationReason?: string };     // 明确记录「尚无可用外部状态证据」
```

**⇒ 首次请求超时（根本没观测到任何东西）是合法状态，不需要伪造一个引用。**

---

## 3. 修正 3：确定性编译与内容 Hash

### 3.1 分离内容与审计

```ts
export interface EffectiveWorkflowPlan {
  // ── 内容部分（进 Hash）
  content: {
    specRef: { id: string; version: string; hash: string };
    profileRef: { id: string; version: string; hash: string };
    activities: CompiledActivity[];
    transitions: CompiledTransition[];
    entry: string;
    exit: string[];
    obligations: EffectiveMandatoryObligations;
    activityImplementations: Record<string, { ref: string; version: string; hash: string }>;
    predicateImplementations: Record<string, { ref: string; version: string; hash: string }>;
    selectorSchemaVersion: string;
    omissions: OmissionRecord[];
    compilerVersion: string;
  };

  contentHash: string;          // 只见 content

  // ── 审计部分（不进 Hash）
  createdAt: string;
  compiledBy: string;
}
```

### 3.2 规则

| # | 规则 |
|---|---|
| **E26** | `contentHash` 只由 `content` 计算（排除 `createdAt` / `compiledBy`） |
| **E27** | `contentHash` 用**规范化序列化**（键序、数字格式、空白） |
| **E28** | 相同 `content` 必须产生相同 `contentHash`（可测） |
| **E29** | 编译后 `transitions` 图必须查：**断边、死路、无效路径、非法终点** |

### 3.3 您列的六项，逐项落地

| 您要求 | r7 的落点 |
|---|---|
| 规范化序列化与明确 Hash 算法 | E27 |
| Activity / Predicate 实现引用与版本 | `activityImplementations` / `predicateImplementations` |
| `selector.schemaRef` 版本 | `selectorSchemaVersion` |
| 强制义务来源及合成结果 | `obligations.bySource` + `composite` |
| 编译后完整 Transition 图 | E29 |
| Profile 切换策略和安全切换点 | §12.3 G0-A |

---

## 4. 修正 4：E6 重设（这是您最直接否掉的一条）

### 4.1 您的话

> **不建议**将 `pure_computation + llm_agent` 一律静态拒绝作为**通用安全不变量**。实际是否可能产生副作用，应依据**可用工具能力、环境权限和执行效果契约**判断，而**不能仅依据调用者是否为 LLM**。

### 4.2 修正：按能力判断，不按身份判断

```ts
export interface ActivityCapability {
  canWriteFilesystem: boolean;
  canAccessNetwork: boolean;
  canInvokeExternalTools: boolean;
  canModifyRepo: boolean;
  canDeploy: boolean;
  declaredEffectKind: EffectKind;
}
```

| # | 规则 | 等级 |
|---|---|---|
| **E6a** | 无工具 + 无网络 + 无文件写 ⇒ 不得声明 `external_side_effect` | ERROR |
| **E6b** | `pure_computation` + `llm_agent` ⇒ **WARNING**（原为 ERROR，已降级） | **WARNING** |
| **E6c**（= E34） | `pure_computation` + 任一 capability=true ⇒ **ERROR** | ERROR |

### 4.3 为什么这样改是对的

**您的逻辑**：一个 LLM 活动如果**没有任何外部能力**，它最多消耗 token，**不会产生副作用**。

**⇒ 真正该拦的是「声明纯计算但有写权限」（E6c），不是「用了 LLM」（E6b 降为警告）。**

**我也保留了 E6b 作为 WARNING**——因为「纯计算用 LLM」通常是设计味道（原文「design smell」），但可能合理（如把自由文本归一化成结构化枚举）。**提示但不阻断。**

---

## 5. 修正 5：Shadow 从「声明」改为「计划验证范围」

### 5.1 您的话

> `mode: 'shadow'`、`sideEffectPolicy: 'MOCK_ONLY'` 等**只是契约表达，不是实测证据**。
>
> 在完成对应测试之前，应将**「已验证」栏改为「计划验证范围」**。

### 5.2 修正：全部改为待测

| # | 必须验证 | 状态 |
|---|---|---|
| S1 | 未知外部工具解析**默认拒绝**，不落入真实 Handler | **待测** |
| S2 | 所有外部活动**确实绑定 Mock** | **待测** |
| S3 | Shadow Agent **不具备生产写入凭据** | **待测** |
| S4 | Shell / 网络 / 文件系统 / Git **写操作受环境约束** | **待测** |
| S5 | 模拟事件**不能**作为真实执行事实进入权威 Ledger | **待测** |
| S6 | 测试结果能区分「Mock PEP 通过」与「生产 PEP 已验证」 | **待测** |

**⇒ 文档不再有「已验证」栏，只有「计划验证范围」。**

---

## 6. U3 的答复：双轴模型（我的判断错了一半）

### 6.1 您说我「对操作结果正确，对业务流程过于绝对」

**我原来的**：`still_unknown` 永不转 `FAILED`，交易可能永远卡住。

**⇒ 您拆成两轴，这确实更对：**

```ts
// 轴 1：外部操作的事实状态（只由证据决定）
export type ExternalOperationFact =
  | { kind: 'SUCCEEDED'; evidenceRef: string }
  | { kind: 'FAILED_CONFIRMED'; evidenceRef: string }
  | { kind: 'CONFIRMED_NOT_EXECUTED'; evidenceRef: string;
      consistencyBasis: string;
      observationWindowElapsed: boolean }
  | { kind: 'UNKNOWN';
      lastObservationRef?: string;
      noObservationReason?: string };

// 轴 2：调查与流程处置（可随时间与人工推进）
export type InvestigationDisposition = 'OPEN' | 'ESCALATED' | 'CLOSED_UNRESOLVED';
```

### 6.2 关键：`CLOSED_UNRESOLVED` 不是失败

**您的原话**：

> `CLOSED_UNRESOLVED` **只属于调查/行政处置维度**，不能充当外部操作的 `FAILED`、`NOT_EXECUTED` 或 `ROLLED_BACK`。

**⇒ 这意味着业务流程可以收尾，但事实不被伪造。**

```ts
export interface ActivityReconciliationState {
  fact: ExternalOperationFact;           // 轴 1（不可变）
  disposition: InvestigationDisposition; // 轴 2（可推进）
  responsiblePartyRef?: string;
  reconciliationDeadline?: string;
  closureApprovalRef?: string;           // CLOSED_UNRESOLVED 时必填
  closureRationaleRef?: string;          // 同上
}
```

**规则**：

| # | 规则 |
|---|---|
| **E31** | `CLOSED_UNRESOLVED` 必须有 `closureApprovalRef` + `closureRationaleRef` |
| **E32** | `CLOSED_UNRESOLVED` **不得计入任何「完成」统计分子** |

### 6.3 四条不变量（照录您的）

1. 未取得可信核对结果前，不得把未知副作用自动判为未执行。
2. 核对超时可以发起责任升级，不得触发未知副作用的自动重试。
3. 经授权可以行政终结 Workflow，但必须保留未解决记录、责任人、后续追踪和审计事实。
4. **行政终结后若出现新证据，应追加核对记录，不能覆盖历史事实。**

**第 4 条是我原来完全没想到的**——终结不是终点，新证据要追加。

### 6.4 采纳您对 `confirmed_not_executed` 的警告

**您的话**：

> 单次查询「未找到」**不能必然证明「未执行」**，外部系统可能存在**最终一致性延迟**。

**⇒ 加两个必填条件：**

```ts
| { kind: 'CONFIRMED_NOT_EXECUTED';
    evidenceRef: string;
    consistencyBasis: string;           // 依据什么保证（如强一致账本）
    observationWindowElapsed: boolean;  // 是否经过足够长的观察窗口
  }
```

| # | 规则 |
|---|---|
| **E30** | 缺 `consistencyBasis` 或 `observationWindowElapsed !== true` ⇒ **降级为 `UNKNOWN`** |

---

## 7. U6 的答复：可信执行上下文

### 7.1 您给的边界

> **Flow 规定必须传递的可信执行上下文及宿主能力前提；Runtime/PEP 实施身份认证、授权和旁路拦截。不能让 Flow 重新制造第二个权限系统。**

**⇒ 我们只做两件事**：规定必须传什么 + 校验宿主能力前提。认证与拦截不碰。

### 7.2 十个字段（照录）

```ts
export interface AuthorizedExecutionContext {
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

  // 元数据：这些字段不是 Agent 填的
  provenance: 'host_asserted';
}
```

**规则**：

| # | 规则 |
|---|---|
| **E33** | `provenance` 必须为 `host_asserted`；**Flow 不得改写** |

### 7.3 参数指纹不够，您说对了

**您列的五种 TOCTOU 变体**：

> - 授权被撤销、权限或组织政策收紧；
> - 资源实际指向改变，或资源状态已不再满足执行前提；
> - 工具别名解析到不同目标；
> - 异步 `claw-decision` Advice 过期，候选集合变更；
> - 跨宿主或安全域上下文被错误复用。

**⇒ 评审结论**：

> 应**同时**执行：调用参数完整性绑定 + **每次实际执行时的当前授权与资源状态校验**。

| 检查 | 谁做 |
|---|---|
| `argumentDigest` 匹配 | Flow 可查 |
| 当前授权仍有效 | **PEP** |
| 资源状态仍满足前提 | **PEP** |
| 工具别名解析的实际目标 | **PEP** |

### 7.4 「Agent 绕过 Flow」我接受您的边界

**您的话**：

> WorkflowSpec **无法阻止** Agent 通过其持有的 Shell、HTTP、Git、部署或其他可执行入口直接执行受保护操作。
>
> **所有受保护工具调用必须经过宿主 PEP，无论是否经过 Flow。**

**⇒ 我们只在文档声明 + 要求 G0-B 做真实集成负测。不用 Mock PEP 宣称完成。**

---

## 8. G0 拆成四段（采纳您的结构）

| 门槛 | 完成什么 | 通过后 |
|---|---|---|
| **G0-A 契约一致性** | Profile 选择语义、有效计划确定性编译、义务四源合成、状态分层、可信身份上下文、全部 36 条规则可编译 | **允许冻结 MVP 内部契约** |
| **G0-B 安全负测** | 审批伪造、参数变化、跨安全域、工具旁路、事件重放、结果未知 | **可批准受控 Shadow 执行** |
| **G0-C 增量价值** | A/B-lite/C-lite 同 Fixture + 固定 executor | **形成 Go / Pivot / No-Go** |
| **G1 公共 API 评审** | 兼容性、可维护性、真实集成、安全边界证据 | **再决定 Public API Freeze** |

**关键区分**：**MVP 内部契约（G0-A）≠ 公共 API（G1）**。前者可以先冻，后者要等 G0 全部完成。

---

## 9. 您建议的 10 项校验/负测，我全部纳入

| # | 规则/负测 | 我的落点 |
|---|---|---|
| 1 | Selector Ambiguity | G0-A |
| 2 | Obligation Preservation | E19a–E19d |
| 3 | Approval Scope Binding | G0-B |
| 4 | Cross-domain Isolation | **G0-B（宿主 PEP）** |
| 5 | Tool Boundary Coverage | **G0-B（宿主 PEP）** |
| 6 | Predicate/Handler Integrity | E26–E28 |
| 7 | Event Ordering / Replay | G0-B |
| 8 | Plan Migration Safety | G0-B |
| 9 | Shadow Capability Isolation | S1–S6 |
| 10 | Reconciliation Liveness | E30–E32 |

**第 4、5 项我在文档里明确标注「不是我们实现的，是宿主 PEP 的职责」**——不冒充。

---

## 10. E23 的额外问题，也修了

**您的话**：

> 外部副作用核对所需字段目前**分布于 Activity 定义与 Attempt 结果之中**，应明确哪些是**执行前可静态校验的核对配置**，哪些是**运行时生成的核对实例**。

**⇒ 拆成两层：**

```ts
// 执行前（静态可校验）
export interface ActivitySpec {
  reconciliationConfig?: {
    requiresReconciliation: boolean;
    reconciliationStrategyRef: string;
    maxObservationWindow: string;
    escalationPolicyRef: string;
  };
}

// 运行时（Attempt 生成）
export interface ActivityAttempt {
  reconciliationInstance?: {
    reconciliationRef: string;
    deadline: string;
    responsiblePartyRef: string;
    observations: Array<{ at: string; result: ReconciliationResult }>;
  };
}
```

| # | 规则 |
|---|---|
| **E35** | `external_side_effect` ⇒ **静态**必须有 `reconciliationConfig` |
| **E36** | 运行时缺 `reconciliationInstance` 但活动已执行 ⇒ **ERROR** |

---

## 11. 规则总数：25 → 36

| 类别 | 数量 |
|---|---|
| ERROR | **36**（新增 E19a–d、E26–E36；E6 拆为 E6a/c） |
| WARNING | **5**（新增 E6b） |

---

## 12. 我接受您最后那句指示

> 下一步**不宜继续扩张抽象层**，而应以**可重复的执行证据**证明……

**⇒ r7 是我最后一次改契约。**

**如果第五轮评审仍有结构性意见，说明设计方法本身没收敛；如果是细节修补，应该直接进 G0-A 实现。**

---

## 13. 请第五轮评审回答

**V1.** E19 的四源并集 + E19d（路径级检查）是否真的解决了类型错误与「义务保留」？**E19d 的可实现性如何？**（理论上要枚举所有路径并检查——路径可能指数增长）

**V2.** E6 拆成三条后，`pure_computation + llm_agent` 只给 WARNING——**这个降级是否正确？还是应该彻底不管？**

**V3.** 双轴模型（`ExternalOperationFact` × `InvestigationDisposition`）是否穷尽？**`CLOSED_UNRESOLVED` 之后若业务需要「重新打开」，状态怎么流转？**

**V4.** 十个上下文字段是否需要增删？**`delegationRef` 我标为可选，对吗？**

**V5.** G0-A 的「36 条规则可编译通过」是否是一个合理的门槛？**还是规则太多，本身就违反 KISS？**

**V6.** `contentHash` 的规范化序列化——**有没有现成标准可以用，还是必须自定？**

---

## 14. 诚实声明

1. **E19d 的路径枚举可能有组合爆炸**，我没设计好实现方案
2. **六个字段的上下文我照您的清单填的**，不确定是否需要调整
3. **36 条规则可能太多**——这与论文的 KISS 原则有张力，我在 V5 问了
4. **第四轮评审明确说它没做独立安全审计**，所以我的契约也只能对设计负责
5. **4–6 周仍是未实测估算**

---

**文档结束。**

> **我的建议：如果本轮只有细节问题，就直接进 G0-A 写代码。**
>
> **六轮文档已经把该想清楚的想清楚了；剩下的问题只有写出来才能发现。**
