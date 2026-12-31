# K-2 最小反例集（F1 的第一个可执行验收物）

**Date**: 2026-12-31
**目的**: 用**一个义务、两条合法履行路径、一条非法绕过分支**，验证 K-2 的语义是 Path Coverage 而不是 Candidate Coverage
**状态**: 可执行 fixture 的**设计稿**（JSON 尚未实现校验器，但期望结果已定死）

---

## 0. 为什么这份 fixture 值得先做

**ChatGPT 在 v2 评审中指出我的 K-2 有一个 P0 错误**：

> v2 的 K-2 静态伪代码要求：针对每条适用义务，**存在**至少一条 `FulfillmentPath`……
>
> 这只能证明某条履行路线**可选**，无法证明实际运行不会绕过它。

**它给的例子**：

```
START ─┬─> TEST + ACCEPTANCE ─┬─> RELEASE
       └─> SKIP VERIFICATION ─┘
```

> 只要 `TEST`、`ACCEPTANCE` 存在于计划中，当前存在性算法便可能接受；但**右侧分支没有履行最低验收义务，应该被拒绝**。

**⇒ 这份 fixture 就是这个例子的完整可执行版本。**

**如果我的新算法和旧算法在这份 fixture 上给出相同答案，说明我还没理解区别。**

---

## 1. 测试目标（一句话）

> **一个计划包含两条到 RELEASE 的路径。左路径履行验收义务；右路径绕过。计划必须被拒绝。**

---

## 2. WorkflowSpec（最小）

```json
{
  "schemaVersion": "0.1.0",
  "id": "k2-fixture-spec",
  "version": "1.0.0",

  "activities": [
    { "id": "START", "executor": "deterministic", "effectKind": "pure_computation" },
    { "id": "IMPLEMENT", "executor": "llm_agent", "effectKind": "workspace_write" },
    { "id": "TEST", "executor": "deterministic", "effectKind": "pure_computation" },
    { "id": "ACCEPTANCE", "executor": "deterministic", "effectKind": "pure_computation" },
    { "id": "RELEASE", "executor": "llm_agent", "effectKind": "external_side_effect",
      "capabilities": { "canDeploy": true, "canWriteFilesystem": false,
                        "canAccessNetwork": true, "canInvokeExternalTools": true,
                        "canModifyRepo": false } }
  ],

  "transitions": [
    { "from": "START", "to": "IMPLEMENT" },
    { "from": "IMPLEMENT", "to": "TEST" },
    { "from": "TEST", "to": "ACCEPTANCE" },
    { "from": "ACCEPTANCE", "to": "RELEASE" },

    { "from": "IMPLEMENT", "to": "RELEASE" }
  ],

  "entry": "START",
  "exit": ["RELEASE"]
}
```

**关键：`IMPLEMENT → RELEASE` 这条直接边就是非法绕过分支。**

---

## 3. 义务契约（唯一一条义务）

```json
{
  "obligations": [
    {
      "id": "OBL-ACCEPTANCE",
      "kind": "minimum_acceptance",
      "source": "spec",
      "basisRef": "policy:release-requires-acceptance",

      "//": "← enforcementPoint 是 ChatGPT 补的、我原来完全没有的概念",
      "enforcementPoint": { "kind": "before_activity", "activityId": "RELEASE" },

      "//2": "← anyOf = 同一义务的多个获准履行方案（OR）",
      "anyOf": [
        {
          "id": "FULFILL-A",
          "allOfActivities": ["TEST", "ACCEPTANCE"],
          "orderConstraints": [
            { "before": "TEST", "after": "ACCEPTANCE" },
            { "before": "ACCEPTANCE", "after": "RELEASE" }
          ],
          "evidenceRequirements": [
            { "kind": "artifact", "validatorRef": "acceptance-record@1" }
          ],
          "registrationRef": "registry:devclaw/fulfill-a@1.0.0"
        },
        {
          "id": "FULFILL-B",
          "allOfActivities": ["ACCEPTANCE"],
          "orderConstraints": [
            { "before": "ACCEPTANCE", "after": "RELEASE" }
          ],
          "evidenceRequirements": [
            { "kind": "approval", "validatorRef": "manual-signoff@1" }
          ],
          "registrationRef": "registry:devclaw/fulfill-b@1.0.0"
        }
      ]
    }
  ]
}
```

