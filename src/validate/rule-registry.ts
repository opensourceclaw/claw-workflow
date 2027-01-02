/**
 * 规则登记表（RULE_TABLE）—— B-10 的唯一事实来源。
 *
 * ⚠️ 2027-01-02 重建说明（Jarvis）：
 * 本文件在 code-review 复核时被误覆盖（`cp` 把测试文件的内容写到了本路径），
 * 原实现未提交故无 git 版本可恢复。以下按可验证证据重建：
 *   - 9 条规则的 id 全部来自 `grep -rhoE "rule: '[A-Za-z0-9-]+'" src/` 的实核输出
 *     （重建时点的条数；同日 E29 按 task-friday-e29-p1-p2 入表后现为 10 条）
 *   - 字段形状来自 tests/rule-registry.test.ts 的断言（字段名/枚举值/必填性）
 *   - testId 必须逐字存在于 tests/f1.test.ts（测试里的 #(文件#it 名) 解析会验证）
 * **「重建」不是「原样」**：判据文本是本次重新撰写的（原文已丢），
 * 但每条的 id、等级、实施点、testId 都与代码现实对齐，且被测试锁定。
 *
 * 设计约束（来自 B-10 出题与 code-review）：
 *   - 唯一事实来源：id / 判据 / 等级 / 实施点 / 测试 id
 *   - 条数可机器复现（Vision Q3）
 *   - 新增规则 = 必须同步 tests/rule-registry.test.ts（故意的摩擦）
 */

import type { RuleId } from '../types/plan.ts';

/**
 * 规则等级。F1 现状：全部 ERROR（校验失败即拒绝计划）。
 *
 * 出现 WARNING 说明 F1 的范围变了——那是对的，但必须是有意的，
 * 并同步更新 tests/rule-registry.test.ts 的「F1 现状锁定」断言。
 */
export type RuleLevel = 'ERROR' | 'WARNING';

/**
 * 规则的**实施点**。
 *
 * ⚠️ 命名避让：`EnforcementPoint`（types/spec.ts）已被**义务履行检查点**
 * 占用（before_activity / before_run_success，K-2 消费）。两个概念不同：
 *   - `EnforcementPoint`      = 义务在流程的哪个位置被检查（业务语义）
 *   - `RuleEnforcementPoint`  = 规则在哪个阶段被执行（编译器/运行时/宿主）
 *
 * F1 现状：全部 `compile`（校验在编译期完成）。`runtime` / `host-pep`
 * 是为后续 beta 预留的枚举值——出现即说明 F1 范围变了。
 */
export type RuleEnforcementPoint = 'compile' | 'runtime' | 'host-pep';

/** 一条规则的登记项。 */
export interface RuleEntry {
  /** 规则 id，受 RuleId union 约束（union 有而表里没有 = 未实现，见 test）。 */
  id: RuleId;
  /** 判据：这条规则到底在拒绝什么。人读为准，但不得为空。 */
  criterion: string;
  /** 等级：F1 现状全部 ERROR。 */
  level: RuleLevel;
  /** 实施点：F1 现状全部 compile。 */
  enforcementPoint: RuleEnforcementPoint;
  /**
   * 对应测试：`<仓库相对路径>#<it 名>`。
   *
   * ⚠️ it 名必须以**带引号形式逐字存在**于该文件（防子串巧合）。
   * 测试改名/删除而登记表没跟上 → `tests/rule-registry.test.ts` 会红。
   */
  testId: string;
}

/**
 * 规则登记表 —— F1 实际执行的规则全集。
 *
 * 2027-01-02 实核：`grep -rhoE "rule: '[A-Za-z0-9-]+'" src/ | sort -u`
 * 恰为这 10 个（重建时的 9 个 + 同日 E29 入表，见 task-friday-e29-p1-p2）。
 * `RuleId` union 里的 `E11` / `E16` 从未被发出，故不入表：
 *   - `E11`（REQUIRED 不可裁）：关注点已由 K-3 的 K3-b 承载
 *     （`REQUIRED_ACTIVITY_TRIMMED` 挂在 `rule: 'K-3'` 下）——双编号而非缺口。
 *   - `E16`（classification 约束）：union 头注明写「F1 暂不实现」。
 *
 * 这两条由 tests/rule-registry.test.ts 的 C-1 测试显式登记为
 * `unimplemented`，因此「union 有、表里无」这件事是被测试描述的，
 * 不是被遗忘的。
 */
