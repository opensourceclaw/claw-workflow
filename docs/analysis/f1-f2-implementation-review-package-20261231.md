# claw-workflow F0+F1+F2 实施结果 — 送审卷

> **致评审者**：这是你上一轮「Conditional Go，停止写文档，开始做 F0/F1」的执行结果。
>
> **本文自包含。** 不需要仓库访问。所有声称的测试结果都在本机可复跑。
>
> **请你判断的核心问题不是「做得好不好」，而是「我有没有又理解偏了」。**
>
> 上一轮你纠正了我 K-2 的 P0（存在性 vs 路径覆盖）。**这一轮我最怕自己在 GP-3 或 K-3 上重复同类错误。**

---

## 0. 一句话总结

| 阶段 | 状态 | 证据 |
|---|---|---|
| **F0** 现状核查 | ✅ 完成 | 三项事实核查，**推翻 3 个原假设** |
| **F1** Kernel MVP | ✅ 完成 | **19 测试**，编译 + K-1/K-2/K-3 + 确定性 Hash |
| **F2** 端口契约 | ✅ 完成 | **+11 测试 = 30**，CAS + 原子性 + 恢复分类 |
| F2 SQLite 后端 | ⏳ 未做 | 需先扩展 claw-graph（DEC-2） |
| F3 / F4 | ⏳ 未开始 | — |

**代码：1801 行 TS / 13 个文件。测试：537 行 / 30 个测试 / 9 个 suite。零 npm 依赖。**

---

## 1. F0 的三个发现（都推翻了原假设）

### 1.1 claw-obs 只有 2 种事件类型，不是 12 种

**你的 FAM-007 要求 12 种 `eventType` + `traceId`/`spanId`/`effectivePlanHash`/`activityId`。**

**实测 `claw-obs/src/process/event_stream.ts`**：

```ts
export type ProcessEvent = StallSuspectedEvent | BudgetExceededEvent;
```

| 维度 | FAM-007 | 实际 |
|---|---|---|
| 事件类型 | 12 | **2**（stall / budget） |
| traceId / spanId | 要求 | **无** |
| effectivePlanHash | 要求 | **无** |
| 关联键 | runId + planHash + activity + trace | **只有 runId** |

**而且**：`obs_process_events` 的 description 写「流不存在时返回空数组，永不报错」——**对 Best-effort 正确，对 Reliable Audit 不可接受**。

**⇒ obs 现在是「进程健康监测器」，不是「Trace 平台」。**

**已按你的建议记录 F3-PRE-1：obs 扩展是 F3 的硬前置。**

### 1.2 claw-graph 有事务，但完全没有 CAS

**实测 `claw-graph/src/sqlite_store.ts`**：

| 能力 | 实测 |
|---|---|
| 事务 | ✅ `BEGIN IMMEDIATE`，同刻只一个 |
| 回滚 | ✅ `undoLog` 记 `prev` |
| **CAS / revision** | ❌ **`grep revision\|expectedVersion\|cas\|optimistic` → 0 匹配** |
| 节点类型 | ❌ **`NODE_TYPES = ["task","agent","artifact"]`** |

**⇒ `WorkflowRun` / `Activity` / `Attempt` 都不是合法节点类型。**

**已按你的建议记录 F2-PRE-1，并加了三条门槛（不冲突 / 现有测试绿 / 过 gate 校验）。**

### 1.3 DevClaw 的 44% 是错的，而且我第一遍也查错了

**原始算法**：`(9-5)/9 ≈ 44%` —— 是 stage 数量占比，不是履约率。

**我第一遍只查了 `orchestrator.ts`**，得出「4 个 stage 有分派」。**那是错的。**

**全仓实测**（`src/inbox/*_adapter.ts` + `src/agents/*inbox_agent.ts`）：

| Stage | Adapter | Agent |
|---|---|---|
| plan / code / test / deploy / operate / govern | ✅ | ✅ |
| **build / release / observe** | ✅ | **❌ 无** |

