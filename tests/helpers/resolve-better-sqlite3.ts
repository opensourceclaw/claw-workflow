/**
 * 解析 better-sqlite3（可选 peer），供测试使用。
 *
 * 解析顺序（第一个成功的获胜）：
 *   1. **本仓 node_modules** — 装了可选 peer 的消费方 / CI 走这条
 *   2. `../claw-graph` — 兄弟仓库（开发环境常用，免重复安装）
 *   3. `../devclaw` — 兵底兄弟仓库
 *
 * 为什么本仓优先：CI 克隆的是**单个仓库**，兄弟目录不存在。
 * 如果只查兄弟仓库，CI 里即使 `npm i -D better-sqlite3` 也解析不到——
 * 2027-01-02 实测证实：装在本地 node_modules 后测试仍全红。
 * README 的 Testing Prerequisite 段落仍适用（缺包时给出安装指引）。
 */

import { createRequire } from 'node:module';

import type { SqliteDatabaseConstructor } from '../../src/state/sqlite.ts';

/**
 * 自仓（`./package.json` = 仓库根）排第一；其余相对本文件
 * （`tests/helpers/`）向上三级到 `osprojects/`。
 */
const CANDIDATE_BASES = [
  './package.json',
  '../../../claw-graph/package.json',
  '../../../devclaw/package.json',
] as const;

export function resolveLocalBetterSqlite3(): SqliteDatabaseConstructor {
  const errors: string[] = [];
  for (const base of CANDIDATE_BASES) {
    try {
      const req = createRequire(new URL(base, import.meta.url));
      return req('better-sqlite3') as SqliteDatabaseConstructor;
    } catch (err) {
      errors.push(`${base}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  throw new Error(
    `better-sqlite3 not found (tried: ${CANDIDATE_BASES.join(', ')}).\n` +
      `Install it as an optional devDependency: npm i -D better-sqlite3@^12\n` +
      `Details: ${errors.join(' | ')}`,
  );
}