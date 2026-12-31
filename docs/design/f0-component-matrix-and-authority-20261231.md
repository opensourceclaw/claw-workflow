# F0 交付物：组件现状矩阵 + 权威数据责任表

**Date**: 2026-12-31
**状态**: F0 的 ① 现状矩阵 与 ② 权威责任表 草案
**方法**: 读源码与 `package.json`，**不采信 README 宣称**

---

## 标注约定（ChatGPT 要求的五层）

| 标记 | 含义 |
|---|---|
| **L1 公开可见** | GitHub 组织页列示，有 package.json |
| **L2 源码可读** | 本地有源码，接口可核查 |
| **L3 有测试** | 仓库含测试目录 |
| **L4 构建产物** | 有 `dist/` |
| **L5 跨组件实测** | **本轮无任何组件达到此层** |

**⚠️ L1–L4 都不等于「运行通过」或「已集成」。L5 是本项目要产出的东西。**

---

## 1. 组件现状矩阵

| 组件 | 版本 | L1 | L2 | L3 | L4 | 关键事实 | 与本项目的关系 |
|---|---|---|---|---|---|---|---|
| **claw-cog** | 7.1.0 | ✅ | ✅ | ✅ | ✅ | 意识层（GNWT） | 可选（Activity 内使用） |
| **claw-ctx** | 6.24.1 | ✅ | ✅ | ✅ | ✅ | 上下文引擎 | 可选（Activity 内使用） |
| **claw-decision** | 0.1.0 | ✅ | ✅ | ❌ | ✅ | **40 行占位，无 API**；自述 `bootstrap-scaffolded-not-implemented` | DecisionPort **provisional** |
| **claw-eva** | 2.10.0 | ✅ | ✅ | ✅ | ✅ | **有 owner 契约** `evaluation_result.ts`，`CanonicalVerdict` 四值 | EvaluationPort（vendored + drift lock） |
| **claw-gov** | 7.9.0 | ✅ | ✅ | ✅ | ✅ | `checkPermission(action, params?)` → `PermissionResult` | GovernancePort（适配，不改它） |
| **claw-graph** | 0.17.0 | ✅ | ✅ | ✅ | ✅ | `BEGIN IMMEDIATE` 事务 + undoLog；**无 CAS**；`NODE_TYPES = [task, agent, artifact]` | GraphPersistencePort（需自建 CAS） |
| **claw-mem** | 8.0.0 | ✅ | ✅ | ✅ | ✅ | 三层记忆 | 可选 |
| **claw-obs** | 2.7.0 | ✅ | ✅ | ✅ | ✅ | **11 个工具；事件模型只有 2 种**（stall / budget）；**无 Trace Context** | ObservabilityPort（**FAM-007 差距大**） |
| **claw-rl** | 6.8.3 | ✅ | ✅ | ✅ | ✅ | 自我改进 | 可选 |
| **claw-rsi** | 6.13.2 | ✅ | ✅ | ✅ | ✅ | 递归自我改进 | 可选 |
| **claw-sec** | 2.6.0 | ✅ | ✅ | ✅ | ❌ | 安全模块（**无 dist**，TS 直消费） | 可选 |
| **claw-workflow** | 0.0.0 | ✅ | ✅ | 🟡 | ✅ | **`src/` 仅 39 行占位**；`tests/` 是 2026-12-31 新建的 K-2 fixture | **本项目** |

### 1.1 三条必须记录的差异

| # | 差异 | 影响 |
|---|---|---|
| **D-1** | ChatGPT 报告说 claw-mem 组织页是 **v8.0.1**，本地是 **8.0.0** | 可能是未推送提交或组织页更新；**不假设哪个对** |
| **D-2** | 原审计说 DEPLOY/OPERATE/OBSERVE「**目录从未创建**」，实测**目录已存在但从未使用** | 「缺件」vs「有壳无电」是不同问题 |
| **D-3** | `claw-obs` 与 `claw-sec` 的 `main` 指向 **TS 源文件**（非 `dist/`） | 与 claw-graph 等的消费方式不同，打包/升级需分别验证 |

---

## 2. 权威数据责任表

**这是 F0 的核心交付物。每一类数据必须恰有一个权威。**

| 数据类别 | 权威 | 本项目（claw-workflow）能做什么 | 明确禁止 |
|---|---|---|---|
| **流程语义**（activities / transitions / entry / exit） | **claw-workflow** | 定义、编译、校验 | — |
| **领域剖面**（Profile / selector） | **宿主**（DevClaw 等） | 提供 schema 机制，不写具体值 | 写死 DevClaw 的三轴 |
| **有效执行计划**（EffectiveWorkflowPlan） | **claw-workflow** | 编译产出 + contentHash | — |
| **受保护动作的授权** | **宿主 PEP + claw-gov** | 发起 `GovernanceRequest`，保留引用 | 自己颁发权限；缓存 allow |
| **真实工具副作用** | **宿主 Runtime** | 不执行，不伪造结果 | 代执行 |
| **权威执行事实与证据本体** | **Ledger / 宿主证据系统** | 只产出 `EvidenceRef` 引用 | 做第二写入者 |
| **审计事实** | **Ledger（同上）** | 引用 | 用遥测代替审计 |
| **评估结论** | **claw-eva** | 提供 mapper（`source: 'workflow'`）+ Handoff | 自行宣布合格 |
| **运行状态与谱系** | **claw-graph**（阶段 B 后） | 投影；阶段 A 不写权威 | 未验证 CAS 即宣称等价 Durable Engine |
| **遥测（Trace/Metrics/Logs）** | **claw-obs** | 发事件 | 让 obs 成为第二套审计权威 |
| **决策建议** | **claw-decision** | 采纳/拒绝 advice | 把建议当许可 |
| **上下文 / 记忆** | **claw-ctx / claw-mem** | 按需取用 | 复制其数据库 |
| **流程状态的自有持久化** | **claw-workflow**（仅 `RunBinding` 冻结信息） | 只存版本引用 | 成为第二份执行状态权威 |

