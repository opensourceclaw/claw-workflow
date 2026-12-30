# claw-workflow

> 可信工作流共享内核 — 谁在什么权限下做了什么，怎么证明

Claw 家族的共享可信内核：**类型化追加事件账本 + sole-writer 注册表 + 门禁原语 + 回执契约 + 证据打包**。供 devclaw（软件工程）、workclaw（执行落地）、orgclaw（经营与管理）三个项目消费，使三者的过程证据讲同一种语言。

## 状态

**v0.1 规划中**（2026-09-24 立项，Peter 批准；实现随 WorkClaw v0.2 启动）。

## 范围（v0.1）

| 入内核 | 不入内核（各域自留） |
|---|---|
| 类型化追加事件账本（append-only，不可回补） | 领域事件类型表（SE/执行/组织各自声明） |
| sole-writer 校验机制 + **注册表接口**（各域声明自己的写者矩阵） | PTB 等领域度量公式 |
| fail-closed 门禁原语（声明→查匹配→拦截） | 合规模板、流水线阶段语义 |
| 回执契约（frontmatter 内嵌事件 + criteria[]） | 领域角色名（经别名桥映射） |
| 证据打包（bundle 投影只读） | |

**字节祖先**: devclaw `devclaw_plugin/src/audit/ledger_events.ts`（282 行零依赖纯核心，SELF-CONTAINED 设计）。v0.1 = 移植该核心 + 抽象注册表接口，双侧漂移锁声明血缘。**devclaw 不回切**——待 claw-workflow 在两个真实消费方稳定后再议。

## 消费方

| 项目 | 领域语法示例 | 状态 |
|---|---|---|
| [devclaw](../devclaw) | mutation-run / acceptance-run / TestAgent… | 独立运行（血缘声明） |
| [workclaw](../workclaw) | 指令落地完整性事件、执行写者矩阵 | v0.2 首个消费方 |
| [orgclaw](../orgclaw) | 组织健康事件、管理层写者矩阵 | 二期 |

## 工件

- [v0.1 计划](docs/roadmaps/2026-09-24-claw-workflow-v0.1-plan.md)
- [双体架构 §4.5（立项依据）](../workclaw/docs/roadmaps/2026-09-24-dual-claw-architecture.md)

---

*Part of the Claw family · 2026-09-24 立项*

## Feasibility & Positioning (2026-10-25)

Feasibility analysis against the 2026 agentic-workflow landscape:
`docs/feasibility/2026-10-25-claw-flow-feasibility-analysis.md`（文件名保留历史名 `claw-flow`，是 2026-10-25 原稿；项目在 2026-12 更名为 `claw-workflow`）.

TL;DR: viable as an **embeddable agent-audit primitives library** (ledger / gates /
receipts). Orchestration is a red ocean (LangGraph / MAF / OpenAI SDK) — non-goal by
design. Durable execution is commoditized (T2a adapter). Trust layer demand is
validated by market + regulation, but incumbents are platforms; no one ships
in-process audit primitives. Engineering start remains trigger-gated on a real
second consumer (WorkClaw v0.2, or sciclaw/orgclaw); until then byte-ancestor
drift locks against devclaw stay the only active maintenance.

## Status

**Planning — not implemented.** `src/` is scaffolded but empty; the repository
holds the v0.1 plan, the v0.1.0→v0.3.0 architecture roadmap and the standalone
open-source launch plan under `docs/roadmaps/`.

**Delivery shape undecided.** The feasibility analysis above points at an
embeddable agent-audit primitives library, not a service or a plugin — but that
is a lean, not a decision. `package.json` and `openclaw.plugin.json` exist
because `devclaw init` requires a package manifest and a config schema to run
its build stage. `src/index.js` is an explicit placeholder whose `describe()`
returns `status: "planning-not-implemented"`. Revisit the manifest once the
architecture roadmap is settled.

Engineering start remains trigger-gated on a real second consumer.