export const RULE_TABLE: readonly RuleEntry[] = [
  {
    id: 'E1',
    criterion:
      '结构完整性（五个子检查）：活动 id 唯一（DUPLICATE_ACTIVITY_ID）、'
      + '转换源/目标存在（DANGLING_TRANSITION_SOURCE / TARGET）、'
      + '入口存在（ENTRY_NOT_DECLARED）、'
      + '出口存在且从入口可达（EXIT_NOT_DECLARED / EXIT_UNREACHABLE）、'
      + '循环上界已定义（LOOP_BOUND_UNDEFINED，limits.maxTransitions > 0）。',
    level: 'ERROR',
    enforcementPoint: 'compile',
    testId: 'tests/f1.test.ts#E1：出口不可达 → 拒绝',
  },
  {
    id: 'E6a',
    criterion:
      '无能力不得声明 external_side_effect —— 两条拒绝路径：'
      + '缺 capabilities（CAPABILITIES_REQUIRED；CT-5 的「静默失效」防线：'
      + '不写 capability 就绕过了本规则）'
      + '或能力全为 false（SIDE_EFFECT_WITHOUT_CAPABILITY）。',
    level: 'ERROR',
    enforcementPoint: 'compile',
    testId: 'tests/f1.test.ts#E6a：external_side_effect 缺 capabilities → 拒绝（CT-5 的静默失效路径）',
  },
  {
    id: 'E6c',
    criterion:
      '声明纯计算不得有写能力：effectKind=pure_computation 却带了写类 capability'
      + '（PURE_COMPUTATION_WITH_CAPABILITY）。',
    level: 'ERROR',
    enforcementPoint: 'compile',
    testId: 'tests/f1.test.ts#E6c：pure_computation 带写能力 → 拒绝',
  },
  {
    id: 'E21',
    criterion:
      'selector.attributes 必须能通过 schemaRef 校验 —— '
      + 'F1 用桩 schema 注册表（KNOWN_SCHEMAS）：'
      + '不可解析即拒（SCHEMA_UNRESOLVABLE）+ 校验 schema 要求的字段（SCHEMA_REQUIRED_ATTRIBUTE_MISSING）。',
    level: 'ERROR',
    enforcementPoint: 'compile',
    testId: 'tests/f1.test.ts#E21：schemaRef 不可解析 → 拒绝',
  },
  {
    id: 'E22',
    criterion:
      "profile 的 selector.namespace（不是活动的——活动不声明 namespace）不得为保留值 'core'，"
      + '且不得为空（RESERVED_NAMESPACE / EMPTY_NAMESPACE）。',
    level: 'ERROR',
    enforcementPoint: 'compile',
    testId: 'tests/f1.test.ts#E22：namespace 为 core → 拒绝',
  },
  {
    id: 'E29',
    criterion:
      '图完整性细化（co-reachability + 出口终端性）：'
      + 'P-1 死路/无效路径（v ∈ Reach(entry) ∧ v ∉ CoReach(Exit)，TRAP_STATE_UNREACHABLE_EXIT）/ '
      + 'P-2a 出口非终端（x ∈ Exit ∧ outdegree(x) > 0，EXIT_NOT_TERMINAL）/ '
      + 'P-2b 未声明 sink（ERROR，UNLISTED_TERMINAL_STATE）。'
      + '⚠️ P-1 是 E1 的 EXIT_UNREACHABLE 的**方向相反对偶**（E1 正向查出口可达，'
      + 'P-1 反向查节点能否到出口）；按 Vision 2027-01-02 裁定（时机关切）暂挂 E29，'
      + '未来可考虑归入 E1。'
      + 'P-2b ⊂ P-1：sink 只由 P-2b 报告（P-1 跳过 sink——单事实单违规，'
      + '反双报先例见 k3.ts 头注释与 rules.ts checkE29 内注）。',
    level: 'ERROR',
    enforcementPoint: 'compile',
    testId: 'tests/f1.test.ts#E29/P-1：自环陷阱（可达但到不了出口，且有出边）→ 拒绝',
  },
  {
    id: 'E35',
    criterion:
      'external_side_effect 必须有 reconciliationConfig（策略 + 观察窗 + 升级政策）—— '
      + '没有核对配置就无法确认执行结果（RECONCILIATION_INCOMPLETE）。',
    level: 'ERROR',
    enforcementPoint: 'compile',
    testId: 'tests/f1.test.ts#E35：外部副作用无核对配置 → 拒绝',
  },
  {
    id: 'K-1',
    criterion:
      '义务保持：composite 含四源全部义务（K1-a）'
      + ' + 同 id 逐字段相同（K1-b）'
      + ' + registrationRef/basisRef 非空（K1-c，可解析性的最小断言）。',
    level: 'ERROR',
    enforcementPoint: 'compile',
    testId: 'tests/f1.test.ts#四源并集：composite 必须含全部四源',
  },
  {
    id: 'K-2',
    criterion:
      '履行覆盖（Path Coverage）：每条合法完成路径（裁剪后图中入口→出口的路径，'
      + '枚举受 maxTransitions 上界约束）上，每条**该路径适用的**义务'
      + '都有已批准的履行方案满足该路径 —— '
      + '∀p∈AllowedCompletionPaths, ∀o∈ApplicableObligations(p), '
      + '∃f∈ApprovedFulfillments(o): Satisfied(f, p)。'
      + '⚠️ 不是「活动都在计划里」就算通过（那是旧 Candidate Coverage 的错误算法：'
      + '路径绕过验收步骤也能过）。',
    level: 'ERROR',
    enforcementPoint: 'compile',
    testId: 'tests/f1.test.ts#裁掉承载义务的活动 → 拒绝，且 K-3 不得重复报 K-2 的覆盖问题',
  },
  {
    id: 'K-3',
    criterion:
      '安全剖面变换：K3-a 裁剪须可证明透明 No-op（可信注册，含 specDigest 绑定）/ '
      + 'K3-b REQUIRED 活动不可裁 / '
      + 'K3-c 新增控制流边须独立获准（图可解释 ≠ 语义授权）。',
    level: 'ERROR',
    enforcementPoint: 'compile',
    testId: 'tests/f1.test.ts#裁掉扇出节点 → 拒绝（会凭空造出 CHECK→DEPLOY）',
  },
] as const;
