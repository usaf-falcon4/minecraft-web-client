# Agent Society M1 Acceptance Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Automate the Milestone 1 acceptance scenario at 100% exact pass with recorded evidence.

**Architecture:** Scripted skill drivers (no live LLM required for CI) execute the [M1 checklist](../refs/agent-society-m1-checklist.md) against a real dedicated host + seats. Evidence lands in ignored `.tmp/agent-society/`.

**Tech Stack:** TypeScript, Vitest or tsx runner, existing host/seats/skills/society/adapters.

**Spec:** [Agent society design](../specs/2026-11-28-agent-society-design.md)

## Global Constraints

Inherit program constraints. Soft passes forbidden. Village scale excluded from denominator.

## Review Focus

1. Harness uses chat logs as “evidence” instead of world/society snapshots.
2. Server process restarted during durability step — invalidates the test.
3. Live LLM nondeterminism flaking CI — use scripted drivers.

---

### Task 1: Harness against already-frozen scenario

**Files:**
- Use frozen: `docs/superpowers/refs/agent-society-m1.scenario.json` (do not recreate a divergent copy)
- Create: `packages/agent-play/acceptance/runM1.ts`
- Create: `packages/agent-play/acceptance/m1.test.ts`
- Evidence out: `.tmp/agent-society/` (gitignored)

**Interfaces:**
- Consumes: host, seats, skills, society, CLI/MCP transports
- Produces: `verification.json` with checklist booleans + durability-projection hashes + per-task world evidence results
- Must call `register_human` before society steps

- [ ] **Step 1: Write failing acceptance test** that requires all checklist sections true against the frozen scenario file.
- [ ] **Step 2: Run — fail**.
- [ ] **Step 3: Implement scenario driver** (register human, friendship, group, plan, claims, all tasks to `done`, reconnect, re-hash projection).
- [ ] **Step 4: Run — pass at 100%** with evidence files written.
- [ ] **Step 5: Commit** harness only (not `.tmp` evidence): `test(agent-play): m1 acceptance harness`.

### Task 2: Observation budget + exclusivity gates in acceptance

**Files:**
- Modify: `packages/agent-play/acceptance/runM1.ts`
- Test: included in `m1.test.ts`

- [ ] **Step 1: Failing cases** for flood fixture and double exclusive action.
- [ ] **Step 2: Run — fail**.
- [ ] **Step 3: Wire into harness**.
- [ ] **Step 4: Run — pass**.
- [ ] **Step 5: Commit** `test(agent-play): m1 budget and exclusivity gates`.
