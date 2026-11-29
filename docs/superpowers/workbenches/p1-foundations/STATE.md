# Workbench state: P1 Foundations and one complete playable slice

## Identity and authority

- Project ID / goal: P1 — Foundations and one complete playable slice (safe saves, authority, offline loading, first real processor through the game).
- Spec / plan / roadmap: [PROJECT-ORDER](../../PROJECT-ORDER.md) P1; plans `2026-11-28-authority-and-worlds.md`, `2026-11-28-reference-and-capabilities.md`, `2026-11-28-packages-offline-lifecycle.md`, `2026-11-28-assets-animation-and-tester.md`; contracts `2026-11-28-extension-contracts.md`.
- Harness / orchestrator owner: harness (user-directed session); project orchestrator role executed in-session on branch `codex/feature/p1-foundations` (no nested agent spawning was verified).
- Authorization scope, source and date: implementation of P1 authorized by the user on 2026-11-29 ("Implementation is authorized for P1"). Local commits only. Push, publish, and main integration NOT authorized.
- Project status: active (task-level)
- Primary repository / project-local worktree: `C:\Users\parke\Documents\github\minecraft-web-client` (main, untouched) / `.worktrees/p1-foundations`
- Project branch / baseline SHA / current SHA: `codex/feature/p1-foundations` / baseline `8b6337ed` (main) / `e495fc27`
- Consumed contract versions: `src/parity/contracts.ts` (R1, v1 data vocabulary from extension-contracts.md).

## Task and milestone ledger

| Milestone/task | Dependencies | Owner / file lease | Branch / base / result SHA | State | Scoped checks / demo | Independent reviewer / reviewed SHA / verdict | Integrated SHA |
|---|---|---|---|---|---|---|---|
| R1 source-packet + contracts | none | reference: `scripts/parity/sourcePacket.ts`, `src/parity/contracts.ts`, `src/parity/reference/source-packet.test.ts`, `parity/reference/schema.md` | `codex/task/p1-foundations-r1`: `98820cc5` + review fix `1bfd350d` | integrated (merged into feature) | vitest source-packet (6/6); eslint + strict tsc | Independent review (subagent, read-only) found 2 minor defects: fixed in `1bfd350d`; 1 accepted limitation (case-insensitive dup detection) | `1bfd350d` on feature |
| F1 content-registry | R1 | authority: `src/parity/authority/contentRegistry.ts`, `aliasIndex.ts`, `content-registry.test.ts` | `codex/task/p1-foundations-f1`: `e495fc27` + review fix `4643e7d8` | integrated (merged into feature) | vitest content-registry (7/7); eslint; strict tsc | Independent review found 2 major + 1 minor: all fixed in `4643e7d8` (token per registration; dangling alias sweep; ID-vs-alias conflict) | `4643e7d8` on feature |
| F2 container-transactions | F1 | authority: `src/parity/authority/containers.ts`, `transactions.ts`, `container-transactions.test.ts` | `codex/task/p1-foundations-f2` from feature `db118538` → `420ddc55` | integrated (merged into feature); `inventoryWindows.ts` wiring deferred to F5 | vitest container-transactions (3/3); parity suite 16/16; eslint; strict tsc | Focused independent review of F2 NOT yet dispatched | `420ddc55` on feature |
| F3 checkpoint-store | F1, F5? (see plan) | worlds | not dispatched | planned | — | — | — |
| F4 world-preflight | F3 | worlds | not dispatched | planned | — | — | — |
| F5 host-session | F1 | authority (`src/parity/authority/hostAdapter.ts` etc.) | not dispatched | planned | — | — | — |
| F6 processor-slice | F5, P3, A3, S1, R2, A4, P4 | authority | not dispatched | blocked: reference capture (R2) and sealed fixtures absent | — | — | — |
| F7 native-world-conformance | F3, F4, F5, R5 | worlds | not dispatched | blocked: R5 host matrix and browser evidence absent | — | — | — |
| R2–R5 reference/capability | R1; R2 needs isolated Java capture | reference | not dispatched | blocked: reference capture not present in repo (REFERENCE_CAPTURE_HANDOFF open) | — | — | — |
| P1–P6 packages/offline/lifecycle | R1, R3, F1, F3–F5 | packages | not dispatched | planned | — | — | — |
| A1–A6 assets/animation/tester | R1, R3, R2, A2–A5, P3 | presentation | not dispatched | planned | — | — | — |

## Project review gates

| Gate | Reviewer identity | Exact reviewed SHA | Findings / evidence | Verdict |
|---|---|---|---|---|
| Whole-project review | Unassigned | | | Pending |
| Independent Codex review | Unassigned | | | Pending |
| Reconciled provisional sign-off | | | | Pending |
| Critique | Unassigned | | | Pending |
| Adversarial code review | Unassigned | | | Pending |
| Final agreement | | | | Pending |

## Blockers and resources

- Baseline failures / unknowns: the repo has no `src/parity` tree before R1; no baseline full-suite run recorded for P1 (scoped checks only, per project-workflow). Sibling worktrees `audit-fix` and `high-audit` have uncommitted changes that are NOT owned by P1 and were not touched.
- Blocked stage and reason: F6, F7, R2–R5 — gated on sealed reference captures (REFERENCE_CAPTURE_HANDOFF: "Open") and a real browser/Cypress evidence run. These cannot be closed by unit tests.
- Active file/contract leases and owner heartbeat: feature branch orchestrator holds `src/parity/**`, `scripts/parity/**`, `parity/reference/**` for P1. Task leases released on integration.
- Approved dependencies/tools/external exports: none added. `node_modules` is shared via a directory junction from the primary checkout into each P1 worktree (no reinstall, no new packages).
- Waivers: none.
- Finding ledger: `FINDINGS.md` beside this file.

## Release and continuation

- Accepted project SHA / main integration SHA: none (no milestone bouncer accept yet; no main integration authorized).
- Prior / next minor / actual release version: not applicable; version checkpoint waits for full P1 acceptance and authorized integration.
- Version checkpoint authority and evidence: pending.
- Push/publication authorization: not granted.
- **NEXT:** owner: authority; action: focused independent review of F2 (`420ddc55`), then F3 checkpoint-store (worlds) on `codex/task/p1-foundations-f3`; entry test `src/parity/worlds/checkpoint-store.test.ts`. Stop conditions: F3 red test not confirmed failing for the named reason, or any shared-contract change to `src/parity/contracts.ts` (serialize through the orchestrator). The P1 milestone bouncer runs only after the milestone task set is complete.
