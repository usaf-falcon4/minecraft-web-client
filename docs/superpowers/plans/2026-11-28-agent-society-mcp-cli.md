# Agent Society MCP and CLI Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Expose the same frozen skill/society operations through MCP tools and a CLI with 100% behavioral parity.

**Architecture:** Single `createAdapterHandlers(runtime)` used by MCP server and CLI. No duplicated play logic.

**Tech Stack:** TypeScript, Vitest. **MCP SDK install is blocked until vetting/approval** recorded in evidence.

**Spec:** [Agent society design](../specs/2026-11-28-agent-society-design.md); [tool catalog](../refs/agent-society-tool-catalog.md)

## Global Constraints

Inherit program constraints. Default bind localhost-only. Parity suite is exact-tier.

## Review Focus

1. CLI flag names diverge from MCP tool args.
2. MCP listens on 0.0.0.0 by default.
3. Implementing MCP before skills freeze causes double maintenance.

---

### Task 0: Dependency vetting gate

**Files:**
- Create: `docs/superpowers/evidence/agent-society-mcp-sdk-vetting.md`

- [ ] **Step 1: Write vetting note** (package name, maintainer, activity, why existing deps insufficient).
- [ ] **Step 2: Obtain explicit user/repo approval** before `pnpm add`.
- [ ] **Step 3: Record approval path in evidence JSON**.

### Task 1: Shared handlers + CLI (seat-bound)

**Files:**
- Create: `packages/agent-play/src/adapters/handlers.ts`
- Create: `packages/agent-play/cli/main.ts`
- Test: `packages/agent-play/src/adapters/parity.test.ts`

**Interfaces:**
- Consumes: `invokeSkill(seatId, id, args)`
- Produces: CLI `agent-play --seat <id> <op> --json` → `{ ok, code, detail, data }`
- Seat binding per [catalog.contract.json](../refs/agent-society-catalog.contract.json): missing `--seat` → `SEAT_REQUIRED`

- [ ] **Step 1: Failing tests** loading contract operations and invoking CLI transport alone against fixtures.
- [ ] **Step 2: Run — fail**.
- [ ] **Step 3: Implement handlers + CLI** including `register_human`.
- [ ] **Step 4: Run — pass**.
- [ ] **Step 5: Commit** `feat(agent-play): cli adapter`.

### Task 2: MCP server (after vetting)

**Files:**
- Create: `packages/agent-play/mcp/server.ts`
- Test: extend `parity.test.ts` — **independent** MCP client invocations (not only shared-handler unit tests)

**Interfaces:**
- One MCP session ↔ one `seatId` at connect; tools do not take `seatId`
- Produces: stdio/localhost MCP mapping each **MCP↔CLI denominator** operation (excludes `register_human`)

- [ ] **Step 1: Failing MCP↔CLI parity tests** for every case in `agent-society-parity-cases.json`.
- [ ] **Step 2: Run — fail**.
- [ ] **Step 3: Implement MCP** on localhost/stdio only by default.
- [ ] **Step 4: Run — pass 100%**.
- [ ] **Step 5: Commit** `feat(agent-play): mcp adapter`.
