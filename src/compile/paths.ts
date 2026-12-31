/**
 * 图工具 —— 枚举 entry → exit 的全部允许路径
 *
 * 关键点（F1 的核心算法）：
 * - 有环图路径无限，用 limits.maxTransitions 作深度上界剪枝
 * - 只走简单路径（不重复节点），避免环上的无限枚举
 * - 这是 K-2 路径覆盖的实现基础
 */

import type { WorkflowSpec } from '../types/spec.ts';

/**
 * 枚举从 entry 到任一 exit 的全部简单路径，受深度上界限制。
 *
 * 上界的语义：路径最多包含 maxTransitions 个节点。
 * 契约允许环（否则 maxTransitions 无意义），所以必须有上界。
 */
export function enumeratePaths(spec: WorkflowSpec): string[][] {
  const maxDepth = spec.limits.maxTransitions;
  const exits = new Set(spec.exit);

  const adjacency = new Map<string, string[]>();
  for (const t of spec.transitions) {
    const list = adjacency.get(t.from);
    if (list === undefined) adjacency.set(t.from, [t.to]);
    else list.push(t.to);
  }

  const paths: string[][] = [];

  const walk = (node: string, path: string[], seen: Set<string>): void => {
    if (path.length > maxDepth) return;
    if (exits.has(node)) paths.push([...path]);

    for (const next of adjacency.get(node) ?? []) {
      if (seen.has(next)) continue;
      seen.add(next);
      path.push(next);
      walk(next, path, seen);
      path.pop();
      seen.delete(next);
    }
  };

  walk(spec.entry, [spec.entry], new Set([spec.entry]));
  return paths;
}

/** 可达活动集合（E1 的可达性检查，也是 K-2 的适用范围）。 */
export function reachableActivities(spec: WorkflowSpec): Set<string> {
  const adjacency = new Map<string, string[]>();
  for (const t of spec.transitions) {
    const list = adjacency.get(t.from);
    if (list === undefined) adjacency.set(t.from, [t.to]);
    else list.push(t.to);
  }

  const seen = new Set<string>([spec.entry]);
  const stack = [spec.entry];
  while (stack.length > 0) {
    const node = stack.pop()!;
    for (const next of adjacency.get(node) ?? []) {
      if (!seen.has(next)) {
        seen.add(next);
        stack.push(next);
      }
    }
  }
  return seen;
}
