/**
 * describe() drift lock —— 让库的自述不能撒谎。
 *
 * 为什么需要这个：
 *
 * `describe()` 是这个库唯一一个「人可以直接问」的接口。2027-01-02 它同时
 * 四处在说假话：
 *
 *   1. version 停在 '0.1.0'，而 package.json 已是 '1.0.0-beta.1'
 *   2. capabilities 列的是「structure rules E1/E6a/E6c/E21/E22/E35」——
 *      E29 已实现但不在清单里
 *   3. notYetClaimed 仍写 'SQLite backend and crash-recovery evidence'，
 *      而 SQLite 端口已实现（534 行、18 个崩溃/并发测试）
 *   4. notYetClaimed 仍写 'runtime rules E24 / E29 / E30-E36'，
 *      而 E29 已在编译期实现
 *
 * 3 和 4 的性质是「把自己已经做好的事说成没做」—— 这比夸大更隐蔽，因为
 * 没有人会去质疑一个低估自己的声明。它让外部对能力的判断系统性偏低，
 * 也让「还差什么」这个问题的答案失真。
 *
 * 这几个测试锁定的是**声明与事实的一致性**，不是实现行为：
 *   D1  version 必须等于 package.json
 *   D2  规则清单必须等于 RULE_TABLE（派生 + 锁定，双保险）
 *   D3  notYetClaimed 不得包含已实现项
 *   D4  stage 不得声称未验收（P0-1 已 CLOSED）
 *   D5  不得声称有执行引擎（那是 beta.3 的事）
 *
 * 与 canonical-jcs-drift-lock / rule-registry drift lock 同一哲学：
 * 声明清单被精确锁定，任何未 accompanying 测试的变更都会失败。
 */

import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { describe as describeKernel, RULE_TABLE, VERSION } from '../src/index.ts';

/** package.json 的 version —— 版本号的唯一权威。 */
const PKG = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
) as { version: string };

describe('describe() drift lock', () => {
  it('D1: version 必须等于 package.json（两处独立声明是漂移的温床）', () => {
    assert.equal(
      VERSION,
      PKG.version,
      `src/index.ts 的 VERSION (${VERSION}) 与 package.json (${PKG.version}) 不一致 —— ` +
        '发布时改了一处忘了另一处，任何消费方读到的版本都是错的',
    );
    assert.equal(
      describeKernel().version,
      PKG.version,
      'describe().version 必须与 package.json 一致',
    );
  });

  it('D2: capabilities 里的规则清单必须等于 RULE_TABLE 的 id 集合', () => {
    const caps = describeKernel().capabilities;
    // 找那条以规则 id 列表结尾的 capability。
    // 不断言它的措辞（措辞可以改），只断言它包含的 id 集合。
    const ruleLine = caps.find((c) => c.includes('rules '));
    assert.ok(ruleLine !== undefined, 'capabilities 里找不到规则清单那一行');

    const listed = new Set(
      (ruleLine.split('rules ')[1] ?? '')
        .split('/')
        .map((s) => s.trim())
        .filter(Boolean),
    );
    const expected = new Set(RULE_TABLE.map((r) => r.id));

    assert.deepEqual(
      [...listed].sort(),
      [...expected].sort(),
      `describe() 列的规则 (${[...listed].sort().join(', ')}) 与 RULE_TABLE ` +
        `(${[...expected].sort().join(', ')}) 不一致 —— 新增/删除规则时必须同步 describe()`,
    );
  });

  it('D3: notYetClaimed 不得包含已经实现的能力', () => {
    const gap = describeKernel().notYetClaimed;

    // 每条都是「曾经没做、现在做了」的具体指控。留着它们就是把自己说小了。
    const nowImplemented = [
      { needle: 'SQLite backend', why: 'SqliteWorkflowPersistencePort 已实现（含 S1 跨进程 CAS）' },
      { needle: 'E29', why: 'E29 P-1/P-2a/P-2b 已在编译期实现（checkE29）' },
    ];

    for (const { needle, why } of nowImplemented) {
      const hit = gap.find((g) => g.includes(needle));
      assert.equal(
        hit,
        undefined,
        `notYetClaimed 仍列着已实现项「${needle}」：${why}。` +
          '把做好的事说成没做，会让外部对能力的判断系统性偏低 —— 请删除该条',
      );
    }
  });

  it('D4: stage 不得声称「未验收」（P0-1 已 CLOSED）', () => {
    const stage = describeKernel().stage;
    assert.ok(
      !/acceptance deferred|not accepted|未验收/i.test(stage),
      `stage 仍声称未验收：${stage} —— P0-1 已于 709473c CLOSED，Vision 第二签确认`,
    );
  });

  it('D5: 必须声明自己不是执行引擎（否则是最危险的夸大）', () => {
    const gap = describeKernel().notYetClaimed;
    assert.ok(
      gap.some((g) => /execution engine/i.test(g)),
      'notYetClaimed 必须显式声明「没有执行引擎」—— 这个库只做编译/校验/持久化，' +
        '不调度活动、不产生任何副作用。漏掉这一条会让读者误以为它能跑工作流',
    );
  });
});