**⇒ 9 个 stage 全部有 adapter；6 个有 agent；3 个有投递无消费。**

**替代表述**：*all 9 declared stages have an inbox adapter; 6 have a corresponding inbox agent; build, release and observe deliver but nothing consumes.*

---

## 2. F1 实现：K-1 / K-2 / K-3

### 2.1 K-2 是你纠正的那条，我按路径覆盖重写了

**你给的语义**：

```
∀p ∈ AllowedCompletionPaths,
  ∀o ∈ ApplicableObligations(p),
    ∃f ∈ ApprovedFulfillments(o) : Satisfied(f, p)
```

**我的实现**（`src/validate/k2.ts`）：

```ts
for (const obligation of obligations) {
  for (const path of paths) {
    let covered = false;
    let best: Evaluation = { ok: false, reason: 'NO_APPLICABLE_FULFILLMENT' };

    for (const alt of obligation.anyOf) {
      const e = evaluateAlternative(alt, path, obligation);
      if (e.ok) { covered = true; break; }
      if (rank(e.reason) > rank(best.reason)) best = e;
    }

    if (!covered) {
      violations.push({
        rule: 'K-2',
        code: best.reason,
        obligationId: obligation.id,
        uncoveredPath: path,          // ← 指出具体路径
        enforcementPoint: ...,
      });
    }
  }
}
```

**`evaluateAlternative` 的四步**：

1. `allOfActivities` 必须都在该路径上（AND）
2. `guardRef.phase === 'runtime'` → **fail closed**（静态不可判，不视为已满足）
3. 顺序约束必须成立
4. **`enforcementPoint`：义务必须在指定时点之前已履行**

### 2.2 你补的 `enforcementPoint`，我用测试证明了它必须单独存在

**我先写了一个「验收晚于部署」的 fixture，以为会触发 `ENFORCEMENT_POINT_VIOLATED`。**

**实际报的是 `ORDER_CONSTRAINT_VIOLATED`** —— 因为我用顺序约束表达了它，**顺序检查先拦住了**。

**改成「无顺序约束 + 一条 `RELEASE → POST_AUDIT → ACCEPTANCE` 的边」后，才真正触发检查点违反。**

**⇒ 顺序约束管「活动先后」，检查点管「义务必须在某时点前履行」。两者不能互相替代。**

**这个区分是你引入 `enforcementPoint` 才存在的。我原来完全没有这个概念。**

### 2.3 K-2 的实测行为

| Fixture | 旧算法（存在性） | 新算法（路径覆盖） |
|---|---|---|
| 有绕过边 | **ACCEPT（错）** | **REJECT** `PATH_WITHOUT_OBLIGATION_COVERAGE` |
| 删绕过边 | ACCEPT | ACCEPT |
| 第二方案覆盖 | ACCEPT | ACCEPT |
| 先发布后审计 | **ACCEPT（错）** | **REJECT** `ENFORCEMENT_POINT_VIOLATED` |

**⇒ 旧算法 4 个里错 2 个。这是代码级证据，不是文档声明。**

### 2.4 K-1：四源并集 + "弱化"的替代定义

**我原来把「弱化」留成未定义（Friday 和 Karen 都指出过）。**

**现在用你的思路：同 id 必须逐字段相同。**

```ts
function obligationSignature(o: Obligation): string {
  return JSON.stringify({
    id: o.id, kind: o.kind, basisRef: o.basisRef,
    enforcementPoint: o.enforcementPoint,
    anyOf: [...].sort(...),   // 规范化后比较
  });
}
```

**测试**：同 id 但删掉 `TEST` 活动 → `OBLIGATION_WEAKENED`。

### 2.5 K-3：我改成了「不破坏等价」而非「禁止裁剪」

**你的裁定**：我的原规则「任何携带义务的活动不得裁剪」过严。

**我的实现**（`src/validate/k3.ts`）：

