# claw-workflow

<div align="center">

**Embedded Workflow Kernel for the Claw Family**

*Governance-Preserving Adaptive Workflow*

[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)
[![Version](https://img.shields.io/badge/Version-0.1.0%20(F1)-blue.svg)](https://github.com/opensourceclaw/claw-workflow)
[![Status](https://img.shields.io/badge/Status-F1%20Kernel%20MVP-orange.svg)](#milestones-and-progress)
[![Tests](https://img.shields.io/badge/Tests-40%20passing-brightgreen.svg)](#testing)

</div>

---

## Project Overview

claw-workflow is the **shared trusted-workflow kernel** for the Claw family. It turns "which steps should this task follow" into an object that can be **compiled, trimmed, and audited** — and delegates the four decisions it must not make (decision, authorization, evaluation, evidence) to the family components that already own them.

It is **not** a general-purpose workflow platform competing with LangGraph or Temporal. It is the component DevClaw, and later NeoClaw / SciAgent / WorkClaw, embed in order to keep governance intact while changing process shape.

### Core Features

| Feature | Description |
|---------|-------------|
| **Domain-Neutral Spec** | `WorkflowSpec` describes activities and transitions; no DevClaw concepts in Core |
| **Profile Compilation** | `WorkflowProfile` trims a spec per task tier; compiled into an immutable `EffectiveWorkflowPlan` |
| **Obligation Preservation** | K-1: every applicable obligation survives trimming; Profile may only add |
| **Fulfillment Coverage** | K-2: **every allowed completion path** must have a verifiable way to discharge each obligation |
| **Safe Transformation** | K-3: a trim is legal only if it breaks no authorization, acceptance, evidence or escalation rule; fail closed |
| **Deterministic Hashing** | Versioned internal canonicalization + SHA-256; audit fields excluded from the content hash |
| **Recovery Classification** | Persistence port distinguishes PENDING / IN_FLIGHT / SUCCEEDED / UNKNOWN — never blind replay |
| **Zero Runtime Dependencies** | Node 24 strips types natively; no `npm install` required to run tests |

### Why claw-workflow?

Multi-agent development systems hard-code their process. DevClaw declares nine stages; whether a bugfix needs all nine is a question the pipeline cannot answer, because the flow is a single fixed chain. The usual workaround — letting each task carry its own script — loses exactly the guarantees that make the pipeline trustworthy.

claw-workflow keeps both:

- **Flexibility**: a heavyweight milestone and a one-line fix can take different paths through the same spec
- **Governance**: the mandatory obligations cannot be trimmed away, and every remaining path must still satisfy them
- **Auditability**: the effective plan is content-hashed, so "what was approved" is a fingerprint rather than a memory
- **Composability**: decision, authorization, evaluation and evidence stay with claw-decision, claw-gov, claw-eva and the Ledger

---

## Design Principle

> **Mandatory Obligations Are Invariant; Fulfillment Paths May Vary Under Approved Rules.**

Three rules follow from that single sentence:

| Rule | Name | Meaning |
|---|---|---|
| **K-1** | Obligation Preservation | The effective plan retains all applicable Spec / Host / Regulatory obligations. Profile may add; it may not silently delete or weaken. |
| **K-2** | Fulfillment Coverage | For every allowed completion path and every applicable obligation, an approved fulfilment exists that holds on that path. Obligations need not map one-to-one onto activities — but a substitute path must be registered, shown to meet its preconditions, and able to produce acceptance evidence. |
| **K-3** | Safe Profile Transformation | Trimming an activity is legal only when it breaks no required authorization, acceptance, independent verification, evidence or risk-escalation rule. When equivalence cannot be shown, fail closed. |

Note the abstraction level: **an obligation is a promise; an activity is one way to keep it.** Protecting activities would forbid legal designs; protecting obligations with path coverage does not.

---

## Competitive Positioning

claw-workflow does **not** compete with general workflow engines, and this section exists to state that plainly rather than to claim an advantage.

### Comprehensive Comparison

| Dimension | LangGraph / Temporal | claw-workflow |
|---|---|---|
| Primary purpose | General execution orchestration | Governance-preserving process shaping for a family |
| Scope | Broad: routing, state, retries, distribution | Narrow: spec, profile, compiled plan, invariants |
| Execution engine | Owns it | **Borrows the host** (OpenClaw / Pi Agent); no engine in v1 |
| Authorization | Out of scope | **Delegates to host PEP + claw-gov** |
| Evaluation | Out of scope | **Delegates to claw-eva** |
| Evidence / audit | Out of scope | **Delegates to the Ledger** |
| Persistence | Built-in durable execution | Early: run projection only; authority migration only after CAS and crash tests |
| Best fit | You need a workflow engine | You already have a runtime and need process variants that stay governed |

### When to Choose Which

- **Choose LangGraph or Temporal** when the workflow *is* the product and you need a general execution substrate.
- **Choose claw-workflow** when you are building inside the Claw family and the problem is "this task needs a smaller process without losing its obligations."

### Summary

claw-workflow's value is measured by whether it reduces process-integration cost inside the family while preserving governance — not by feature parity with a workflow platform.

---

## Milestones and Progress

| Version | Date | Theme | Status |
|---------|------|-------|--------|
| **v0.1.0 (F1)** | 2026-12-31 | Kernel MVP: compile, K-1/K-2/K-3, deterministic hash, structure rules | **MVP implemented — not yet accepted** |
| v0.1.0 (F2-port) | 2026-12-31 | `WorkflowPersistencePort`: CAS, atomic commit, recovery classification | **Prototype — not yet accepted** |
| F2 (SQLite) | — | Real SQLite adapter + crash injection | Blocked on claw-graph node-type extension |
| F3 | — | DevClaw integrated shadow, zero real side effects | Blocked on claw-obs trace extension |
| F4a | — | Second-domain contract compatibility | Planned |
| F4b | — | Real family reuse (requires a real second consumer) | Planned |

### Upcoming

- claw-graph `NODE_TYPES` extension for `workflow_run` / `activity` / `activity_attempt` (FAM-003)
- claw-obs trace context and lifecycle event types (FAM-007)
- Runtime rules E24 / E29 / E30–E36
- Real claw-gov integration against host PEP
- Predicate registry with a real schema resolver (currently a one-schema stub)

### Not Yet Claimed

The following are **absent**, and are listed so they are not mistaken for present:

- No SQLite backend, therefore no crash-recovery evidence
- No real claw-gov, claw-obs or claw-decision integration
- No shadow execution, therefore no zero-side-effect evidence
- No classification constraints (E16–E18)
- No schema resolver beyond a single fixture schema

---

## Installation

### Prerequisites

- **Node.js**: 24 or higher (uses native TypeScript stripping)
- **TypeScript**: optional, for `tsc --noEmit`; any local copy works

### Quick Install

```bash
# Clone the repository
git clone https://github.com/opensourceclaw/claw-workflow.git
cd claw-workflow

# No dependency install needed — Node 24 runs the TypeScript directly
npm test
```

### As a Family Kernel

claw-workflow is consumed inside the family, not published to a registry. There is no npm publish step and no cross-repo dependency: consumers vendor contracts with drift locks, following the pattern established by `claw-eva`'s `EvaluationResult`.

### Verify Installation

```bash
# Run tests
npm test

# Type-check (point at any local tsc)
npx tsc --noEmit
```

**Testing Prerequisite**: F2 (SQLite state persistence) tests require `better-sqlite3` at runtime. It is an **optional peer, not a dependency** — the runtime lazy-loads it only when `SqliteWorkflowPersistencePort` is used. The test helper resolves it in this order: (1) **this repo's `node_modules`**, (2) `../claw-graph`, (3) `../devclaw`. So either install it here (`npm i -D better-sqlite3@^12`, or the CI equivalent `npm install --no-save`) or run alongside a sibling repo that has it. For fully isolated CI, install it explicitly — see `.github/workflows/ci.yml`.

### Migrating from an Earlier Plan

Nothing to migrate — v0.1.0 is the first implementation. Earlier design drafts described decisions taken before code existed; where any surviving note disagrees with this README, **the README and the tests are authoritative**.

## Data Provenance

The rule set (E-series, K-series) derives from reference material collected
from ChatGPT discussions during design. It is **reference data, not a
normative specification** — where this README or the tests disagree with it,
the README and the tests are authoritative.

---

## Architecture

```
┌─ Layer 1: Definition (What) ────────────────────────────────┐
│  WorkflowSpec          activities + transitions, engine-neutral │
│  WorkflowProfile       selector + disposition + added obligations │
│  EffectiveWorkflowPlan compiled content + contentHash            │
└────────────────────────────┬────────────────────────────────┘
                             │ compile
┌─ Layer 2: Control (How) ───▼────────────────────────────────┐
│  WorkflowPersistencePort  CAS + atomic commit + recovery       │
│  WorkflowRunState         12 lifecycle states                  │
│  Recovery classification  PENDING / IN_FLIGHT / UNKNOWN / …    │
└────────────────────────────┬────────────────────────────────┘
                             │ delegates
┌─ Layer 3: Contracts (Who) ─▼────────────────────────────────┐
│  → claw-gov      authorization request + decision reference    │
│  → claw-eva      vendored contract + mapper                    │
│  → Ledger        EvidenceRef only, never evidence bodies       │
│  → claw-obs      lifecycle telemetry (FAM-007, pending)        │
│  ← claw-decision advisory only, provisional                    │
└─────────────────────────────────────────────────────────────┘
```

### Authority Boundary

Every data class has exactly one owner. claw-workflow never becomes a second authority.

| Data | Authoritative owner | claw-workflow may |
|---|---|---|
| Process semantics | **claw-workflow** | define, compile, validate |
| Domain profile values | **Host application** | provide the schema mechanism only |
| Protected-action authorization | **Host PEP + claw-gov** | request and retain the reference |
| Real tool side effects | **Host runtime** | never execute, never fabricate results |
| Authoritative execution facts | **Ledger** | emit `EvidenceRef` pointers only |
| Evaluation verdicts | **claw-eva** | provide a mapper tagged `source: 'workflow'` |
| Run state and lineage | **claw-graph** (after CAS) | project; do not claim durable execution |
| Telemetry | **claw-obs** | emit events |

### Trimming Stitches, It Does Not Delete

Cutting an intermediate activity leaves its predecessors without an outgoing edge and its successors unreachable. The compiler therefore **stitches**: every surviving predecessor gains an edge to every surviving successor. Without this, trimming silently produces an uncompletable plan.

### Deterministic Hashing

`contentHash` covers content only. `createdAt` and `compiledBy` are excluded, so two logically identical plans always produce the same fingerprint.

Implemented as a **versioned internal canonicalization** modelled on RFC 8785 (JCS),
not as a claimed-complete JCS implementation. Declared deviations, asserted in tests
rather than in prose:

- No Unicode normalization (NFC/NFD not applied)
- No BigInt / NaN / Infinity rejection — the caller must guarantee
- Arrays keep their order; object keys are sorted
- I-JSON conformance has not been verified against the standard's test vectors

Until the standard's test vectors pass, this is named an internal canonicalization rather
than an RFC 8785 implementation.

---

## Usage

### Basic API

```ts
import { validateAndCompile } from './src/validate/index.ts';

const result = validateAndCompile({ spec, profile, hostObligations });

if (result.ok) {
  console.log(result.plan.contentHash); // sha256:…
} else {
  for (const v of result.violations) {
    console.error(v.rule, v.code, v.uncoveredPath?.join(' → '));
  }
}
```

### Path Coverage in Practice

A spec with two routes to release — one through acceptance, one direct — is rejected, and the rejection names the offending path:

```
K-2  PATH_WITHOUT_OBLIGATION_COVERAGE  OBL-ACCEPTANCE
     path = START → IMPLEMENT → RELEASE
```

That is the difference between "the plan contains acceptance" and "every path performs acceptance."

### Recovery

```ts
import { recoverPlan } from './src/state/memory.ts';

const actions = recoverPlan(await port.listPendingCommands(runId));
// PENDING          → DISPATCH_AFTER_AUTH (host PEP check before dispatch)
// IN_FLIGHT        → RECONCILE (timeout is not failure)
// SUCCEEDED        → DO_NOT_REEXECUTE
// FAILED_CONFIRMED → EVALUATE_RETRY_POLICY (not retry by default)
// UNKNOWN_OUTCOME  → RECONCILE (escalate only if verification fails)
// ABANDONED        → BLOCK (disposition, not evidence of non-execution)
```

---

## Testing

```bash
# Run all tests
npm test

# Type-check
npx tsc --noEmit
```

Current state:

```
tests 40   suites 12   pass 40   fail 0
tsc --noEmit: 0 errors
```

**Acceptance status: not accepted.** An independent review returned Conditional Go with
two P0 findings, both now fixed and covered by regression tests — but formal F1 acceptance
is deferred until re-review. See "Not Yet Claimed" for what remains unproven.

Coverage by area:

| Area | Tests | Notes |
|---|---|---|
| K-2 path coverage | 3 | Includes the bypass case that an existence check would wrongly accept |
| K-1 obligation preservation | 3 | Includes the same-id weakening case |
| K-3 trim safety | 2 | One rejection with attribution, one legitimate trim that must pass |
| Deterministic hash | 5 | Key ordering, array ordering, undefined stripping, stability |
| Structure rules | 6 | E1 / E6a / E6c / E21 / E22 / E35 |
| Persistence port | 11 | CAS, atomicity, recovery classification |
| P0 stitching semantics | 3 | A fan-out trim must be refused; a 1-in-1-out pure node may be stitched |
| P0 path integrity | 3 | Empty path set and truncated enumeration must both refuse, with distinct codes |
| K-3 independence | 2 | Catches a trim K-2 cannot see; refuses a REQUIRED trim |

---

## Contributing

### How to Contribute

1. **Fork** the repository
2. **Create** a feature branch (`git checkout -b feature/amazing-feature`)
3. **Commit** your changes (`git commit -m 'Add amazing feature'`)
4. **Push** to the branch (`git push origin feature/amazing-feature`)
5. **Open** a Pull Request

### Development Setup

```bash
git clone https://github.com/opensourceclaw/claw-workflow.git
cd claw-workflow
npm test
```

### Writing Code Here

**This project currently chooses** the subset of TypeScript that Node 24 can strip
natively, to keep the runtime lightweight and testable without a build step. That is a
choice for this repository, not a restriction on the Claw family. Three consequences
within this repo:

- No `enum` — use union types
- No parameter properties (`constructor(readonly x: T)`) — declare fields explicitly
- No decorators or namespaces

Test files must be passed as a glob (`node --test "tests/*.test.ts"`); directory mode does not resolve `.ts`.

If a future requirement needs decorators or enums, adding a build step is a normal
change — the constraint follows from the current choice, not the other way around.

### Evidence Discipline

A claim is not accepted because a document says it. Before claiming any capability, attach the test, the trace, or the failure injection that demonstrates it. Mock evidence must be labelled as mock; a stub peer must be labelled as a stub.

---

## License

claw-workflow is licensed under the **Apache License 2.0**.

```
Copyright 2026 OpenSourceClaw Contributors

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
```

### Why Apache 2.0?

- **Permissive**: allows commercial use and modification
- **Safe**: provides patent protection for contributors
- **Compatible**: works with the rest of the Claw family
- **Industry standard**: familiar to contributors and adopters

---

## Support

- **Issue Tracker**: [github.com/opensourceclaw/claw-workflow/issues](https://github.com/opensourceclaw/claw-workflow/issues)
- **Architecture decisions**: `src/` and this README are the current source of truth; the ADRs in `docs/adr/` (if present) predate the F1 implementation
- **Evidence**: every capability claim in this README is backed by a test in `tests/`

---

<div align="center">

Part of the [OpenSourceClaw](https://github.com/opensourceclaw) family

</div>
