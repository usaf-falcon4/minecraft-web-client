# Agent Society Skills and Runtime Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Implement the frozen M1 skill catalog behind one action runtime with exclusive long actions and budgeted observations.

**Architecture:** Each skill is a pure registration `{ id, argsSchema, run(ctx) }`. Action runtime serializes exclusive skills per seat. Catalog source of truth: [tool catalog](../refs/agent-society-tool-catalog.md).

**Tech Stack:** TypeScript, Mineflayer, Vitest. No MCP dependency in this package core.

**Spec:** [Agent society design](../specs/2026-11-28-agent-society-design.md)

## Global Constraints

Inherit program constraints. Every catalog id must be implemented or explicitly marked `unknown` in coverage — never silently absent. Exact exclusivity tests at 100%.

## Review Focus

1. Parallel dig+walk without cancel semantics — use scenario policy `replace` and codes `ACTION_REPLACED` / `ACTION_CANCELLED`.
2. `look_around` unbounded payload — enforce scenario `observationBudget` byte/entity/type caps + `dropped` counter.
3. Skill silently no-ops when block missing — must return typed failure codes from the contract.
4. Do not implement `set_modes` in M1 functional denominator.

---

### Task 1: Action runtime

**Files:**
- Create: `packages/agent-play/src/runtime/actionRuntime.ts`
- Test: `packages/agent-play/src/runtime/actionRuntime.test.ts`

**Interfaces:**
- Produces: `runExclusive(seatId, name, fn)`, `cancel(seatId)`, current action snapshot

- [ ] **Step 1: Failing tests** for exclusivity cancel/replace and typed outcomes.
- [ ] **Step 2: Run — fail**.
- [ ] **Step 3: Implement runtime**.
- [ ] **Step 4: Run — pass**.
- [ ] **Step 5: Commit** `feat(agent-play): exclusive action runtime`.

### Task 2: Skill registrations (M1 catalog)

**Files:**
- Create: `packages/agent-play/src/skills/index.ts` and per-group modules
- Create: `packages/agent-play/src/skills/catalog.ts` exporting frozen id list
- Test: `packages/agent-play/src/skills/catalog.parity.test.ts` (ids match ref catalog)

**Interfaces:**
- Consumes: seat bot + action runtime
- Produces: `invokeSkill(seatId, id, args) => SkillResult`

- [ ] **Step 1: Failing test** that exported ids equal the markdown catalog table ids (parser or duplicated const checked into repo as `catalog.ids.json`).
- [ ] **Step 2: Run — fail**.
- [ ] **Step 3: Implement skills** for all M1 ids; budget `look_around`.
- [ ] **Step 4: Run — pass** including exclusivity integration.
- [ ] **Step 5: Commit** `feat(agent-play): m1 skill catalog`.
