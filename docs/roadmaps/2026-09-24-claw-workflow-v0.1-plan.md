# claw-flow v0.1 计划 — 可信工作流共享内核

**From**: Friday (ArchitectAgent) ｜ **Status**: 立项批准 by Peter（2026-09-24 14:34/15:18）；实现排期随 WorkClaw v0.2
**依据**: workclaw/docs/roadmaps/2026-09-24-dual-claw-architecture.md §4.5（三层拆分 + 增量抽取纪律）

## 1. 目标

把 devclaw 已实证的可信过程体系抽取为家族共享内核，使 devclaw / workclaw / orgclaw 的过程证据讲同一种语言——「谁在什么权限下做了什么，怎么证明」只有一个答案。

## 2. v0.1 Scope

### T1 — 内核移植（P0）

- 移植 devclaw `ledger_events.ts` 为 `src/ledger_events.ts`（字节祖先声明 + 双侧漂移锁：devclaw 侧与本侧任一改动即红）；
- 抽象 **SoleWriterRegistry 接口**：内核只认「注册表提供 (kind → writer 规则)」，SE 表成为第一个注册实例（`registries/software-engineering.ts`）；
- writer 别名桥（actorOf）随内核走。

### T2 — 门禁原语 + 回执契约（P0）

- fail-closed 门禁原语：`declare(path) → requireReceipt(matching) → allow/deny`（从 v10.2.2 J2.5 实现泛化）；
- 回执契约（frontmatter 内嵌事件 + criteria[] 非空 + 严格面）从 `acceptance_receipt.ts` 泛化；
- C2 同款自包含纪律：src 零外部依赖（yaml 除外），import 扫描测试锁死。

### T3 — 证据打包（P1）

- bundle 投影只读合入原语（从 audit_bundle_export 泛化）。

### T2a — 持久执行基座可插拔（P0 设计约束，2026-09-24 15:31 Peter 批准补入）

**背景**：调研确认 durable execution（代表：Temporal，MIT 开源可自部）已是生产级 agent 的事实必备层——崩溃恢复/重试/长时程/人机等待挂起；OpenAI、Replit 等已在用。但它只解决「执行别断」，不解决「行为可信」——无 sole-writer、无门禁、无证据语义。**互补而非替代**。

**设计约束**：

1. claw-flow 事件写入/读取面定义为可插拔 adapter 接口；
2. v0.1 默认实现 = 内嵌 journal（首案例规模够用，不引入外部 server 部署重量）；
3. 生产化路径 = Temporal self-hosted adapter（Event History 反哺审计包，白拿一层执行级证据）；信任语义（sole-writer/门禁/回执）不受基座切换影响；
4. 既有方案优先纪律：持久执行不自研，信任层才是 claw-flow 的差异化。

**验收增补**：adapter 接口有契约测试；内嵌 journal 与（未来）Temporal adapter 对同一事件序列产生等价读取视图。

### 非目标（❌）

- ❌ 不改 devclaw（独立运行，血缘声明；回切待两消费方稳定后另议）；
- ❌ 不含任何领域语义（事件类型/角色名/度量公式归各域）；
- ❌ v0.1 无 CLI、无服务化——纯库。

## 3. 验收判据

1. workclaw v0.2 能仅凭 claw-flow + 自声明注册表跑通「指令→执行→留证→回执」闭环；
2. devclaw 侧血缘漂移锁双向绿（祖先变更/本侧变更互探）；
3. 零依赖纪律测试绿。

## 4. 角色与节奏

- Friday：设计（注册表接口 shape）→ design-review → git-commit；
- Jarvis：T1-T3 实现（**随 WorkClaw v0.2 排期启动**，v10.2.2 交付收尾后进入）；
- 验收：随 WorkClaw v0.2 验收一并执行（内核无独立运行面，自指判据 = 消费方跑通）。