### 2.1 三处「双权威」风险（F0 重点警示）

| # | 风险 | 现状 | 处理 |
|---|---|---|---|
| **R-1** | **运行状态**：`claw-graph` 与旧 DevClaw Harness 可能同时写 | **当前 graph 无 CAS，无法防冲突** | 阶段 A 明确 graph 只做投影；迁移前必须有 CAS |
| **R-2** | **遥测 vs 审计**：`claw-obs` 的 JSONL 若被当审计证据 | obs 只有 2 种事件、无持久保证 | 双通道：Reliable Audit 走 Ledger，Best-effort 走 obs |
| **R-3** | **评估**：kernel 的 mapper 若被当 eva 结论 | 已改为 `source: 'workflow'` | 保持；eva 才是 `source: 'eva'` |

---

## 3. 未核实事项（显式标注）

| # | 项 | 为什么未核实 |
|---|---|---|
| 1 | **claw-obs 实际运行行为** | 只读了源码，未启动 |
| 2 | **claw-graph SQLite 在真实并发下的表现** | 未做故障注入 |
| 3 | **claw-gov 的 `checkPermission` 真实语义** | 只读了类型签名，未跑 |
| 4 | **claw-eva 的 `EvaluationResult` 跨仓漂移锁是否真的生效** | 未跑 cog/rl 的 drift 测试 |
| 5 | **claw-mem 8.0.0 vs 8.0.1 的差异（D-1）** | 未知 |
| 6 | **任何跨组件集成** | **本轮零 L5 证据** |
| 7 | **「44%」是否曾经有过更精确的算法** | 只找到 `(9-5)/9` |

---

## 4. F0 的结论

**F0 的目的不是产出文档，是产出「哪些是事实、哪些是假设」。**

**⇒ 三个原假设被推翻，一个被加强：**

| 假设 | F0 结论 |
|---|---|
| claw-obs 能做 Trace 关联 | ❌ **只有 2 种事件，无 Trace Context** |
| claw-graph 能直接当持久化底座 | ⚠️ **有事务，无 CAS；节点类型只有 3 种** |
| DevClaw 有 5 个 stage 在生产 | ❌ **4 个有分派代码**；三个目录「有壳无电」 |
| 项目动机成立 | ✅ **且更强**——不是缺件，是有壳无电 |

**⇒ 这四项里，前两项直接改变 F2/F3 的工作量；第三项改变动机的表述方式；第四项确认方向。**

---

## 5. 三项决策（Peter 已裁定）

### 5.1 DEC-1：claw-obs 的 Trace 缺口 → **采纳 A**

**决定：扩展 claw-obs，补 10+ 事件类型与 Trace Context。**

**这不是 claw-workflow 的工作，但它是 F3 的前置条件。**

| 项 | 内容 |
|---|---|
| 谁做 | **claw-obs 仓库**（不是 claw-workflow） |
| 依赖 | F0 已核实 obs 现状（11 工具 / 2 事件类型 / 无 Trace Context） |
| 对 F3 的影响 | **obs 扩展是 F3 的硬前置**，否则「跨组件 Trace 关联」不成立 |
| 需要的新 ADR | **FAM-007 的 obs 侧实现清单**（12 种 eventType + traceId/spanId/parentSpanId + effectivePlanHash/activityId/attemptId） |
| 风险 | obs 是 TS 直消费（`main` 指向 `.ts`），扩展时要保证 cog/rl 等现有消费者不破 |

**⇒ 记录为 F3 的前置依赖 F3-PRE-1。**

### 5.2 DEC-2：claw-graph 节点类型 → **采纳 A**

**决定：扩展 `NODE_TYPES`，新增 workflow 相关节点类型。**

| 项 | 内容 |
|---|---|
| 谁做 | **claw-graph 仓库**（不是 claw-workflow） |
| 需要新增 | `workflow_run` / `activity` / `activity_attempt`（至少三个） |
| 侵入性 | **修改 `src/model.ts:24` 的 `NODE_TYPES` + `NodeTypeSchemas` + `PREDICATE_DEFS`** |
| 需要的新 ADR | **FAM-003 的扩展清单**：新节点类型、schema、允许的谓词（边类型） |
| 兼容风险 | graph v0.17.0 的 `Community` / `evolution` / `evidence` 等模块可能假设只有三种类型 |

**⇒ 记录为 F2 的前置依赖 F2-PRE-1。**

**⚠️ 但注意**：DEC-2 的 A 选项意味着**直接改 claw-graph**。这与「不侵入」的原则有张力。

**必须同时满足的条件**（否则退回 B）：
1. 新节点类型不与现有三类型冲突
2. 现有测试全绿
3. 用 `attrs` + TypeBox schema 校验，不绕过 gate

### 5.3 DEC-3：「44%」的替代表述 → 待继续核查后定稿

**见 §6 的精确重算。**
