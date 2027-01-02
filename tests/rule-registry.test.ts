/**
 * 规则登记表 drift lock —— B-10 的出口判据锁定
 *
 * Vision Q3：「规则登记表条数可机器复现」。本文件把 RULE_TABLE 的
 * 条数、字段完备性、id 集合、testId 可解析性全部变成断言：
 *
 *   1. 条数与集合锁定：新增/删除规则而不同步本测试 → 红
 *      （故意的摩擦：加规则 = 先想清楚判据/等级/实施点/测试 id）
 *   2. testId 可解析：每条规则的 `文件#it 名` 必须在对应文件里逐字存在
 *      —— 测试被改名/删除而登记表没跟上 → 红
 *
 * 与 canonical-jcs-drift-lock 的 D5 同一哲学：声明清单被精确锁定，
 * 任何未 accompanying 测试的变更都会失败。
 */

import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { RULE_TABLE } from '../src/validate/rule-registry.ts';
import type { RuleId } from '../src/types/plan.ts';

/** F1 实际执行的规则全集（2027-01-02 实核 + E29 实现后为这 10 个）。
 *  RuleId union 里的 E11/E16 从未被发出，不入表（登记表头注释有说明）。 */
const EXPECTED_IDS = ['E1', 'E6a', 'E6c', 'E21', 'E22', 'E29', 'E35', 'K-1', 'K-2', 'K-3'];

/**
 * C-1（code-review 条件，Jarvis 2027-01-02）：RuleId union ↔ RULE_TABLE 一致性锁。
 *
 * RuleId 是纯类型（运行时不可枚举）——镜像机制：
 * `Record<RuleId, …>` 要求 union 的**全部成员**出现在对象字面量的键里；
 * 有人给 union 加第 12 个成员 → tsc 在此字面量报缺失键（删成员则报多余键）。
 * 这就是「镜像与 union 的一致性由 tsc 保证」的机制——镜像不会静默落后于 union。
 *
 * 本测试锁定：union 成员要么在 RULE_TABLE 登记、要么在显式「未实现」名单
 * （E11/E16，各带原因注释）——把「我们知道有个不一致」变成「不一致被测试描述」。
 */
const RULE_ID_UNIVERSE: Record<RuleId, 'registered' | 'unimplemented'> = {
  E1: 'registered',
  E6a: 'registered',
  E6c: 'registered',
  E21: 'registered',
  E22: 'registered',
  E35: 'registered',
  'K-1': 'registered',
  'K-2': 'registered',
  'K-3': 'registered',
  // E29：2027-01-02 实现（task-friday-e29-p1-p2）——P-1/P-2a/P-2b 三谓词，
  //      挂在 E29 下（Vision Q3 裁定；P-1 与 E1 的对偶关系见登记表 criterion）。
  E29: 'registered',
  // E11：关注点（REQUIRED 不可裁）已由 K3-b 承载——REQUIRED_ACTIVITY_TRIMMED
  //      挂在 rule:'K-3' 下。双编号而非缺口；code-review §2.1 裁定：记债不阻塞，
  //      union 清理是契约面变更，另行裁定。
  E11: 'unimplemented',
  // E16：union 注释明写「F1 暂不实现」——公开的未实现项（classification 约束）。
  E16: 'unimplemented',
};

describe('规则登记表（RULE_TABLE）drift lock', () => {
  it('条数机器复现：10 条、id 集合精确、字段完备、枚举值合法', () => {
    // 条数锁定——「登记表条数可机器复现」（Vision Q3）
    assert.equal(RULE_TABLE.length, 10, '规则条数变化必须同步本测试（先想清楚再改）');

    // id 集合精确锁定（无重复、无遗漏、无多余）
    const ids = RULE_TABLE.map((e) => e.id);
    assert.deepEqual([...ids].sort(), [...EXPECTED_IDS].sort(), 'id 集合与实核全集不符');
    assert.equal(new Set(ids).size, ids.length, 'id 不得重复');

    // 字段完备性 + 枚举值合法性
    const levels = new Set(['ERROR', 'WARNING']);
    const points = new Set(['compile', 'runtime', 'host-pep']);
    for (const entry of RULE_TABLE) {
      assert.ok(entry.criterion.trim().length > 0, `${entry.id}: 判据不得为空`);
      assert.ok(levels.has(entry.level), `${entry.id}: 非法等级 ${entry.level}`);
      assert.ok(points.has(entry.enforcementPoint), `${entry.id}: 非法实施点 ${entry.enforcementPoint}`);
      assert.match(entry.testId, /^tests\/[^#]+#.+$/, `${entry.id}: testId 格式须为 文件#it 名`);
      // F1 现状锁定：全部 ERROR + 全部 compile（出现 WARNING/runtime 说明
      // F1 范围变了——那是对的，但必须是有意的并同步头注释）
      assert.equal(entry.level, 'ERROR', `${entry.id}: F1 现状全部 ERROR`);
      assert.equal(entry.enforcementPoint, 'compile', `${entry.id}: F1 现状全部 compile`);
    }
  });

  it('C-1：RuleId union 成员要么在 RULE_TABLE 登记，要么在显式未实现名单', () => {
    const unionMembers = Object.keys(RULE_ID_UNIVERSE) as RuleId[];
    const registered = RULE_TABLE.map((entry) => entry.id);

    // 方向 1：RULE_TABLE 登记的 id 都是 union 成员（类型层已保证，运行时双保险）
    for (const id of registered) {
      assert.ok(
        unionMembers.includes(id),
        `${id}: RULE_TABLE 登记的 id 不在 RuleId union 里`,
      );
    }

    // 方向 2：union 里未登记的成员 == 显式未实现名单
    const unregisteredInTable = unionMembers.filter((m) => !registered.includes(m)).sort();
    const explicitlyUnimplemented = unionMembers
      .filter((m) => RULE_ID_UNIVERSE[m] === 'unimplemented')
      .sort();
    assert.deepEqual(
      unregisteredInTable,
      explicitlyUnimplemented,
      'union 成员与 RULE_TABLE 登记漂移了——要么补登记（并补测试），要么更新镜像分类（并写原因注释）',
    );

    // 名单本身锁定为 {E11, E16}：新增第三个「未实现」成员必须是有意行为
    // （镜像里带原因注释 + 记债），而不是静默扩列。
    assert.deepEqual(explicitlyUnimplemented, ['E11', 'E16']);
  });

  it('testId 可解析：每条规则的 it 名在对应测试文件里逐字存在', () => {
    const cache = new Map<string, string>();
    for (const entry of RULE_TABLE) {
      const hashAt = entry.testId.indexOf('#');
      const file = entry.testId.slice(0, hashAt); // repo-root 相对路径
      const itName = entry.testId.slice(hashAt + 1);
      if (!cache.has(file)) {
        // 本文件在 tests/ 下，'../' 回到仓库根
        cache.set(file, readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
      }
      const content = cache.get(file) as string;
      // it 名以带引号形式逐字存在（防子串巧合）
      assert.ok(
        content.includes(`'${itName}'`),
        `${entry.id}: testId 指向的测试用例不存在 —— ${entry.testId}`,
      );
    }
  });
});