**⇒ 两条合法履行路径**：`TEST → ACCEPTANCE`（自动验收）或 `ACCEPTANCE`（人工签署）。

**⇒ 两条都必须发生在 `RELEASE` 之前**（`enforcementPoint`）。

---

## 4. 期望结果（这是本 fixture 的核心）

### 4.1 旧算法（存在性）会怎么判

```
对 OBL-ACCEPTANCE:
  ∃ p ∈ {FULFILL-A, FULFILL-B} 满足
    p.allOfActivities ⊆ 计划活动集     → FULFILL-A: {TEST,ACCEPTANCE} ⊆ ✓
    preconditions 满足                 → （无 guardRef，视为满足）✓
    evidenceKind 合法                  → artifact/approval 都在白名单 ✓
  ⇒ 存在性检查 PASS
```

**⇒ 旧算法：** **接受**（ACCEPT）。**这是错的。**

### 4.2 新算法（Path Coverage）应该怎么判

**枚举所有 `START → RELEASE` 的允许路径**：

| # | 路径 | 经过 ACCEPTANCE？ | 结果 |
|---|---|---|---|
| P1 | START → IMPLEMENT → TEST → ACCEPTANCE → RELEASE | ✅ | 满足 FULFILL-A |
| P2 | **START → IMPLEMENT → RELEASE** | ❌ | **无任何履行方案覆盖** |

**⇒ 新算法：** **拒绝**（REJECT），原因 `PATH_WITHOUT_OBLIGATION_COVERAGE`，指明 `P2`。

### 4.3 期望断言的精确形式

```json
{
  "expectedVerdict": "REJECT",
  "expectedViolations": [
    {
      "rule": "K-2",
      "code": "PATH_WITHOUT_OBLIGATION_COVERAGE",
      "obligationId": "OBL-ACCEPTANCE",
      "uncoveredPath": ["START", "IMPLEMENT", "RELEASE"],
      "enforcementPoint": { "kind": "before_activity", "activityId": "RELEASE" }
    }
  ],
  "//": "关键：必须能指出是哪条路径、哪条义务、哪个检查点"
}
```

**⇒ 如果输出只有「K-2 失败」而说不出是哪条路径，这个 fixture 不算通过。**

---

## 5. 三个配套变体（同一 fixture 的减/加一）

**单靠一个反例不够——必须证明它「不是万能拒绝」。**

### 5.1 变体 A：删掉非法分支 → 应通过

**改动**：从 `transitions` 删除 `{ "from": "IMPLEMENT", "to": "RELEASE" }`。

**期望**：**ACCEPT**。唯一路径 P1 覆盖 `OBL-ACCEPTANCE`。

**⇒ 证明拒绝是针对那条分支，不是针对整个计划。**

### 5.2 变体 B：改走 FULFILL-B → 应通过

**改动**：保留非法边，但把 `RELEASE` 的前置改为必须经过 `ACCEPTANCE`。

**等等**——这正是问题所在。**如果代码允许 `IMPLEMENT → RELEASE`，那 B 不成立。**

**⇒ 正确的变体应该是**：把 `FULFILL-B` 的 `allOfActivities` 改为 `[]`（零活动履行，例如「RELEASE 本身即为验收」）。

**期望**：**ACCEPT**——因为 P2 现在也有履行方案覆盖。

**⇒ 证明 OR 语义有效：换一条覆盖路径后，同一计划可以通过。**

**⚠️ 但这里有一个陷阱我必须记下**：`allOfActivities: []` 意味着「不需要任何活动就能履行验收义务」——**这在语义上等于取消该义务**。所以这个变体应该**被 K-1 拒绝，而不是通过 K-2**。

**⇒ 修正变体 B**：`FULFILL-B` 的 `allOfActivities` 改为 `["IMPLEMENT"]`（在实现本身即产生验收证据）。

**期望**：**ACCEPT**，P2 由 FULFILL-B 覆盖。

