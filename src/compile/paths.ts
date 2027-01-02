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
export interface PathEnumeration {
  paths: string[][];
  /**
   * 枚举是否因深度上界被截断。
   *
   * ChatGPT P0：不能把"枚举结果不完整"当作"已穷举所有路径"。
   * 空集合上的全称量化恒真 —— 若路径被截断到空，K-2 会静默通过。
   */
  truncated: boolean;
  /** 被剪掉的候选数（触达上界而未能完成的路径）。 */
  prunedCount: number;
}

export function enumeratePaths(spec: WorkflowSpec): string[][] {
  return enumeratePathsDetailed(spec).paths;
}

/**
 * 带截断标记的路径枚举。
 *
 * 与 enumeratePaths 的区别：它会报告自己有没有因深度上界剪掉路径。
 * K-2 必须用这个，不能用不带标记的版本 —— 否则截断会被当成"没有路径"。
 */
export function enumeratePathsDetailed(spec: WorkflowSpec): PathEnumeration {
  const maxDepth = spec.limits.maxTransitions;
  const exits = new Set(spec.exit);

  const adjacency = new Map<string, string[]>();
  for (const t of spec.transitions) {
    const list = adjacency.get(t.from);
    if (list === undefined) adjacency.set(t.from, [t.to]);
    else list.push(t.to);
  }

  const paths: string[][] = [];
  let prunedCount = 0;

  const walk = (node: string, path: string[], seen: Set<string>): void => {
    if (path.length > maxDepth) {
      prunedCount += 1;   // ← 被上界剪掉，不是"没有路径"
      return;
    }
    // 当 exit 为终端节点（sink）时，此递归自动终止（Vision 2027-01-02 裁定
    // exit 必为 sink；命中后沿出边继续的分支对合法图是死代码——非 sink 的
    // 出口现由 E29/P-2a 在编译期拒绝。实现保留不动，仅注记。）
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
  return { paths, truncated: prunedCount > 0, prunedCount };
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
