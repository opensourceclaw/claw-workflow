# ADR-0001 — claw-flow 重定位：Agentic Workflow 组合与执行控制

> **命名变更注（2026-12-30 补记）**：本 ADR 通篇写 `claw-flow`，是 2026-10-26 立项时的项目名。项目在 2026-12 更名为 **`claw-workflow`**，仓库与文件名随之。**正文按原样保留**（ADR 是历史决定的记录，改动会使其失真）；阅读时把 `claw-flow` 理解为今天的 `claw-workflow`。

**Status**: PROPOSED（待 Peter 批）｜ **Date**: 2026-10-26 ｜ **Author**: Friday ｜ **事实附件**: `f0-verification-20261026.md`

## 背景

2026-09-24 原定位（可信过程/审计原语抽取库）存在结构性缺陷：价值依赖第二个消费方，而第二消费方依赖 claw-flow 成熟，形成死锁；且 F0 核验确认 `src/` 为空——旧定位下连第一个原语都未实现。Peter 2026-10-26 提出新定位分析（`docs/roadmaps/2026-10-26-claw-flow-v0.1.0-to-v0.3.0-architecture-roadmap.md`）。

## 决定

1. **采纳新定位**：claw-flow = 面向 DevClaw 家族的 Agentic Workflow **组合与执行控制**组件（WorkflowSpec / Activity / Transition / SubWorkflow / WorkflowRun + 运行控制契约）。
2. **不造引擎**：v0.1.0 最多一个执行后端（首选验证 LangGraph JS/TS），Temporal 后置评估；Mock Runtime 仅用于规范测试。
3. **四分权责**（详见 ADR-0003）：流程条件归 flow；政策判定归 gov/宿主（**v0.1.0 PolicyPort 首实现 = devclaw 既有 gate 的 Adapter**，claw-gov Adapter 为演进项——F0 §3 实测 claw-gov 有接口面但不在 devclaw 生产路径）；强制执行归宿主 PEP；验收归既有体系。
4. **不复制数据面**：Ledger/Receipt/Bundle/Graph 权威留在原主；claw-flow 只发引用（evidenceRef/receiptRef/specHash）。
5. **渐进迁移**：基线清点（实数 **9 stages / 28 substages**，v10.8.x 口径）→ 只读 Reference Spec → Shadow（无副作用，仅作安全证据）→ 低风险 Canary（作价值证据）→ 逐段扩展。生产九阶段语义（T1–T4、L2.5、三权分立、独立验收）不得因迁移改变。
6. **否证条件**（沿 roadmap §1.3）：若 v0.1.0 只是薄封装 LangGraph、或迁移收益不可观察、或契约被迫持续引入 DevClaw 专有语义——停止独立膨胀，回退为宿主内 Workflow Adapter/模板。

## 后果

- 正面：claw-flow 获得当下雇主（devclaw 流程组合层）；为 rsi/rl 的 workflow 级优化（v0.2 Patch、v0.3 Candidate Registry）提供落点；与 2026 研究趋势（自动生成、过程评估）对齐。
- 代价：原「家族共享证据语言」愿景降级为 Port 契约的自然结果；10-25 可行性分析与 10-26 家族综述的定位段落需出勘误；T0 漂移锁从「已完成资产」修正为「待实现设计」，实现与否随新 v0.1 重新评估。
- 中性：旧 09-24 计划存档保留，不作无痕改写。

—— 对应 roadmap §0.2 决策 1/2/3/4/5 与 §10 处置表。
