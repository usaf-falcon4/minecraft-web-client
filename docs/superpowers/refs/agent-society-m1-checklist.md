# Milestone 1 acceptance checklist

**Spec:** [2026-11-28-agent-society-design.md](../specs/2026-11-28-agent-society-design.md)  
**Frozen scenario:** [agent-society-m1.scenario.json](agent-society-m1.scenario.json) (`scenarioId: agent-society-m1-v3`)  
**Frozen contract:** [agent-society-catalog.contract.json](agent-society-catalog.contract.json) (`contractVersion: 3`)  
**Frozen parity cases:** [agent-society-parity-cases.json](agent-society-parity-cases.json)

Exact tier: **100%**. Soft passes forbidden. **Waivers prohibited for M1.**

## Preconditions

- [ ] Dedicated Node host running (browser tab not required to keep world alive).
- [ ] Three agent seats online (`seat-a`/`seat-b`/`seat-c`) with scripted skill drivers or external minds.
- [ ] Human web client joined; `register_human` succeeded for frozen human `citizenId`.
- [ ] Scenario + contract digests recorded in verification.json.

## Society (must match frozen initialSocietyProjection)

- [ ] Friendship equals projection (id/pair/note).
- [ ] Group equals projection (id/name/members sorted by citizenId).
- [ ] Plan equals projection after create (id/goal/tasks with initial todo/null evidence).
- [ ] Claim equals projection (id/AABB/name).

## Plan → world

- [ ] Every `finalTaskRequirements[]` entry has store status `done`.
- [ ] Every entry’s `worldEvidence` query passes.
- [ ] Each done task’s `evidence` string is non-null and starts with the entry’s `evidencePrefix`.

## Durability

- [ ] Durability-projection SHA-256 recorded before reconnect (excludes `updatedAt`, `citizens[].online`).
- [ ] All three seats disconnected and reconnected; server process never stopped.
- [ ] Post-reconnect durability-projection hash equals pre-reconnect.
- [ ] World evidence queries still pass.

## Citizen model

- [ ] Every `humanEquivalenceCases[]` row returns the frozen `expectCode` (100%).

## Adapter parity

- [ ] Every case in `agent-society-parity-cases.json` passes in an MCP-only lane and a CLI-only lane (separate identical fixture reloads per lane); paired case ids match on `ok`/`code`/canonical `data` — 100% of cases.
- [ ] Parity suite coverageRule holds (every denominator op appears ≥ once).
- [ ] `register_human` CLI/hostApi exact tests pass (OK then CONFLICT on duplicate).
- [ ] Observation flood fixture respects scenario budgets; `dropped` counter present.

## Action exclusivity

- [ ] Every `actionExclusivity.cases[]` row passes with frozen expect codes — 100%.

## Explicit non-denominator (do not count)

- Village scale 8–12 agents
- Second human client
- Vision/screenshots
- Built-in LLM loop
- Modpack skills
- Spectator UI
- `set_modes`

## Result

- Pass only if every required section checkbox is true with evidence paths in `.tmp/agent-society/verification.json`.
- Any failure blocks M1 accept. No waivers.
