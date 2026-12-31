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
 *   ❌ 未处理 Unicode 规范化形式（NFC/NFD）—— 偏离项
 *   ❌ 未拦截 BigInt / NaN / Infinity —— 偏离项，由调用方保证
 *
 * 偏离项必须在 drift lock 测试里断言，不能口头声明。
 */

import { createHash } from 'node:crypto';

export const CANONICAL_SPEC = {
  standard: 'RFC 8785 (JCS) subset',
  deviations: [
    'no unicode normalization (NFC/NFD not applied)',
    'no BigInt/NaN/Infinity rejection (caller must guarantee)',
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
