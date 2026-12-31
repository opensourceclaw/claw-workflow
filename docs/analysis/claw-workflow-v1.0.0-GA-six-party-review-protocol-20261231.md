# 六方联合评审的汇总规则与最终方案形成方法

**Date**: 2026-12-31
**Purpose**: 定义六方评审意见如何合并成 claw-workflow v1.0.0 的最终总体方案
**Status**: **规则先行** — 在收到任何席位回执之前定好，避免事后按立场拉扯

---

## 0. 为什么要先定规则

**六方评审最可能的失败模式不是「没人给意见」，是「六份意见互相冲突，无法合并」。**

**⇒ 必须在收意见之前说清楚**：

1. 意见怎么分类
2. 冲突怎么裁
3. 谁有否决权
4. 什么算「最终方案」

---

## 1. 六方的角色与否决权

| 方 | 视角 | 否决权范围 |
|---|---|---|
| **Jarvis**（ArchitectAgent） | 自我审计 + 架构 | **对契约一致性有否决权**（作者对制品的最后责任） |
| **Friday**（CodeAgent） | 可实现性 | **对「写不出来」有否决权**（不可实现的条款必须改） |
| **Karen**（TestAgent） | 可测试性 | **对「不可证伪」有否决权**（不可测的判据不能作为验收） |
| **Edith**（ReleaseAgent） | 发布与运维 | **对「发布语义不清」有否决权**（但不阻塞 G0-A） |
| **Vision**（AdvisoryAgent） | 设计连贯性 | **只有建议权，无否决**（第二签角色，不承担 SubStage） |
| **ChatGPT**（外部） | 该不该做 | **只有建议权，无否决**（但建议权重最高，见 §4.3） |

### 1.1 为什么这样分

- **有否决权的三方（Jarvis/Friday/Karen）都对「能否交付」负责**
- **无否决权的两方（Vision/ChatGPT）看的是「该不该」，不是「能不能」**

**⇒ 不该由「觉得不该做」来否决「能够做」；但「觉得不该做」必须被记录并上交 Peter。**

---

## 2. 意见的三分类（关键）

**每一条意见必须归入且只归入一类：**

### 类别 A：制品问题（Blocking or Non-blocking）

**定义**：r7 里的具体错误、遗漏、矛盾。

| 子类 | 判据 | 处理 |
|---|---|---|
| **A-1 阻塞** | 条款写不出来 / 不可测 / 明确错误 | **必须改，进 r8 或直接进 G0-A 设计** |
| **A-2 非阻塞** | 表述不清、可以后续补 | 记入待办，不阻塞开工 |

### 类别 B：过程问题

**定义**：不是 r7 的内容问题，是**做事方式**的问题（顺序、方法、自检机制）。

**例**：我自审里说的「G0-C 排在第三，应该先做探针」。

| 处理 | 说明 |
|---|---|
| **不阻塞开工** | 过程问题不影响 r7 是否正确 |
| **但必须由 Peter 裁定** | 因为它改变的是「接下来怎么干」，不是「这份文档对不对」 |

### 类别 C：定位问题

**定义**：不是对不对，是**该不该**（这个项目是否值得做、是不是窄库、开源是否可行）。

| 处理 | 说明 |
|---|---|
| **不改文档** | 改文档解决不了定位问题 |
| **上交 Peter 决策** | 这是 ProductOwner 的判断 |

---

## 3. 冲突裁决规则

### 3.1 同类冲突（A vs A）

**两位评审对同一条款给出相反判断**：

| 情形 | 裁决 |
|---|---|
| 一方说有错，另一方说没错 | **按「有错」处理**（保守优先，避免漏掉真缺陷） |
| 一方说要改 X，另一方说要改 Y（不同改法） | **由 Jarvis 裁定**，并写明为什么没选另一个 |

**原则：宁可多改一处，不可漏掉一处。**

### 3.2 跨类冲突（A vs B/C）

**有人说「条款有错」（A），有人说「这整套不该做」（C）**：

**⇒ 不冲突，分别处理**：
- A 类照改（如果有）
- C 类上交 Peter

**禁止用 C 类意见否掉 A 类修正**（「反正不该做，别修了」是错误推理——如果要做就得对）。

### 3.3 否决 vs 建议

| 情形 | 裁决 |
|---|---|
| Friday 说 BLOCK（写不出来）+ ChatGPT 说「继续 G0」 | **Friday 赢**（写不出来就是写不出来） |
| Karen 说 BLOCK（不可测）+ Vision 说「设计自洽」 | **Karen 赢**（自洽但不测等于没承诺） |
| Edith 说 BLOCK（发布不清）+ 其他人说 ACCEPT | **Edith 赢，但不阻塞 G0-A**（发布问题可以后补，但要记录） |
| Vision/ChatGPT 说「不该做」+ 三个否决方说 GO | **继续，但把「不该做」的意见原样写进最终方案的风险节** |

