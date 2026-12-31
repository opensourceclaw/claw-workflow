# K-2 路径覆盖 fixture 集

**用途**：F1 的第一个可执行验收物。证明 K-2 是 **Path Coverage** 而非 **Candidate Coverage**。

## 运行

```bash
node tests/k2-prototype.js
```

退出码 0 = 新算法 4/4 符合期望。

## 四个 fixture

| 文件 | 场景 | 期望 | 旧算法（存在性） |
|---|---|---|---|
| `00-main-illegal-bypass` | 有 `IMPLEMENT→RELEASE` 绕过边 | REJECT `PATH_WITHOUT_OBLIGATION_COVERAGE` | **ACCEPT（错）** |
| `01-var-a-no-bypass` | 删掉绕过边 | ACCEPT | ACCEPT（偶然对） |
| `02-var-b-alt-fulfillment` | FULFILL-B 改用 IMPLEMENT 履行 | ACCEPT | ACCEPT（偶然对） |
| `03-var-c-enforcement-point` | 先发布后审计再验收 | REJECT `ENFORCEMENT_POINT_VIOLATED` | **ACCEPT（错）** |

**旧算法在 4 个里错 2 个** —— 这正是这组 fixture 的价值：它能区分两种实现。

## 两个在构造过程中发现的问题

### 1. 「存在」与「全部」的差别是实质的

主例里计划**包含** `TEST` 和 `ACCEPTANCE`，但同时**允许**绕过它们。存在性检查看不出区别。

### 2. 顺序约束与检查点是两个不同机制（变体 C 第一次写错了）

我最初把「验收晚于部署」写成顺序约束 `{before: RELEASE, after: ACCEPTANCE}`，结果报的是 `ORDER_CONSTRAINT_VIOLATED`，**测不到 enforcementPoint**。

改成「无顺序约束 + 一条 `RELEASE→POST_AUDIT→ACCEPTANCE` 的边」后，才真正触发 `ENFORCEMENT_POINT_VIOLATED`。

**⇒ 顺序约束管「活动间的先后」，检查点管「义务必须在某个时点前已履行」。两者不能互相替代。**

## 未解决的歧义（留给下一轮）

**`allOfActivities: []`（零活动履行）是合法的吗？**

例如「发布前必须有人工审批」，而审批由外部系统完成、不是我们的活动。这种义务能否用空活动集声明？

- 若合法 → K-1 与 K-2 的边界不是我以为的那样
- 若非法 → 那这类义务怎么建模？

**本 fixture 集没有回答这个问题。**
