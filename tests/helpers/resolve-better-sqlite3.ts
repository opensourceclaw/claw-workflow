/**
 * 从兄弟仓库的 node_modules 解析 better-sqlite3（claw-graph 优先，devclaw 兜底）。
 *
 * 为什么：本仓库按任务书约束保持零依赖（constraint 6），而 spike 阶段
 * better-sqlite3@12.11.1 已安装在 ../claw-graph 与 ../devclaw。
 * 正式路径是消费方自行安装可选 peer（见 src/state/sqlite.ts 的
 * loadBetterSqlite3）；这里只是让测试在本机不联网也能跑。
 */

import { createRequire } from 'node:module';

import type { SqliteDatabaseConstructor } from '../../src/state/sqlite.ts';

/** 相对本文件（tests/helpers/）向上三级到 osprojects/。 */
const CANDIDATE_BASES = ['../../../claw-graph/package.json', '../../../devclaw/package.json'];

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
    `better-sqlite3 not found in sibling repos (tried: ${CANDIDATE_BASES.join(', ')}); details: ${errors.join(' | ')}`,
  );
}