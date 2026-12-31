/**
 * K-2 校验器原型 — 同时实现旧（存在性）与新（路径覆盖）算法
 *
 * 目的：证明 00/01/02/03 四个 fixture 能区分两种实现。
 * 这不是产品代码。它是 F1 的可行性证明 + 我对自己理解的验证。
 *
 * 无外部依赖，只用 Node 内置。
 */

'use strict';

// ─────────────────────────────────────────────────────────────
// 图工具：枚举 entry → exit 的全部允许路径（限深剪枝）
// ─────────────────────────────────────────────────────────────

/**
 * 枚举从 entry 到任一 exit 的全部简单路径 + 受深度上界限制的路径。
 * 为什么要有上界：有环图路径数无限，契约里 limits.maxTransitions 就是这个上界。
 */
function enumeratePaths(spec) {
  const out = [];
  const maxDepth = spec.limits?.maxTransitions ?? 20;
  const exits = new Set(spec.exit);
  const adj = new Map();
  for (const t of spec.transitions) {
    if (!adj.has(t.from)) adj.set(t.from, []);
    adj.get(t.from).push(t.to);
  }

  const walk = (node, path, seen) => {
    if (path.length > maxDepth) return;          // 深度上界
    if (exits.has(node)) out.push([...path]);    // 到达出口，记一条
    for (const next of adj.get(node) ?? []) {
      if (seen.has(next)) continue;              // 简单路径：不重复节点
      seen.add(next);
      path.push(next);
      walk(next, path, seen);
      path.pop();
      seen.delete(next);
    }
  };

  walk(spec.entry, [spec.entry], new Set([spec.entry]));
  return out;
}

// ─────────────────────────────────────────────────────────────
// 旧算法：存在性（Candidate Coverage）—— 我的错误版本
// ─────────────────────────────────────────────────────────────

function checkK2Existence(spec, obligations) {
  const activityIds = new Set(spec.activities.map(a => a.id));
  const violations = [];

  for (const obl of obligations) {
    // 只要有一条 anyOf 方案的活动都在计划里，就通过
    const satisfied = (obl.anyOf ?? []).some(f =>
      f.allOfActivities.every(id => activityIds.has(id))
    );
    if (!satisfied) {
      violations.push({
        rule: 'K-2', code: 'NO_FULFILLMENT_CANDIDATE', obligationId: obl.id,
      });
    }
  }
  return violations;
}

// ─────────────────────────────────────────────────────────────
// 新算法：路径覆盖（Path Coverage）—— ChatGPT 的修正版
// ─────────────────────────────────────────────────────────────

/**
 * 对每条允许完成路径 p、每条适用义务 o：
 *   ∃ 一条获准履行方案 f，使 Satisfied(f, p)
 *
 * Satisfied(f, p) 的含义（本原型的最小定义）：
 *   1. f.allOfActivities ⊆ p                 活动都在该路径上
 *   2. 顺序约束在 p 中成立                     before 出现在 after 之前
 *   3. enforcementPoint 时点成立              见下
 */
function checkK2PathCoverage(spec, obligations) {
  const paths = enumeratePaths(spec);
  const violations = [];

  for (const obl of obligations) {
    for (const p of paths) {
      // 找出最"接近成立"的失败原因，用于精确诊断
      let bestReason = 'NO_APPLICABLE_FULFILLMENT';
      let covered = false;

      for (const f of obl.anyOf ?? []) {
        const r = evaluate(f, p, obl);
        if (r.ok) { covered = true; break; }
        // 优先级：活动缺失 < 顺序违反 < 检查点违反（越具体越有用）
        if (r.reason === 'ENFORCEMENT_POINT_VIOLATED') bestReason = r.reason;
        else if (r.reason === 'ORDER_CONSTRAINT_VIOLATED' && bestReason !== 'ENFORCEMENT_POINT_VIOLATED')
          bestReason = r.reason;
      }

      if (!covered) {
        violations.push({
          rule: 'K-2',
          code: bestReason,
          obligationId: obl.id,
          uncoveredPath: p,
          enforcementPoint: obl.enforcementPoint,
        });
      }
    }
  }
  return violations;
}

function evaluate(fulfillment, path, obligation) {
  const pos = new Map();
  path.forEach((id, i) => pos.set(id, i));

  // 1. 活动都在路径上
  for (const id of fulfillment.allOfActivities) {
    if (!pos.has(id)) return { ok: false, reason: 'NO_APPLICABLE_FULFILLMENT' };
  }

  // 2. 顺序约束
  for (const oc of fulfillment.orderConstraints ?? []) {
    const bi = pos.has(oc.before) ? pos.get(oc.before) : -1;
    const ai = pos.has(oc.after) ? pos.get(oc.after) : -1;
    if (bi < 0 || ai < 0) return { ok: false, reason: 'NO_APPLICABLE_FULFILLMENT' };
    if (bi >= ai) return { ok: false, reason: 'ORDER_CONSTRAINT_VIOLATED' };
  }

  // 3. enforcementPoint：义务必须在指定时点之前已满足
  const ep = obligation.enforcementPoint;
  if (ep?.kind === 'before_activity' && pos.has(ep.activityId)) {
    const lastFulfillIdx = Math.max(
      ...fulfillment.allOfActivities.map(id => pos.get(id))
    );
    if (lastFulfillIdx >= pos.get(ep.activityId)) {
      return { ok: false, reason: 'ENFORCEMENT_POINT_VIOLATED' };
    }
  }

  return { ok: true };
}

// ─────────────────────────────────────────────────────────────
// 运行器
// ─────────────────────────────────────────────────────────────

const fs = require('node:fs');
const path = require('node:path');

const dir = path.join(__dirname, 'fixtures', 'k2-path-coverage');
const files = fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort();

let failures = 0;

console.log('='.repeat(78));
console.log('K-2 fixture 验证：旧算法（存在性）vs 新算法（路径覆盖）');
console.log('='.repeat(78));

for (const file of files) {
  const fx = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
  const paths = enumeratePaths(fx.spec);

  const oldV = checkK2Existence(fx.spec, fx.obligations);
  const newV = checkK2PathCoverage(fx.spec, fx.obligations);

  const oldVerdict = oldV.length ? 'REJECT' : 'ACCEPT';
  const newVerdict = newV.length ? 'REJECT' : 'ACCEPT';
  const expected = fx.expected.verdict;

  const newOk = newVerdict === expected;
  if (!newOk) failures++;

  console.log('');
  console.log(`▸ ${file}`);
  console.log(`  路径数: ${paths.length}`);
  paths.forEach((p, i) => console.log(`    P${i + 1}: ${p.join(' → ')}`));
  console.log(`  旧算法: ${oldVerdict}${oldVerdict === expected ? '  (偶然正确)' : '  ← 错误'}`);
  console.log(`  新算法: ${newVerdict}${newOk ? '  ✓ 符合期望' : '  ✗ 与期望不符'}`);
  if (newV.length) {
    for (const v of newV) {
      console.log(`     - ${v.code} [${v.obligationId}]` +
        (v.uncoveredPath ? ` path=${v.uncoveredPath.join('→')}` : ''));
    }
  }
}

console.log('');
console.log('='.repeat(78));
console.log(`新算法: ${files.length - failures}/${files.length} 符合期望`);
process.exit(failures === 0 ? 0 : 1);
