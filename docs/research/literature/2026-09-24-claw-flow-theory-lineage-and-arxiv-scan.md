# claw-flow 理论基础盘点 + arXiv 相关文献扫描（2026-09-24）

**From**: Friday ｜ **For**: Peter 提问「内核是否都有论文基础 + 未来方向文献」

## 一、现有内核元素的理论来源（诚实三态标注）

| 内核元素 | 理论来源 | 性质 |
|---|---|---|
| 事件账本（append-only、conditions/uncertainty 字段） | **RSIAgent 证据原则**（"没有环境条件的数字不是证据"）；实践源头=v9.8.0 run ledger 设计 | ✅ 直接文献：Xia et al., RRSI, arXiv:2609.24972；Wu et al., ModularRSI, arXiv:2609.14857（噪声地板/基准隔离→fail-closed 报 insufficient 的理论依据） |
| 验收独立性/回执契约（acceptance 分离） | **demonstrability**（组织心理学：能否辨认正确推理）+ truth-wins 严格基准 | ✅ 直接文献：SAT, arXiv:2609.22682（ρ=0.90） |
| sole-writer/三权分立 | 经典**职责分离**（separation of duties，审计/SOX 传统）+ 多 agent 监督；直接诱因=2026-07 OpenAI 1200-agent 自组织事件（Greenblatt et al. 2026，SAT 引言引用） | ⚠️ 机制来自我们治理设计，学理亲缘明确但无单一定义论文 |
| fail-closed 门禁（insufficient_evidence 不报数） | RRSI 噪声地板（S′≥S★−δ）；安全工程的 fail-closed 默认原则 | ✅ 半直接 |
| 漂移锁/字节锁 | 可复现性 + ModularRSI 基准隔离（防进化数据污染评估） | ✅ 直接 |
| 持久执行（T2a/Temporal） | 工业界实践（event sourcing 模式），学术文献**稀缺**——有博客综述指出 LLM agent 文献普遍忽视执行可靠性 | ⚠️ 工程实践为主，正是学术空白=机会 |

**结论**：账本/回执/度量侧有直接文献线；治理侧学理亲缘明确但散；持久执行侧是学术空白。

## 二、arXiv 扫描：与 claw-flow 未来方向直接相关的论文（2026 新发现）

| 论文 | 与 claw-flow 的关系 |
|---|---|
| **Auditable Agents**（Nian et al., arXiv:2604.05485，被引 16+） | **最直接**：主张"无审计性即无问责"，定义 agent 可审计性五维度——claw-flow 的设计目标几乎是其工程实现 |
| **From Agent Traces to Trust: A Survey of Evidence Tracing and Execution Provenance in LLM Agents**（arXiv:2606.04990） | 综述：证据单元/谱系关系/审计框架分类；**采用 W3C PROV 模型**（实体-活动-agent 关系）——claw-flow 事件 schema 可对齐 PROV 获得标准背书；指出"恢复与治理"是评测空白=claw-flow 门禁的机会 |
| **Runtime Governance for AI Agents: Policies on Paths**（arXiv:2603.16586） | 逐动作 Policy Engine + 审计轨迹 + 治理状态向量——与 claw-flow 门禁原语同构，可借鉴其"紧凑治理状态"设计 |
| **ActGov: Governing LLM Agent Actions via Policy-…**（arXiv:2609.24446） | 运行时强制框架，认知/执行严格分离——与三权分立哲学同构 |
| **Runtime Governance for Policy-Constrained Execution**（arXiv:2604.07833） | "agent 认知与执行监督分离"——三权分立的学术平行表述 |
| **AgentSpec: Customizable Runtime Enforcement for Safe and Reliable LLM Agents**（ICSE 2026，arXiv:2503.18666） | 首个 LLM agent 运行时强制框架 + 安全策略 DSL——claw-flow 门禁原语的 DSL 化参考 |
| **Auditing Provenance Sensitivity in LLM Agent Action**（arXiv:2607.20827） | 溯源敏感性审计（上下文混合不可信来源）——证据链完整性方向 |
| Audit Trails for Accountability in LLMs（awesome-auditable-ai 收录） | 高风险场景生命周期审计轨迹：**防篡改日志 + 治理决策（审批/豁免/证明）入档**——与我们的"审批引用入账"直接同构 |

## 三、判定与建议

1. **claw-flow 不是孤独的工程自嗨**：2026 年"agent 可审计性/运行时治理"已形成学术赛道（综述+框架+五维度定义齐备），且都还年轻（无标准、无基准）——claw-flow 有先发工程实证的机会；
2. **可操作借鉴（v0.1 可吸收）**：对齐 W3C PROV 词汇（证据打包层）；参考 Auditable Agents 五维度做自检清单；AgentSpec 的 DSL 思路留给门禁原语 v0.2；
3. **引用纪律**：对外叙事可引 Auditable Agents（"五维度"）与 SAT（demonstrability）双支柱；RSI 两篇支撑度量侧；
4. 后续每季度扫一次 arXiv（2606/2607/2609 编号显示该赛道月度出新）。
