# Agent Society Store Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Persist authoritative society state (citizens, friendships, groups, plans, claims) with canonical export for 100% durability parity.

**Architecture:** In-memory store + atomic JSON file beside world folder per [schema](../refs/agent-society-schema.md). Skills call store APIs; LLMs never write files directly.

**Tech Stack:** TypeScript, Vitest, Node fs promises.

**Spec:** [Agent society design](../specs/2026-11-28-agent-society-design.md)

## Global Constraints

Inherit program constraints. Canonical hash form is part of the acceptance contract. M1 scenario uses exactly one group and one plan (`status: active` until completion).

## Review Focus

1. Partial write leaves corrupt society.json — atomic replace required.
2. Friendship duplicate pairs — must reject.
3. Claim without plan — must reject.

---

### Task 1: Store + canonical export

**Files:**
- Create: `packages/agent-play/src/society/store.ts`
- Create: `packages/agent-play/src/society/canonical.ts`
- Create: `packages/agent-play/src/society/persist.ts`
- Test: `packages/agent-play/src/society/store.test.ts`

**Interfaces:**
- Produces: CRUD for citizens/friendships/groups/plans/claims; `exportCanonical(): string`; `load(worldPath)`; `save()`

- [ ] **Step 1: Failing tests** for full schema invariants + durable projection hash stability when only `updatedAt`/`online` change + stable hash after reorder of inserts.
- [ ] **Step 2: Run — fail**.
- [ ] **Step 3: Implement store + canonicalization + atomic persist**.
- [ ] **Step 4: Run — pass**.
- [ ] **Step 5: Commit** `feat(agent-play): society store with canonical export`.

### Task 2: Skill bindings for society ops

**Files:**
- Modify: `packages/agent-play/src/skills/society.ts`
- Test: `packages/agent-play/src/skills/society.test.ts`

**Interfaces:**
- Consumes: store from Task 1
- Produces: catalog society skill handlers

- [ ] **Step 1: Failing tests** for friend_add, group_create, plan_create, claim_create happy path + conflict errors.
- [ ] **Step 2: Run — fail**.
- [ ] **Step 3: Wire skills**.
- [ ] **Step 4: Run — pass**.
- [ ] **Step 5: Commit** `feat(agent-play): society skills`.