### 3.4 一致同意时的例外

**如果六方全部 ACCEPT，仍然不能直接开工。**

**必须核对**：是否有任何一方**没有真正评审**（只写「已阅」）。

**⇒ 空洞的回执不算同意，算缺席。**

---

## 4. 最终方案的形成步骤

### Step 1：收齐回执（门槛）

**六方回执路径**：

| 方 | 回执路径 | 状态 |
|---|---|---|
| Jarvis | `docs/analysis/review-jarvis-self-audit-20261231.md` | ✅ **已交** |
| Friday | `inbox/inbox-results/receipt-friday-claw-workflow-v100-implementability-20261231.md` | ⏳ 待触发 |
| Karen | `inbox/inbox-results/receipt-karen-claw-workflow-v100-testability-20261231.md` | ⏳ 待触发 |
| Edith | `inbox/inbox-results/receipt-edith-claw-workflow-v100-release-20261231.md` | ⏳ 待触发 |
| Vision | `inbox/inbox-design-review/receipt-vision-claw-workflow-v100-coherence-20261231.md` | ⏳ 待触发 |
| ChatGPT | `docs/analysis/claw-workflow-v1.0.0-GA-final-joint-review-external-opinion-2026-12-31.md` | ✅ **已交（先做探针）** |

**⇒ 缺任何一份，不进入 Step 2。**

### Step 1.5：已收三方的一句话结论

| 方 | Verdict | 一句话 |
|---|---|---|
| **Jarvis** | ACCEPT WITH CONDITIONS | 制品够开工；但 G0-C（价值）排在第三是顺序错误，建议先做 3–5 天探针 |
| **Edith** | ACCEPT WITH CONDITIONS | 发布侧可接纳；但 G0-A 出口缺「冻结物定义」；发现**4 处文档自相矛盾**（已修）+ G-01~G-14 缺口清单 |
| **ChatGPT** | **先做探针（G0-0）** | 批准 G0-0；**G0-A/B 完整工程 defer**；**公共 API Freeze defer**；**v1.0.0-GA 不批准** |

**三方共同点（重要）**：**都认为应该先验证价值，再投入完整工程。** 没有人说「直接做 G0-A」。

**ChatGPT 对我三处判断的纠正**（都是对的）：

| # | 我说的 | 实际 |
|---|---|---|
| 1 | 42.2% 是「最薄弱的一环」 | **35.9% 更低**；且我们不做 Resource Monitoring，**不应宣称补可观测性缺口** |
| 2 | G0-0 探针是为了检验「手写 spec 是否比 LangGraph 清楚」 | **这个理由不够**——编译器的价值在「阻止非法裁剪、保持义务、生成确定性计划」，不在 DSL 简洁性 |
| 3 | G0-A 出口 = 36 条规则可编译 | **不应以实现全部 36 条规则作为 G0 前置条件** |

### Step 2：分类归档

把六份意见的每一条打上 `A-1 / A-2 / B / C` 标签。

**产出**：一张**意见总表**（不是六份文档，是六份的合并表）。

### Step 3：按规则裁决冲突

用 §3 的规则处理冲突。

**产出**：**裁决记录**（哪条冲突、谁赢、为什么）。

### Step 4：形成三份交付物

**最终总体方案不是一个文档，是三份：**

| # | 交付物 | 内容 | 谁批 |
|---|---|---|---|
| **①** | **r8 计划（如需）** | 只包含 A-1 阻塞项的修正 | Jarvis 起草 |
| **②** | **G0 执行方案** | 顺序、探针、门槛、验收证据 | Peter 批 |
| **③** | **风险与分歧记录** | 未采纳的意见 + 为什么 + 谁提的 | Peter 知悉 |

**⇒ 关键区分**：
- ① 是「文档怎么改」
- ② 是「活怎么干」
- ③ 是「谁不同意什么」

**三者不能混成一个文档**——混了就变成 r8、r9、r10 无限延伸。

### Step 5：Peter 决策

**Peter 需要做的三个决定**（不是审文档）：

| # | 决定 | 选项 |
|---|---|---|
| **D1** | **是否采纳 G0-0 廉价探针（我的建议）** | 采纳 / 不采纳 / 改成别的顺序 |
| **D2** | **G0-A 是否现在开始** | 现在开始 / 等探针结果 / 等 r8 |
| **D3** | **C 类（定位）意见如何处理** | 采纳并调整叙事 / 暂不处理 / 暂停项目 |