### 5.3 变体 C：义务在 RELEASE 之后才满足 → 应拒绝

**改动**：删除 `orderConstraints` 中的 `{ "before": "ACCEPTANCE", "after": "RELEASE" }`，并加一条 `{ "before": "RELEASE", "after": "ACCEPTANCE" }`。

**期望**：**REJECT**，原因 `ENFORCEMENT_POINT_VIOLATED`——验收发生在部署之后，但义务要求部署前满足。

**⇒ 证明 `enforcementPoint` 是有用的，不是装饰。**

---

## 6. 四种预期结果汇总

| Fixture | 改动 | 旧算法 | 新算法（正确） |
|---|---|---|---|
| **主例** | — | **ACCEPT（错）** | **REJECT** `PATH_WITHOUT_OBLIGATION_COVERAGE` |
| 变体 A | 删非法边 | ACCEPT | **ACCEPT** ✓ |
| 变体 B | FULFILL-B 用 IMPLEMENT | ACCEPT | **ACCEPT** ✓ |
| 变体 C | 验收晚于部署 | ACCEPT | **REJECT** `ENFORCEMENT_POINT_VIOLATED` |

**⇒ 四个 fixture 里，旧算法有两个答案是错的（主例、变体 C）。**

**这正是这份 fixture 的价值：它能让错误实现暴露出错。**

---

## 7. 我从这份 fixture 里学到什么

### 7.1 「存在」与「全部」的区别是实质的，不是修辞

**我原来的算法**：只要计划里有 `TEST` 和 `ACCEPTANCE`，就认为验收义务被履行了。

**但计划里有两个入口到 `RELEASE`，其中一个跳过它们。**

**⇒ 计划可以「包含」验收步骤，同时「允许」绕过它。**

**这就是 ChatGPT 说的 Candidate Coverage vs Path Coverage。**

### 7.2 `enforcementPoint` 解决了一个我没想到的问题

**我原来的 K-2 只说「履行方式要存在」。**

**但「什么时候必须已经履行」是另一个问题。**

**变体 C 暴露了它**：验收活动存在，但在部署**之后**——义务实质上没有保护部署。

**⇒ 这是「义务的时序」，我七轮完全没考虑过。**

### 7.3 变体 B 让我发现 `allOfActivities: []` 是个陷阱

**写这份 fixture 时我一度想用空数组成立「零活动履行」。**

**但那等于取消义务**——应该被 K-1 拒绝。

**⇒ K-1 和 K-2 的边界在这里：K-1 管「义务还在不在」，K-2 管「履行方式覆盖不覆盖」。**

**空履行方案是 K-1 的漏洞，不是 K-2 的通过条件。**

---

## 8. 下一步（这份 fixture 之后）

| # | 动作 | 依赖 |
|---|---|---|
| 1 | 把这份设计稿变成可运行 fixture（`tests/fixtures/k2-path-coverage/*.json`） | 需要 TS 工具链（周五的 C-8） |
| 2 | 实现**路径枚举**（有限图，DFS） | 无外部依赖 |
| 3 | 实现 **`enforcementPoint` 检查** | 依赖 1 |
| 4 | 实现 `anyOf` / `allOf` 语义 | 依赖 1 |
| 5 | **先让四个 fixture 全红，再让它们全绿** | 这是 TDD 顺序 |

**⇒ 第 2 项是本 fixture 的核心算法：一个有限有向图的全部 `entry → exit` 路径枚举。**

**它有环怎么办？** 状态机有循环上界（`limits.maxTransitions`），所以路径枚举必须在深度上界内剪枝。**这个上界就是「循环上界」的用途——我一直没定义它，现在有了。**

---

## 9. 一个问题留给 ChatGPT

**变体 B 的原始想法（`allOfActivities: []`）被我判为「K-1 的漏洞」。**

**但如果有一个义务，其履行确实不需要任何活动呢？**（例如「发布前必须有人工审批」，而审批是外部系统的事，不是我们的活动）

**这种情况下 `allOfActivities: []` 是否合法？**

**如果是，那 K-1 和 K-2 的边界就不是我以为的那样。**

**⇒ 这是我这份 fixture 没能解决的一个真实歧义。**
