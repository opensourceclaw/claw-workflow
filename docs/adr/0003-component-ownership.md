# ADR-0003 — 组件职责与所有权矩阵（claw-flow × claw-* × 宿主）

> **命名变更注（2026-12-30 补记）**：本 ADR 写 `claw-flow`，是 2026-10-26 时的项目名；2026-12 已更名为 **`claw-workflow`**。正文按原样保留，阅读时作同义理解。

**Status**: PROPOSED（待 Peter 批）｜ **Date**: 2026-10-26 ｜ **Author**: Friday ｜ **依赖**: ADR-0001

## 决定

采用 roadmap §3.2 职责矩阵，并以 F0 实测修正为以下**可执行版本**：

| 关注点 | 唯一权威 | claw-flow 职责 | 明确禁止 |
|---|---|---|---|
| Workflow 定义/组合/路由/生命周期 | **claw-flow** | Spec/校验/组合/有界流转 | 不替代宿主业务逻辑 |
| 领域步骤与交付规则 | **devclaw / 各宿主** | 绑定为 Activity/SubWorkflow | 不硬编码 9-stage 业务判断 |
| 政策判定（v0.1.0） | **devclaw 既有 role gate / T1–T4** | PolicyPort Adapter 调用，消费 ALLOW/DENY/HOLD | 不另建策略权威；**不先接 claw-gov**（有接口面、无生产接线，演进项） |
| 政策判定（演进项） | claw-gov（`governCheck/governAction` 等已核验接口面） | PolicyPort 第二实现候选 | 同上 |
| 不可绕过强制 | **OpenClaw/DevClaw Hook/Tool Boundary** | 调用前建授权上下文；拒即不调度 | 不把流程内检查当安全边界 |
| 过程审计/回执/Bundle | **devclaw ledger_events / Acceptance / AuditBundle** | 只发 evidenceRef/receiptRef 引用 | 不建第二权威 Ledger/导出器 |
| 系统图与谱系 | **claw-graph v0.15**（管线/运行/谱系导入面已实测在案） | 发布只读图投影，复用 `devclaw_pipeline_import` 模式 | 不建第二图库；不假定其有原生 WorkflowSpec 实体 |
| 观测/评估 | claw-obs / claw-eva + 宿主独立验收 | 发 trace 关联 ID、消费评估结果 | 不造第二观测端；不以流程成功代替验收 |
| 流程候选优化 | claw-rsi / claw-rl | 校验、试运行、执行已批准候选（v0.3） | 不自行训练/越权发布 |
| 执行恢复/队列 | **选定 Workflow Engine**（F2 选型） | Adapter + capability 声明 | 不造 durable server |

## 数据对象权威

| 对象 | 主所有者 | 约束 |
|---|---|---|
| WorkflowSpec | claw-flow（宿主发布仓存档，`id+version+specHash` 不可变） | 单 Run 钉住 specHash |
| WorkflowRun | **引擎**（运行时状态权威）；flow 提供规范化只读视图 | runId/engineRunId 显式映射，不双写 |
| WorkflowEvent | flow 定义通知契约 | 幂等 eventId；通知≠审计证据 |
| Evidence/Receipt | 宿主既有机制 | 只引用，不复制 |

## 已知命名冲突处置（F0 发现）

- DevClaw 领域阶段 `OBSERVE/GOVERN` 与组件 `claw-obs/claw-gov` 概念近似但**互不等同**；WorkflowSpec 中领域阶段名照用，映射文档需显式区分。
- gates.json（`~/.openclaw/gates/`）是运行时状态库非定义注册表——治理引用一律以 `SubStageRegistry` + manifest 为准。

—— 对应 roadmap §3.2/§3.3；F0 事实附件为准。