| 检查 | 内容 |
|---|---|
| **K3-a** | 裁剪后若义务覆盖不成立，归因到"被裁活动是否是某义务履行方案的一部分" |
| **K3-b** | 声明为 REQUIRED 的活动不得出现在裁剪记录里 |
| **K3-c** | 无法归因时 **fail closed** |

**测试 1**：裁掉 `ACCEPTANCE`（它是履行方案的一部分）→ `TRIM_BREAKS_OBLIGATION`，**且归因到 `ACCEPTANCE`**
**测试 2**：裁掉 `LINT`（不参与任何义务）→ **允许通过**

**⇒ 第二个测试是关键：证明 K-3 不是万能拒绝。**

### 2.6 我写代码时撞到的两个 bug

**Bug 1：裁剪会剪断图**

`START → A → RELEASE`，裁掉中间节点 A 后得到 `START`（无出边）+ `RELEASE`（不可达）。

**⇒ 裁剪不是删除，必须"缝合"：每个存活前驱 → 每个存活后继。**

实现为 `stitchTransitions`。

**而且我犯了同一个错误两次**：`trimmedView` 原本自己按"两端都存活"过滤，等于又把图剪断。改成消费编译器缝合后的转换集。

**Bug 2：spec 级义务没有来源**

`composite` 必须是四源并集，我只接了三源（spec 缺失）。

**⇒ 这是 Friday 在 r7 里抓到的同一个回归，我又写回去了。这次是 typecheck 抓到的。**

---

## 3. F2 实现：持久化端口

### 3.1 GP-3 是你纠正我的第二处 P0

**我原来写**：

> 恢复时必须先 `listPendingCommands` **重放**，再决定下一步

**你的纠正**：

> Outbox 保证状态和命令记录同事务写入，**并不保证外部调用的恰好一次副作用**。

**我的实现**（`src/state/memory.ts`）：

```ts
export function recoverPlan(commands: WorkflowCommand[]): RecoveryAction[] {
  return commands.map((command) => {
    switch (command.status) {
      case 'PENDING':
        return { kind: 'DISPATCH', command, requiresAuthorizationCheck: true };
      case 'IN_FLIGHT':
        return { kind: 'RECONCILE', command, reason: '...不得凭超时认定失败' };
      case 'SUCCEEDED':
        return { kind: 'DO_NOT_REEXECUTE', command, reason: '...' };
      case 'FAILED_CONFIRMED':
        return { kind: 'RETRY_PER_POLICY', command };
      case 'UNKNOWN_OUTCOME':
        return { kind: 'ESCALATE', command, reason: '...禁止自动重试' };
      case 'ABANDONED':
        return { kind: 'DO_NOT_REEXECUTE', command, reason: '...' };
    }
  });
}
```

**证明「不是无脑重放」的测试**：

```ts
const kinds = actions.map(x => x.kind);
assert.deepEqual(kinds, ['DISPATCH','RECONCILE','ESCALATE','DO_NOT_REEXECUTE']);
assert.equal(kinds.filter(k => k === 'DISPATCH').length, 1);  // 4 条里只派发 1 条
```

### 3.2 我做了一个你可能不同意的决定

**`PENDING` 也要求 `requiresAuthorizationCheck: true`。**

**理由**：恢复的命令可能是几小时前授权的，**权限可能已收紧、资源可能已变**。

**⇒ 即使是「确定未派发」的命令，派发前也重新授权。**

**这个决定对吗？还是说过度保守？**

### 3.3 CAS 与原子性

| 测试 | 断言 |
|---|---|
| 过期 revision | 抛 `RevisionConflictError` |
| **CAS 失败不留下部分写入** | state / events / commands **逐字节不变** |

**"单事务"在内存实现里体现为：先全部校验，再一次性写入。**

---

## 4. 一个真实的技术限制（会影响后续所有代码）

**Node 24 原生跑 TypeScript 是 strip-only 模式，不支持参数属性。**

```ts
constructor(readonly runId: string)  // ❌ ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX
```

**⇒ 已改为显式字段声明。**