---

## 5. 什么算「最终方案」

**避免无限延伸的判据**：

**最终方案成立当且仅当**：

1. **A-1 阻塞项全部有处置**（改 / 明确不改并说明理由）
2. **三份交付物齐**（r8 / G0 执行方案 / 风险与分歧记录）
3. **Peter 做了 D1–D3 三个决定**

**⇒ 此后不再有「第五轮/第六轮评审」。**

**如果之后又发现 A-1 级问题，处理方式是：直接进 G0-A 的迭代，不再出 r9。**

**理由**：r7 已经写了两万五千行，再写下去是逃避实现。

---

## 6. 我的预判（写在收意见之前，便于事后核对）

**我预测六方会给什么**：

| 方 | 我猜的 Verdict | 我猜的主要意见 |
|---|---|---|
| Jarvis | ACCEPT WITH CONDITIONS | G0-C 顺序应提前（已写） |
| **Friday** | **BLOCK 或 ACCEPT WITH CONDITIONS** | **E19d 不可实现 / 36 条规则太多 / 有重复** |
| **Karen** | **ACCEPT WITH CONDITIONS** | **部分规则不可证伪；`CLOSED_UNRESOLVED` 「没被读成失败」难以测试** |
| Edith | ACCEPT WITH CONDITIONS | 安全切换点未定义；旧 Run 与新代码问题 |
| Vision | ACCEPT WITH CONDITIONS 或 BLOCK | 「是否已变成缝合怪」；`requiredInvariants` vs `OMITTED_BY_PROFILE` 矛盾 |
| ChatGPT | 「先做探针」或「收缩范围」 | 47% 不做 → 不是框架；开源可行性存疑 |

**⇒ 写在这里是为了事后核对我的判断力。如果全错，说明我对自己的设计理解不足。**

---

## 7. 现在需要 Peter 做的事

**四份任务书已就位，但席位不会自己醒。**

| # | 需要 Peter 做 |
|---|---|
| 1 | **通知 Friday 扫 `inbox/inbox-code/`** |
| 2 | **通知 Karen 扫 `inbox/inbox-test/`** |
| 3 | **通知 Edith 扫 `inbox/inbox-release/`** |
| 4 | **通知 Vision 扫 `inbox/inbox-design-review/`** |
| 5 | **把 `docs/analysis/claw-workflow-v1.0.0-GA-r7-external-review-package-20261231.md` 交给 ChatGPT** |
| 6 | 回执齐后告诉我，我做分类归档与裁决 |

**⇒ 按 2026-12-25 的规矩：我不启动任何席位 runtime。派单=任务书进 inbox；唤醒是 owner 的协调步骤。**

---

## 7.5 关于 `inbox/` 的入库约定

**claw-workflow 的 `.gitignore` 第 26 行**：

```
# Inbox: acceptance evidence is local-only by design.
inbox/
```

**⇒ 任务书与席位回执按设计不入库（本地工作件）。**

**但有两类必须入库**：

| 类别 | 入库位置 |
|---|---|
| **我的评审**（我是汇总者，不是被派遣的席位） | `docs/analysis/review-jarvis-self-audit-20261231.md` |
| **汇总规则与最终方案** | `docs/analysis/` |

**⇒ 席位回执留在 inbox（本地）；合并后的结论入库。**

**这也意味着：如果换机，席位回执会丢失，但结论不会。** 这是可接受的取舍——回执是一次性证据，结论才是资产。

---

## 8. 已交付清单

| # | 文件 | 状态 |
|---|---|---|
| 1 | `inbox/inbox-code/task-friday-claw-workflow-v100-final-review-20261231.md` | ✅ |
| 2 | `inbox/inbox-test/task-karen-claw-workflow-v100-final-review-20261231.md` | ✅ |
| 3 | `inbox/inbox-release/task-edith-claw-workflow-v100-final-review-20261231.md` | ✅ |
| 4 | `inbox/inbox-design-review/task-vision-claw-workflow-v100-final-review-20261231.md` | ✅ |
| 5 | `docs/analysis/review-jarvis-self-audit-20261231.md` | ✅ **我的评审已交（入库）** |
| 6 | `docs/analysis/claw-workflow-v1.0.0-GA-r7-external-review-package-20261231.md` | ✅ ChatGPT 卷 |
| 7 | 本文件（汇总规则） | ✅ |

**⇒ 六方里 1 方已交（我），1 方待 Peter 转交（ChatGPT），4 方待唤醒。**
