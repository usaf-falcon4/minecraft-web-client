# Agent Society Host and Seats Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Run a dedicated Node world host from the flying-squid / local-server lineage and manage three headless agent seats independent of any browser tab.

**Architecture:** Extract or wrap `startLocalServer` / flying-squid options into `scripts/agent-host` that binds a process-lifetime server. Seat manager creates Mineflayer bots against that host.

**Tech Stack:** TypeScript, existing local server modules, Mineflayer, Vitest.

**Spec:** [Agent society design](../specs/2026-11-28-agent-society-design.md)

## Global Constraints

Inherit program plan global constraints. Host must not require `window` / browser APIs for world tick. M1 seat count target is 3.

## Review Focus

1. Host dies when the human client disconnects — must not.
2. Seat reconnect allocates a new citizen id — must reuse stable seat/citizen binding.
3. More than one exclusive body physics plugin conflict with singleplayer entity_physics notes — document chosen plugin set.

---

### Task 1: Dedicated host entrypoint

**Files:**
- Create: `scripts/agent-host/main.ts`
- Create: `scripts/agent-host/config.ts`
- Modify: reuse `src/createLocalServer.ts` patterns without importing browser-only UI
- Test: `scripts/agent-host/host.lifecycle.test.ts`

**Interfaces:**
- Produces: `startAgentHost(config) => { port, worldPath, stop(): Promise<void> }`

- [ ] **Step 1: Write failing test** that `startAgentHost` keeps serving after a mocked “client disconnect” event and only stops on `stop()`.
- [ ] **Step 2: Run test — expect fail** (entrypoint missing).
- [ ] **Step 3: Implement minimal host wrapper** using flying-squid lineage; world path on disk; localhost bind.
- [ ] **Step 4: Run test — expect pass**.
- [ ] **Step 5: Commit** `feat(agent-host): dedicated node world process entry`.

### Task 2: Seat manager

**Files:**
- Create: `packages/agent-play/src/seats/seatManager.ts`
- Test: `packages/agent-play/src/seats/seatManager.test.ts`

**Interfaces:**
- Consumes: host address/port from Task 1
- Produces: `createSeat({ seatId, username, citizenId })`, `disconnectSeat(seatId)`, `reconnectSeat(seatId)` preserving `citizenId`
- Frozen M1 ids come from [m1.scenario.json](../refs/agent-society-m1.scenario.json)

- [ ] **Step 1: Failing tests** for create three seats, disconnect all, reconnect same `citizenId`.
- [ ] **Step 2: Run — fail**.
- [ ] **Step 3: Implement seat manager** with Mineflayer bodies; register agent citizens in society store on create.
- [ ] **Step 4: Run — pass**.
- [ ] **Step 5: Commit** `feat(agent-play): seat lifecycle with stable citizen ids`.

### Task 3: Human citizen registration path

**Files:**
- Create: `packages/agent-play/src/society/registerHuman.ts`
- Modify: host join hook or CLI `register_human`
- Test: `packages/agent-play/src/society/registerHuman.test.ts`

**Interfaces:**
- Produces: `registerHuman({ citizenId, displayName })` idempotent conflict → `CONFLICT`

- [ ] **Step 1: Failing tests** for first register OK and duplicate CONFLICT; human usable in friend_add/group_add.
- [ ] **Step 2: Run — fail**.
- [ ] **Step 3: Implement registration** wired to society store.
- [ ] **Step 4: Run — pass**.
- [ ] **Step 5: Commit** `feat(agent-play): register human citizens`.
