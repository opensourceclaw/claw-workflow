/**
 * JCS drift lock —— canonical.ts 偏离声明的测试锁定
 *
 * 任务：task-friday-canonical-drift-lock-20270102.md（G1-a，P0-1 唯一阻塞）
 *
 * 背景：canonical.ts 头部声明「偏离项必须在 drift lock 测试里断言，不能
 * 口头声明」，但 tests/ 对此零覆盖——声明与锁定脱节正是这个家族反复吃亏
 * 的形态。本文件把每条声明变成可执行断言：
 *
 *   D1/D2  Unicode 规范化未应用（真实偏离）——锁定「NFC/NFD 不同串、
 *          语义相同 ≠ 同 digest」的实际行为
 *   D3/D4  BigInt / NaN / Infinity 拦截——**断言的是观察到的实际行为**
 *          （抛错 + 稳定消息），不是期望行为。2027-01-02 探测确认实现
 *          一直在拒；原声明「未拦截，由调用方保证」是错的（G1-b 已修正
 *          声明本身，本测试锁定修正后的事实）
 *   D5     CANONICAL_SPEC.deviations 清单精确锁定（元级 drift lock）——
 *          未来任何人增删改偏离项而忘记补测试，D5 会红
 *
 * 断言依据（2027-01-02 实测，非记忆）：
 *   BigInt(1)  → THROW "canonicalize: BigInt is not JSON-representable"
 *   NaN/±Inf   → THROW "canonicalize: non-finite number is not representable in JSON"
 *   NFC(é)/NFD(e+◌́) → canonicalize 输出不同、hashContent 不同、
 *                        normalize('NFC') 后语义相同
 */

import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';

import {
  CANONICAL_SPEC,
  canonicalize,
  hashContent,
} from '../src/compile/canonical.ts';

const NFC_E = 'é'; // é，预组合
const NFD_E = 'é'; // e + 组合尖音符

const BIGINT_MSG = 'canonicalize: BigInt is not JSON-representable';
const NONFINITE_MSG = 'canonicalize: non-finite number is not representable in JSON';

describe('JCS drift lock (canonical.ts)', () => {
  it('D1: Unicode 规范化未应用 —— NFC 与 NFD 的同一字符算出不同 canonical 串', () => {
    const nfc = canonicalize({ a: NFC_E });
    const nfd = canonicalize({ a: NFD_E });

    // 前提成立：两串在 NFC 归一后语义相同（否则 D1/D2 无意义）
    assert.equal(NFC_E.normalize('NFC'), NFD_E.normalize('NFC'));

    // drift lock：canonicalize 不做归一 —— 两者必须不同
    assert.notEqual(nfc, nfd, '漂移锁定：canonicalize 不应用 NFC/NFD');
    // 字节级不同（排除「显示相同」的巧合）
    assert.notEqual(
      Buffer.from(nfc, 'utf8').toString('hex'),
      Buffer.from(nfd, 'utf8').toString('hex'),
    );
  });

  it('D2: 后果锁定 —— 语义相同的字符串产生不同 digest（这是真实风险）', () => {
    const h1 = hashContent({ a: NFC_E });
    const h2 = hashContent({ a: NFD_E });

    assert.notEqual(h1, h2, '漂移锁定：语义相同 ≠ 同 digest —— 本偏离的真实风险');
    // digest 形状锁定（sha256: 前缀 + 64 hex）
    assert.match(h1, /^sha256:[0-9a-f]{64}$/);
    assert.match(h2, /^sha256:[0-9a-f]{64}$/);
  });

  it('D3: BigInt 被拦截（修正后的事实 —— 声明曾错称「未拦截」）', () => {
    // 观察到的实际行为（2027-01-02 探测 + 源码核对），不是期望行为：
    assert.throws(() => canonicalize({ a: 1n }), {
      name: 'Error',
      message: BIGINT_MSG,
    });
    // 根级 BigInt 同样拦截（typeof 检查在根级生效）
    assert.throws(() => canonicalize(1n), { name: 'Error', message: BIGINT_MSG });
    // 数组内 BigInt 同样拦截（递归路径）
    assert.throws(() => canonicalize([1n]), { name: 'Error', message: BIGINT_MSG });
  });

  it('D4: NaN / Infinity / -Infinity 被拦截', () => {
    for (const bad of [NaN, Infinity, -Infinity]) {
      assert.throws(() => canonicalize({ a: bad }), {
        name: 'Error',
        message: NONFINITE_MSG,
      });
    }
    // 根级同样拦截
    assert.throws(() => canonicalize(NaN), { name: 'Error', message: NONFINITE_MSG });
    assert.throws(() => canonicalize(Infinity), { name: 'Error', message: NONFINITE_MSG });
    assert.throws(() => canonicalize(-Infinity), { name: 'Error', message: NONFINITE_MSG });
  });

  // D5 只应在偏离语义变化时更新（新增/删除/合并偏离项）。
  // 纯措辞调整（不影响测试含义）不应触发此测试 —— 由 reviewer 决定是否重新编写。
  // （Vision 2027-01-02 复核建议；本行由 Jarvis 在其 review 回执后补入，非 Friday 原文）
  it('D5: CANONICAL_SPEC 精确锁定（元级 drift lock —— 增删改任何一项都会红）', () => {
    // 2027-01-02 修正后：偏离项 = 1（Unicode 规范化）。
    // 原第二项 'no BigInt/NaN/Infinity rejection (caller must guarantee)'
    // 已删除 —— 实现一直抛错，该「偏离」不存在（G1-b）。
    assert.deepEqual(
      [...CANONICAL_SPEC.deviations],
      ['no unicode normalization (NFC/NFD not applied)'],
      'deviations 清单被改动 —— 改动者必须同步更新本测试并想清楚新偏离的测试锁定',
    );
    assert.equal(
      CANONICAL_SPEC.deviations.length,
      1,
      'deviations 数量锁定：加第三项前必须先有对应 drift lock 测试',
    );
    // 标准与算法声明同样锁定（它们是被引用的合同字段）
    assert.equal(CANONICAL_SPEC.standard, 'RFC 8785 (JCS) subset');
    assert.equal(CANONICAL_SPEC.hashAlgorithm, 'sha256');
  });
});