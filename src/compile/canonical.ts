/**
 * 规范化序列化 + 内容指纹
 *
 * E27 要求引用具名标准。本项目实现 RFC 8785 (JCS) 的一个子集，
 * 并明确声明偏离项 —— 不自称完整 JCS。
 *
 * JCS 子集实现：
 *   ✅ 对象键按 UTF-16 码元排序
 *   ✅ 剥离 undefined（JCS 不处理 undefined）
 *   ✅ 数组顺序保持原样（JCS 不排数组；数组序是语义，由编译器保证确定性）
 *   ✅ 数字按 ECMAScript Number→String 规则
 *   ✅ 拦截 BigInt / NaN / Infinity（抛错）—— 与 RFC 8785 的可表示性约束一致，
 *      **不是偏离项**。（2027-01-02 修正：此处原声明「未拦截，由调用方保证」，
 *      与实现不符——实现一直在拒。声明一个不存在的缺口比没有声明更危险：
 *      它让 drift lock 测试去锁一个假想的行为。现由 D3/D4 锁定实际行为。）
 *   ❌ 未处理 Unicode 规范化形式（NFC/NFD）—— 偏离项（由 D1/D2 锁定）
 *
 * 偏离项必须在 drift lock 测试里断言，不能口头声明。
 * drift lock：tests/canonical-jcs-drift-lock.test.ts（D1–D5，D5 精确锁定
 * CANONICAL_SPEC.deviations 清单本身——增删任何一项都会红）。
 */

import { createHash } from 'node:crypto';

export const CANONICAL_SPEC = {
  standard: 'RFC 8785 (JCS) subset',
  // 2027-01-02：原第二项 'no BigInt/NaN/Infinity rejection (caller must
  // guarantee)' 已删除——实现一直在拒（抛错），该「偏离」不存在，且拒绝
  // 非有限数/BigInt 本就是 RFC 8785 可表示性约束的要求。D5 精确锁定本数组。
  deviations: [
    'no unicode normalization (NFC/NFD not applied)',
  ],
  hashAlgorithm: 'sha256',
} as const;

/** 规范化序列化：对象键排序，剥离 undefined，数组保序。 */
export function canonicalize(value: unknown): string {
  if (value === null) return 'null';

  const t = typeof value;
  if (t === 'string') return JSON.stringify(value);
  if (t === 'number') {
    if (!Number.isFinite(value as number)) {
      throw new Error('canonicalize: non-finite number is not representable in JSON');
    }
    return JSON.stringify(value);
  }
  if (t === 'boolean') return value ? 'true' : 'false';
  if (t === 'bigint') throw new Error('canonicalize: BigInt is not JSON-representable');
  if (t === 'undefined') throw new Error('canonicalize: undefined at root');

  if (Array.isArray(value)) {
    // 数组保序（JCS 不排数组）
    return '[' + value.map((v) => canonicalize(v)).join(',') + ']';
  }

  if (t === 'object') {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj).filter((k) => obj[k] !== undefined);
    // JCS：按 UTF-16 码元排序
    keys.sort();
    const parts: string[] = [];
    for (const k of keys) {
      parts.push(JSON.stringify(k) + ':' + canonicalize(obj[k]));
    }
    return '{' + parts.join(',') + '}';
  }

  throw new Error(`canonicalize: unsupported type ${t}`);
}

/** contentHash = sha256(canonicalize(content))。 */
export function hashContent(content: unknown): string {
  const canonical = canonicalize(content);
  return 'sha256:' + createHash('sha256').update(canonical, 'utf8').digest('hex');
}
