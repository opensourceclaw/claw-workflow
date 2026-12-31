/**
 * 统一校验入口 —— 把结构规则 + K-1/K-2/K-3 串成一条流水线
 *
 * 顺序很重要：
 *   1. 结构规则（E1/E6a/E6c/E35）—— 图不合法，后面全部免谈
 *   2. selector 校验（E21/E22）
 *   3. 编译（应用裁剪）
 *   4. K-1（义务合成完整性）—— 义务本身要正确
 *   5. K-2（裁剪后的路径覆盖）—— 义务在每条路径上都被履行
 *   6. K-3（裁剪安全性）—— 用 K-2 的结果归因
 */

import { compile, type CompileInput, type CompileResult } from '../compile/compile.ts';
import type { ValidationResult, Violation } from '../types/plan.ts';
import { checkK1 } from './k1.ts';
import { checkK2 } from './k2.ts';
import { checkK3 } from './k3.ts';
import { checkCapabilities, checkE1, checkSelector } from './rules.ts';

export interface ValidateAndCompileResult {
  ok: boolean;
  violations: Violation[];
  plan: CompileResult['plan'] | undefined;
  warnings: string[];
}

/**
 * 从编译后的计划重建"裁剪后视图"的 spec，供 K-2 枚举路径。
 *
 * 关键：必须用编译器缝合后的转换集（plan.content.transitions），
 * 不能自己按"两端都存活"过滤 —— 那会把图剪断（我第一次就是这么错的）。
 */
function trimmedView(
  input: CompileInput,
  planTransitions: Array<{ from: string; to: string }>,
): CompileInput['spec'] {
  const { spec } = input;
  const disposition = new Map(
    input.profile.disposition.map((d) => [d.activityId, d] as const),
  );
  const kept = new Set<string>();
  for (const a of spec.activities) {
    const d = disposition.get(a.id);
    const trimmed =
      d !== undefined &&
      (d.kind === 'NOT_APPLICABLE' || d.kind === 'OMITTED_BY_PROFILE');
    if (!trimmed) kept.add(a.id);
  }

  // 出口若被裁掉，裁剪后的有效出口 = 从存活节点可达的原出口集合中的存活部分；
  // F1 保守处理：出口必须在裁剪后仍存活，否则 K-2 会报 NO_COMPLETION_PATH。
  return {
    ...spec,
    activities: spec.activities.filter((a) => kept.has(a.id)),
    transitions: planTransitions,
    exit: spec.exit.filter((e) => kept.has(e)),
  };
}

export function validateAndCompile(input: CompileInput): ValidateAndCompileResult {
  const violations: Violation[] = [];
  const warnings: string[] = [];

  // ── 1. 结构规则（原始 spec）
  violations.push(...checkE1(input.spec).violations);
  violations.push(...checkCapabilities(input.spec).violations);
  violations.push(...checkSelector(input.profile).violations);

  // 结构不合法则不继续（后续检查无意义）
  if (violations.length > 0) {
    return { ok: false, violations, plan: undefined, warnings };
  }

  // ── 2. 编译
  const compiled = compile(input);
  warnings.push(...compiled.warnings);

  // ── 3. K-1
  const k1 = checkK1(compiled.plan.content.obligations);
  violations.push(...k1.violations);

  // ── 4. K-2（裁剪后的图上做路径覆盖，用编译器缝合后的转换集）
  const trimmed = trimmedView(input, compiled.plan.content.transitions);
  const k2 = checkK2(trimmed, compiled.plan.content.obligations.composite);
  violations.push(...k2.violations);

  // ── 5. K-3：只判变换合法性，不复用 K-2 的结论
  //
  // 独立评审裁定：K-3 不承担安全证明。K-2 已经做了覆盖检查，
  // K-3 若再"解释"它，一是同一缺陷报两次，二是会漏掉
  // "K-2 通过但变换本身非法"的情形。
  const keptIds = new Set(
    compiled.plan.content.activities.map((a) => a.activityId),
  );
  const declaredRequiredIds = new Set(
    input.profile.disposition
      .filter((d) => d.kind === 'REQUIRED')
      .map((d) => d.activityId),
  );
  const k3 = checkK3({
    spec: input.spec,
    profile: input.profile,
    keptActivityIds: keptIds,
    compiledTransitions: compiled.plan.content.transitions,
    omissions: compiled.plan.content.omissions,
    stitchFailures: compiled.stitchFailures,
    declaredRequiredIds,
    ...(input.bypassAuthority !== undefined
      ? { bypassAuthority: input.bypassAuthority }
      : {}),
  });
  violations.push(...k3.violations);

  return {
    ok: violations.length === 0,
    violations,
    plan: compiled.plan,
    warnings,
  };
}
