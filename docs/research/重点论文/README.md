# 重点论文：只记标识，不存二进制

**Date**: 2026-12-31
**Purpose**: 记录 v1.0.0 计划引用的论文，**不把 PDF 存进本仓库**

---

## 为什么这个目录没有 PDF

**38 MB 的 PDF 不值得进 git。**

理由：

1. **可复现性由标识保证，不由字节保证**：arXiv ID + 版本号就能取到同一篇
2. **仓库当前以文档为主**：一次 38 MB 提交曾让 `git push` 掉线两次
3. **`docs/research/literature/` 里的 16 MB PDF 是既有空间**——我不往里再加

**⇒ 本目录已加入忽略规则；PDF 留在本地磁盘，不进版本库。**

---

## 十一篇核心论文

### 已读全文（5 篇）

| # | arXiv | 标题 | 页 | 机构 |
|---|---|---|---|---|
| 1 | `2512.08769` | A Practical Guide for Designing, Developing, and Deploying Production-Grade Agentic AI Workflows | 44 | ODU / Deloitte / FIU / NTU |
| 2 | `2410.07869` | Benchmarking Agentic Workflow Generation（WorfBench / WorfEval） | 25 | 浙大 / 阿里（ICLR 2025） |
| 3 | `2612.03811` | Agent Workflows: Architecture, Frameworks, and Optimization | 35 | 港科大（广州）/ 川大 / 东南 / 耶鲁 / 斯坦福 / 港中文 |
| 4 | `2611.12856` | WorkflowArena: Benchmarking Executable Workflow Orchestration in LLM-Based Multi-Agent Systems | 22 | Navers Lab / Einsia.AI / 清华 |
| 5 | `2610.21791` | RSIFlow: Adaptive Self-Improvement Workflows with an Evolving Meta-Agent | 27 | 北航 / 智源 / 清华 |

### 已读摘要 + 关键段落（6 篇）

| # | arXiv | 标题 | 作用 |
|---|---|---|---|
| 6 | `2512.19769` | A Declarative Language for Building And Orchestrating LLM-Powered Agent Workflows | PayPal 生产级 DSL 证据 |
| 7 | `2610.17418` | Why Agentic Workflows Fail: A Taxonomy Derived from Literature and Empirical Data | 失败分类依据 |
| 8 | `2511.00330` | Sherlock: Reliable and Efficient Agentic Workflow Execution | 选择性验证 / 计算回退 |
| 9 | `2604.05485` | Auditable Agents | 审计五维框架（r1 反例） |
| 10 | `2603.16586` | Runtime Governance for AI Agents: Policies on Paths | 路径治理形式化（r1 反例） |
| 11 | `2503.18666` | AgentSpec: Customizable Runtime Enforcement for Safe and Reliable LLM Agents | 运行时约束 DSL（r1 反例） |

### 非论文标准（2 项）

| 名称 | URL |
|---|---|
| Open Workflow Specification | https://open-workflow-specification.org/ |
| Agentic Workflow Protocol v1 | https://agenticworkflowprotocol.org/specification/v1/ |

---

## 取回方式

```bash
# 单篇
curl -L -o "2512.08769.pdf" "https://arxiv.org/pdf/2512.08769"

# 批量（按上表 ID）
for id in 2512.08769 2410.07869 2612.03811 2611.12856 2610.21791 \
          2512.19769 2610.17418 2511.00330 2604.05485 2603.16586 2503.18666; do
  curl -L --max-time 120 -o "$id.pdf" "https://arxiv.org/pdf/$id"
done
```

---

## 引用这些论文的分析文档

| 分析 | 路径 |
|---|---|
| 三篇论文吸收（综述 / WorkflowArena / RSIFlow） | `docs/analysis/three-papers-absorption-analysis-20261231.md` |
| 生产级工程指南吸收 | `docs/analysis/paper-2512.08769-absorption-analysis-20261231.md` |
| Workflow 生成基准吸收 | `docs/analysis/paper-2410.07869-absorption-analysis-20261231.md` |

**分析里引用了具体页数与原文段落——这些都能用上面的 ID 复核。**

---

## 一个诚实的说明

**我一度把 38 MB PDF 提交进了仓库，然后因为推送掉线才发现这是坏主意。**

**已回退。** 记在这里，因为下次不该再犯：**文档仓库里存论文二进制，会让 push 变得脆弱，且没有换来回溯能力上的实质收益。**