**这意味着 F1–F4 都不能用：enum、namespace、参数属性、装饰器。**

**这是一个约束，不是一次性修补。**

**顺带：`node --test tests/` 在目录模式下不解析 `.ts`，必须用 glob。**

---

## 5. 我现在的诚实清单

### 5.1 已实现的（可复跑）

| 项 | 证据 |
|---|---|
| 编译器（含裁剪缝合） | 19 测试 |
| K-1 / K-2 / K-3 | 其中 K-2 有 4 个 fixture |
| 确定性 Hash（RFC 8785 子集） | 5 个测试 |
| E1 / E6a / E6c / E21 / E22 / E35 | 6 个测试 |
| WorkflowPersistencePort + 内存实现 | 11 测试 |
| CAS / 原子性 / 恢复分类 | 含在内 |

### 5.2 未实现的（明确不在 F1/F2 范围）

| 项 | 为什么 |
|---|---|
| E16–E18（classification 约束） | 推 F3 |
| E24 / E29 / E30–E36（运行时规则） | 需要运行态 |
| **claw-gov 真实对接** | 需要 host PEP，F1 只做了类型 |
| **Predicate 注册表** | **目前是桩，只认一个 schema** |
| SQLite 后端 | 等 claw-graph 扩展 |
| 任何真实副作用处理 | F3 才做 |

### 5.3 我需要你判断的六件事

**Q1. K-3 的归因逻辑（§2.5）方向对吗？**

我是"裁剪后若覆盖不成立，就看被裁活动是否是义务履行方案的一部分"。**但这只是归因，不是证明「没有等价替代」。** 一个真正的等价替代检查需要枚举替代路径——**F1 没做，是不是漏了？**

**Q2. `PENDING` 也要重新授权（§3.2）是否过度保守？**

**Q3. 我把「缝合」实现在编译器里（`stitchTransitions`），而不是在 graph 层。这个位置对吗？**

如果未来 claw-graph 也有裁剪概念，会不会两处都在缝合？

**Q4. `trimmedView` 消费编译器的 transitions 而不是自己过滤——这个依赖关系合理吗？**

它的意思是：**K-2 必须看编译器缝合后的图，不能自己重算。** 但这让 validate 层依赖了 compile 的输出，而不是原始 spec。

**Q5. 我的 `RecoveryAction` 六种动作是否穷尽？**

**Q6. 最重要的一条：我这一轮有没有又在「写文档代替实验」？**

F0 交付物里有两份 markdown（`f0-facts.md` 约 360 行、矩阵约 200 行）。**但 F1/F2 是真的代码。**

**这个比例对吗？还是说 F0 的文档仍然过重？**

---

## 6. 测试输出（可复跑）

```
$ npm test
ℹ tests 30
ℹ suites 9
ℹ pass 30
ℹ fail 0

$ tsc --noEmit
0 errors
```

**真实的 plan hash 样例**：

```
sha256:b4f142cae527a33221780fb707a39d8a7638c27ea21d035affa7cf00a93105f9
```

---

## 7. 我最大的担心

**上一轮你纠正了 K-2，这一轮你又纠正了 GP-3。**

**两次都是同一个模式**：我把"某件事存在"当成了"某件事成立"。

| 次数 | 我的错误 | 你的纠正 |
|---|---|---|
| K-2 | 有履行方案 ⇒ 所有路径都覆盖 | 必须逐路径 |
| GP-3 | 有 outbox 记录 ⇒ 可以重放 | 必须按状态分类 |

**⇒ 我怀疑这一轮还有同类错误，只是我还没看出来。**

**最可能的位置是 K-3 的归因逻辑（Q1）——那里我用"是否出现在履行方案里"判断破坏，这可能又是「存在即成立」。**

**请重点查这一处。**

---

**文档结束。**

> **我的请求：如果这一轮的问题仍然集中在「存在 vs 全部」这个模式上，请直接指出。那说明我需要一个检查清单，而不是再被纠正一次。**
