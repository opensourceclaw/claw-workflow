# F0 现状核验报告（G0-ADR 事实附件）

**Date**: 2026-10-26 22:36 ｜ **核验人**: Friday ｜ **对应**: roadmap §13「仓库初始化前的实际检查」+ §14 待决问题

## 1. claw-flow 仓库状态（问题清单 #8 相关）

- **git 仓**：2026-10-26 20:04 由 Friday 初始化（此前**无版本控制**），首次快照 `5ea36bf`；当前 HEAD 含家族综述与网络原语移除两个 docs commit。
- **`src/`**：**空**（0 文件）——「T0 血缘抽取/漂移锁已完成」的说法**在代码面不成立**：未找到任何 ledger 内核移植、sole-writer、漂移锁的实现或 sha256 双侧比对工件；`docs/research/literature/2026-09-24-…lineage…md` 是**设计/文献记录**，不是可运行资产。
- ⚠️ **修正一处路线图引述**：§1.1「10-26 家族说明记载 T0 血缘抽取/漂移锁已完成」应更正为「T0 **设计完成、实现未开始**」——待决问题 #8 的答案因此更严峻：旧定位下 claw-flow 连第一个原语都没落地，这反而是转向的额外论据。

## 2. DevClaw 流程基线（问题清单 #1）

- **SubStage 实数 = 28**（非 27）：plan, requirements, architecture, iteration-planning, detailed-design, design-review, implementation, code-review, unit-test, build-compile, integration-test, security-scan, testing, e2e-scenarios, performance-test, acceptance, l25-autopr, git-commit, release-approval, github-release, npm-publish, deploy, deploy-verify, operate, health-check, observe, metrics-collect, govern, rsi-trigger（`SubStageRegistry.ts` 实测；`rsi-trigger` 为 2026-10-26 v10.8.2 债批确认的存在项）。
- **gate 面**：Registry 27 gates；`release-gate` 已退役 → `release-approval-gate`（v10.8.3 W-A）；gates.json（`~/.openclaw/gates/`）为**运行时状态库**（180 条，含 emergency-bypass 历史），**不是定义注册表**——WorkflowSpec 的治理引用不得以它为准。
- **v10.8.x 相对 v10.6.2 基线的流程边变化**：+l25-autopr（RELEASE 内，五重检查）、+git-commit（Architect 专属，ADR-008）、release-approval 事实源例外（executor=peter）、metrics-collect/rsi-trigger 等 5 gate 激活在途（W-B 实现）。**这些是 Shadow Mode Golden Fixture 必须覆盖的增量边**。

## 3. 权威与接口面（问题清单 #2/#3/#4）

- **DevClaw ledger**：`src/process/ledger_events.ts` 在案，权威归属 devclaw（不变）。
- **claw-gov 可用接口面**（实测 `src/index.ts` 导出）：`parseConstitution/RuleValidator`、`AuditLog/AnomalyDetector/ComplianceChecker`、`governAction/CognitiveGovernance`、`governCheck/governTrace/createGovernance`。**结论**：claw-gov 有真实可调用的政策判定面，但它**当前不在 devclaw 生产路径上**——v0.1.0 PolicyPort 首个实现 = devclaw 既有 gate 的 Adapter（ADR-0001 §4），claw-gov Adapter 为演进项。
- **claw-graph v0.15 可复用面**（实测 `src/`）：已有 `devclaw_pipeline_import.ts`、`ledger_import.ts`、`run_import.ts`、`model.ts`、`evidence*.ts`、`sqlite_store.ts`、`lineage.ts`——**管线/运行/谱系导入面已存在**；未发现原生 `WorkflowSpec` 实体（与路线图 §3.3 预判一致）。WorkflowSpec 图投影可走新增 exporter，或先复用 `devclaw_pipeline_import` 的模式。
- **manifest 面قق**：`.devclaw/pipeline-manifest.json` 含 `actorBinding / actorBindingExceptions / reviewerDistinctFromAuthor / soleWriterFaces`——角色/授权的机器事实源齐备，Activity 绑定可直接引用。

## 4. 待决问题核验结果对照

| # | 问题 | 核验结论 |
|---|---|---|
| 1 | 9/27 vs 实际变化 | 实际 9/28；增量边见 §2 |
| 2 | 政策事实源 | **现状=宿主 gate 即全部权威**；claw-gov 有接口但未接线；ADR-0001 §4 裁定 v0.1.0 PolicyPort 首实现=宿主 gate Adapter |
| 3 | claw-graph 是否有 workflow schema | 无原生 WorkflowSpec 实体；有管线/运行导入面可复用模式；Spec 持久化建议在 claw-flow 仓（specHash 存档），graph 只收投影 |
| 4 | Ledger/Trace/Bundle 权威关系 | Ledger=devclaw 权威；trace 归 claw-obs 生态；Bundle=devclaw 导出器。claw-flow 只发 `evidenceRef/receiptRef` 引用 |
| 5 | 引擎 capabilities | 未验证——F2 Spike 任务（LangGraph JS/TS 首选） |
| 6 | 首个试点子流程 | 建议候选：**BUILD（3 substage，低副作用）**或 **git-commit 单活动**（已有 ADR-008 明确语义）；CODE↔TEST 回路留 P1 Canary |
| 7 | 优于现状的具体判据 | 沿 §11 指标表：流程变更工作量对照为主判据，Shadow diff 只作安全 gate |
| 8 | 跨域抽象成本控制 | §1 修正后更成立：先 DevClaw 影子，第二宿主未启动不做跨域抽象 |

—— Friday 2026-10-26；本文件为 G0 ADR 的事实附件，所有结论可按所引路径复算。
