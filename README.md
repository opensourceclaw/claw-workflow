# claw-workflow

**Claw Family 的 Embedded Workflow Kernel** — 共享、轻量、受治理的 workflow 语义与控制层。

> **Flow orchestrates. Decision recommends. Governance authorizes. Runtime executes. Evidence verifies.**

## 这不是什么

- ❌ 不是与 LangGraph / Temporal 竞争的通用工作流平台
- ❌ 不是 agent runtime（那是 OpenClaw / Pi）
- ❌ 不是治理引擎（那是 claw-gov）
- ❌ 不是可观测性平台（那是 claw-obs）
- ❌ 不是评估系统（那是 claw-eva）
- ❌ 不是权威 Ledger

## 这是什么

一个**编译 + 校验**层：

```
WorkflowSpec + WorkflowProfile
        ↓  compile
EffectiveWorkflowPlan (content + contentHash)
        ↓  validate
K-1 义务保持 · K-2 履行覆盖 · K-3 安全剖面变换
```

**全部承诺是一条不变量，拆成三条规则：**

> **Mandatory Obligations Are Invariant; Fulfillment Paths May Vary Under Approved Rules.**

| 规则 | 含义 |
|---|---|
| **K-1** Obligation Preservation | 有效计划保留所有本次适用的义务；Profile 只能增加，不能删除或降低 |
| **K-2** Fulfillment Coverage | **每一条**允许的完成路径都必须有可验证的履行方式。义务与单个活动不必一一对应 |
| **K-3** Safe Profile Transformation | 裁剪只有在不破坏授权/验收/证据/风险升级时才合法；无法证明等价则 Fail Closed |

## 当前状态：F1 / Kernel MVP

| 项 | 状态 |
|---|---|
| TypeScript 工具链 | ✅ Node 24 原生跑 TS，零依赖 |
| 定义层（Spec / Profile / Plan） | ✅ |
| 编译器（含裁剪缝合） | ✅ |
| K-1 / K-2 / K-3 | ✅ |
| 确定性 Hash（RFC 8785 子集） | ✅ |
| 结构规则 E1 / E6a / E6c / E21 / E22 / E35 | ✅ |
| 测试 | **30 个通过，0 失败** |
| **F2 端口契约**（WorkflowPersistencePort + 内存实现） | ✅ CAS / 原子性 / 恢复分类 |

**尚未开始**：F2 的 SQLite 后端（等 claw-graph 扩展）、F3（DevClaw Shadow）、F4（第二领域）。
**未实现**：E16–E18（classification）、E24/E29/E30–E36（运行时规则）、claw-gov 真实对接。

## 运行

```bash
npm test        # 30 个测试
npm run typecheck   # tsc --noEmit（需 ../devclaw/node_modules/.bin/tsc 或全局 tsc）
```

不需要 `npm install` —— Node 24 原生剥离类型，实测零依赖。

## 关键文档

| 文档 | 内容 |
|---|---|
| `docs/plans/claw-workflow-family-kernel-plan-v2-20261231.md` | v2 计划（F0–F4 阶梯） |
| `docs/design/f0-facts-20261231.md` | F0 事实核查（obs/graph/DevClaw） |
| `docs/design/f0-component-matrix-and-authority-20261231.md` | 组件矩阵 + 权威数据责任表 |
| `docs/design/k2-minimal-counterexample-20261231.md` | K-2 路径覆盖反例设计 |

## F0 推翻的三个假设

| 假设 | 实际 |
|---|---|
| claw-obs 能做 Trace 关联 | **只有 2 种事件类型**（stall/budget），无 Trace Context |
| claw-graph 可直接当持久化底座 | **有事务、无 CAS**；节点类型只有 3 种 |
| DevClaw 有 5 个 stage 在生产 | **9 个都有 adapter，6 个有 agent**；3 个有投递无消费 |

## 许可

UNLICENSED — 内部项目。
