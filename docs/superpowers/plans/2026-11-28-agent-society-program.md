# Agent Society Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver a dedicated Node world host with agent seats, skills, durable society state, and MCP/CLI adapters so external minds can live as peer citizens with humans in Milestone 1.

**Architecture:** Flying-squid-lineage dedicated host owns the world. `packages/agent-play` owns skills, action runtime, and society store. Headless Mineflayer bodies occupy seats. MCP and CLI are thin 1:1 adapters. The existing web client joins as a human peer only in M1.

**Tech Stack:** Existing TypeScript, Mineflayer, flying-squid / `src/createLocalServer.ts` lineage, Vitest. MCP SDK is a **vetting-gated** dependency — do not install until approved. No other new frameworks without approval.

**Spec:** [Agent society design](../specs/2026-11-28-agent-society-design.md); [brainstorming state](../evidence/agent-society-brainstorming-state.json).

## Global Constraints

- Peer-first; spectator UI out of M1.
- Server process lifetime = play lifetime for agents.
- External minds only in M1 (no built-in Andy loop).
- M1 acceptance: you + ~3 agents; M2 village later.
- Durable friendship + one group + one plan + basic claims in M1.
- Exact checks at 100%; no soft passes; unknowns listed not passed.
- Game implementation unauthorized until explicit later request; this plan is the route when authorized.
- New dependencies require vetting (`AGENTS.md`).
- Worktrees under project `.worktrees/` when implementing (`project-workflow`).

## Review Focus

1. Browser tab still keeps the world alive: M1 host gate fails — dedicated process required.
2. MCP and CLI drift: parity suite must fail closed on [catalog.contract.json](../refs/agent-society-catalog.contract.json).
3. Society only in LLM memory: durability **projection** hash check must fail.
4. Task left `todo` while others `done`: plan→world exact fail (all scenario tasks required `done`).
5. Human never registered as citizen: citizen-model axis fails.
6. Unauthenticated remote skill bind: default config must refuse non-localhost.

## What is approved, and what is still unknown

Brainstorming decisions U1–U10 are locked for planning. Implementation is **not** authorized by this document. Unknown until execution: exact flying-squid dedicated packaging, MCP SDK approval, measured tick cost of N seats, and whether atomic JSON persistence needs a write-ahead log.

## Plan set and file ownership

| Plan | Responsibility | Entry gate | Exit evidence |
|---|---|---|---|
| [Host and seats](2026-11-28-agent-society-host-and-seats.md) | `scripts/agent-host/`, seat lifecycle | Dependency vetting for any new pkgs | Host runs without browser; 3 seats join/leave |
| [Skills and runtime](2026-11-28-agent-society-skills-and-runtime.md) | `packages/agent-play/src/skills/`, action lock | Host bodies available | Catalog skills + exclusivity tests 100% |
| [Society store](2026-11-28-agent-society-store.md) | `packages/agent-play/src/society/` | Schema ref frozen | Durability hash tests 100% |
| [MCP and CLI](2026-11-28-agent-society-mcp-cli.md) | `packages/agent-play/mcp/`, `cli/` | Skills+society APIs frozen; MCP SDK vetted | MCP↔CLI parity 100% |
| [M1 acceptance](2026-11-28-agent-society-m1-acceptance.md) | `packages/agent-play/acceptance/`, `.tmp/agent-society/` | Prior plans green | [M1 checklist](../refs/agent-society-m1-checklist.md) 100% |

## Refs

- [Tool catalog](../refs/agent-society-tool-catalog.md)
- [Catalog contract](../refs/agent-society-catalog.contract.json)
- [Frozen M1 scenario](../refs/agent-society-m1.scenario.json)
- [Society schema](../refs/agent-society-schema.md)
- [M1 checklist](../refs/agent-society-m1-checklist.md)

## Start-to-finish sequence

- [ ] **Gate A — Host/seats:** dedicated process + 3 headless seats without a browser tab.
- [ ] **Gate B — Skills:** frozen catalog verbs + action exclusivity.
- [ ] **Gate C — Society:** persistence + friendship/group/plan/claim APIs.
- [ ] **Gate D — Adapters:** MCP+CLI parity on catalog (after SDK vetting).
- [ ] **Gate E — M1 accept:** full checklist with evidence under `.tmp/agent-society/`.
- [ ] **Gate F — M2 planning refresh:** freeze village denominator; do not enlarge M1.

## Dispatch

One integrator. Parallelism only across disjoint write sets after interfaces freeze. Prefer scripted skill drivers in CI instead of live paid LLM calls for exact gates.
