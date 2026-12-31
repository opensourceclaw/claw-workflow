/**
 * K-1：Obligation Preservation（义务保持）
 *
 * 语义（ChatGPT 裁定）：
 *   有效计划必须保留所有本次适用的 Spec / Host / Regulatory 强制义务；
 *   Profile 只能增加，不能静默删除或降低义务。
 *
 * 三条检查：
 *   K1-a  composite 必须含四源全部义务（按 id 去重无遗漏）
 *   K1-b  同 id 的义务必须逐字段相同（"弱化"无定义的解法 —— Friday C-2）
 *   K1-c  每条义务的 registrationRef / basisRef 必须非空（可解析性的最小断言）
 */

import type {
  CompositeObligations,
  ValidationResult,
  Violation,
} from '../types/plan.ts';
import type { Obligation } from '../types/spec.ts';

/** K-1b 用的逐字段比较签名（不含 source —— 同 id 来自不同源是合法的）。 */
function obligationSignature(o: Obligation): string {
  return JSON.stringify({
    id: o.id,
    kind: o.kind,
    basisRef: o.basisRef,
    enforcementPoint: o.enforcementPoint,
    anyOf: [...o.anyOf]
      .map((f) => ({
        id: f.id,
        allOfActivities: [...f.allOfActivities].sort(),
        orderConstraints: f.orderConstraints
          ? [...f.orderConstraints].sort((a, b) =>
              (a.before + a.after).localeCompare(b.before + b.after),
            )
          : null,
        evidenceRequirements: [...f.evidenceRequirements].sort((a, b) =>
          (a.kind + a.validatorRef).localeCompare(b.kind + b.validatorRef),
        ),
        registrationRef: f.registrationRef,
        guardRef: f.guardRef ?? null,
      }))
      .sort((a, b) => a.id.localeCompare(b.id)),
  });
}

export function checkK1(obligations: CompositeObligations): ValidationResult {
  const violations: Violation[] = [];

  const sources: Array<[string, Obligation[]]> = [
    ['spec', obligations.bySource.spec],
    ['host', obligations.bySource.host],
    ['regulatory', obligations.bySource.regulatory],
    ['profileAdditional', obligations.bySource.profileAdditional],
  ];

  // K1-a：composite 必须含四源全部义务
  const compositeIds = new Set(obligations.composite.map((o) => o.id));
  for (const [sourceName, list] of sources) {
    for (const o of list) {
      if (!compositeIds.has(o.id)) {
        violations.push({
          rule: 'K-1',
          code: 'OBLIGATION_MISSING_FROM_COMPOSITE',
          message: `义务 ${o.id} 来自 ${sourceName} 但不在 composite 中`,
          obligationId: o.id,
        });
      }
    }
  }

  // K1-b：同 id 必须逐字段相同（"弱化"的替代定义）
  const byId = new Map<string, Array<{ source: string; sig: string }>>();
  for (const [sourceName, list] of sources) {
    for (const o of list) {
      const entry = byId.get(o.id);
      const sig = obligationSignature(o);
      if (entry === undefined) byId.set(o.id, [{ source: sourceName, sig }]);
      else entry.push({ source: sourceName, sig });
    }
  }
  for (const [id, entries] of byId) {
    const first = entries[0];
    if (first === undefined) continue;
    for (const e of entries.slice(1)) {
      if (e.sig !== first.sig) {
        violations.push({
          rule: 'K-1',
          code: 'OBLIGATION_WEAKENED',
          message:
            `义务 ${id} 在 ${first.source} 与 ${e.source} 中内容不同 —— ` +
            `同 id 必须逐字段相同（不允许"弱化"）`,
          obligationId: id,
        });
      }
    }
  }

  // K1-c：basisRef / registrationRef 非空
  for (const o of obligations.composite) {
    if (o.basisRef.trim() === '') {
      violations.push({
        rule: 'K-1',
        code: 'OBLIGATION_NO_BASIS',
        message: `义务 ${o.id} 缺少 basisRef`,
        obligationId: o.id,
      });
    }
    if (o.anyOf.length === 0) {
      violations.push({
        rule: 'K-1',
        code: 'OBLIGATION_NO_FULFILLMENT',
        message: `义务 ${o.id} 没有任何履行方案（anyOf 为空）`,
        obligationId: o.id,
      });
    }
    for (const f of o.anyOf) {
      if (f.registrationRef.trim() === '') {
        violations.push({
          rule: 'K-1',
          code: 'FULFILLMENT_NOT_REGISTERED',
          message: `义务 ${o.id} 的履行方案 ${f.id} 缺少 registrationRef`,
          obligationId: o.id,
        });
      }
    }
  }

  return { ok: violations.length === 0, violations };
}
