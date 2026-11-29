# Agent society docs review ledger

Date: November 28, 2026.

## Codex CLI

`codex exec` was attempted against this document set. It failed with an OpenAI usage limit (retry after 2026-11-29 01:25 AM local). No Codex verdict was produced.

## Substitute reviewer

Independent Cursor judge agents reviewed the Superpowers docs only (no game code).

### Round 1 — verdict: revise

Blocking findings DUR-001, ACCEPT-001, HUMAN-001, PARITY-001, SEAT-001, RUNTIME-001, GOVERNANCE-001, EVIDENCE-001, SCHEMA-001, UNKNOWN-001. Fixes applied (durability projection, frozen scenario, human registration, catalog contract, seat binding, budgets, waiver prohibition, world evidence types, schema invariants, exclude `set_modes`).

### Round 2 — verdict: revise

Remaining: create-op ids, register_human parity carve-out, seat error codes, member sort key, UUID task ids, human equivalence matrix, scenario↔store projection, missing review ledger file. Fixes applied as `scenarioId agent-society-m1-v2` / `contractVersion 2`.

### Round 3 — verdict: revise

FREEZE-001 (heq missing friendship ids), DENOM-001 (parity cases not frozen), DENOM-002 (exclusivity cases not frozen). Fixed as `agent-society-m1-v3` / contractVersion 3 + `agent-society-parity-cases.json` + exclusivity.cases.

### Round 4 — verdict: revise

Parity mutating cases vs per-case society reload; register_human transport wording vs catalog/MCP plan. Fixed: suite-level society load + ordered cases; catalog/MCP plan exclude register_human from MCP denominator.

### Round 5 — verdict: revise

[Fifth-round review](388b5b2e-1626-4f01-96d1-0da45b7222ff) found missing isolated MCP vs CLI suite lanes for ordered mutations. Fixed in `agent-society-parity-cases.json`: each transport runs the full ordered suite on a freshly reloaded identical fixture; compare by case id afterward.

### Consensus note

Planning docs only. No game code. Codex CLI still usage-limited; independent review substituted. Remaining nit addressed above — treat planning set as ready for human read of spec + program plan.
