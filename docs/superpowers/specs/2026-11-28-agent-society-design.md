# Agent society design

Status: brainstorming answers locked in session on November 28, 2026; user authorized completion of Superpowers spec/plan/ref documents and Codex review without further interactive gates. **Game implementation remains unauthorized.** Planning artifacts only.

Date: November 28, 2026. Repository: `minecraft-web-client`. Upstream client lineage: zardoy / Prismarine web client (not Mindcraft). Mindcraft is a separate LLM-bot project; this design integrates the *product fantasy* of living among agents, not a code fork of Mindcraft.

## Intent and why

Players should befriend AI agents in a shared Minecraft world, form groups, converse, plan together, and see durable civilization emerge (builds, claims, lasting relationships). The human is a **peer citizen**, not primarily a god-mode director. Agents keep playing for as long as the **dedicated server process** runs. Thinking is supplied by **external** LLM hosts (MCP/CLI). The host supplies world, bodies, skills, and authoritative society state.

## Confirmed requirements (brainstorming)

| ID | Decision | Source |
|---|---|---|
| U1 | Peer-first experience; spectator/director tools later | User: C |
| U2 | While the server process runs, agents stay connected and everyone keeps playing | User paraphrase |
| U3 | v1 host is a dedicated process; web client joins as human | User: A |
| U4 | Agent minds are external only (MCP/CLI); no built-in Andy loop in M1 | User: B |
| U5 | Milestone 1 = ~3-agent crew; Milestone 2 = village ~8–12; staged | User: A |
| U6 | M1 acceptance = you + ~3 agents; citizen model already multi-human capable | User: A |
| U7 | M1 durable society: friendship + one group + one shared plan (roles/tasks) + basic place claims | User: A |
| U8 | Dedicated host is Node from this repo’s flying-squid / local-server lineage | User: B |
| U9 | Approach: society + seats on the Node host; skills core; MCP/CLI thin adapters | User: Approach 1 |
| U10 | Success/goal criteria are strict: exact checks at **100%**; evidence required; no soft passes | User: explicit |

## Goals

- Humans join the dedicated Node world with the existing web client as peer citizens.
- External LLM hosts occupy **seats** (headless Mineflayer bodies) via MCP and/or CLI with identical skill semantics.
- Durable society state (friends, group, plan, claims) survives seat reconnect while the server stays up.
- M1 proves friendship, one group, one joint build plan with claims, and visible world evidence.
- M2 scales the same architecture to village-sized populations and multiple groups.
- Exact-tier acceptance is 100% with frozen denominators; unknowns are listed and never counted as pass.

## Non-goals (Milestone 1)

- Built-in autonomous LLM / Mindcraft `handleMessage` loop on the host.
- Spectator / mayor / god-view UI.
- Village-scale (8–12 agent) acceptance (that is M2).
- Requiring a second human client for M1 acceptance.
- Vision/screenshot as a required sense path.
- Modpack-specific agent skills (Voltz/Create).
- Enabling insecure LLM code execution by default.
- Claiming parity with Mindcraft’s prompt library or Java Paper servers.
- Shipping game code in this planning turn.

## Anti-goals

- Soft-passing flaky social demos (“they chatted nicely”).
- Letting LLM context be the source of truth for friendship/plans.
- Separate play logic in MCP vs CLI that drifts.
- Coupling civilization lifetime to a browser tab.
- Counting M2 scale work as M1 done.

## Constraints

- Reuse existing Mineflayer client stack and flying-squid local-server lineage (`src/createLocalServer.ts` and related). Extract or wrap a **dedicated long-lived Node host**; do not require the human’s browser tab to keep the world alive.
- New frameworks/CLIs/dependencies (including MCP SDK) require explicit vetting/approval before install (`AGENTS.md`).
- Rights and modpack asset rules are unchanged and orthogonal; this design does not admit mod JARs.
- Planning-only until a later explicit implementation authorization.

## Approaches considered

### 1. Society + seats on the Node host (chosen)

Dedicated Node world owns simulation, headless bodies, skills, society store, and MCP/CLI adapters. External LLMs only reason. Web client is a human join path.

**Trade-offs:** More host engineering; strongest match to peer-first + server-lifetime + durable society + external minds.

### 2. Thin MCP over raw Mineflayer only

Fast bots; society improvised in chat. **Rejected:** fails U7 durability and multi-agent coherence.

### 3. Society in the web client

**Rejected:** fights dedicated-host lifetime and headless fleets.

## Architecture

```text
Human web client ──join──► Dedicated Node world host (flying-squid lineage)
                              ▲
External LLM ─MCP/CLI─► seat runtime ─skills─► headless Mineflayer body ──┘
                              │
                         society store (authoritative)
```

Responsibilities:

1. **World host** — chunks, entities, chat, connections; process lifetime = play lifetime.
2. **Seat/body manager** — spawn/track agent seats (id, name, connection); M1 size 3, API allows more.
3. **Skills + action runtime** — exclusive long actions, cancel/replace, budgeted observations.
4. **Society store** — citizens, friendships, groups, plans, claims; host-authoritative; persisted with the world.
5. **MCP + CLI** — 1:1 adapters over the same skill/society schema.
6. **Web client** — human peer only in M1.

## Society model (M1)

| Entity | Fields (minimum) |
|---|---|
| Citizen | `id`, `displayName`, `kind` (`human` \| `agent`), `online` |
| Friendship | pair of citizen ids, optional note, createdAt |
| Group | `id`, `name`, member ids + roles |
| Plan | `id`, `groupId`, goal text, tasks[`id`, `assigneeId`, `title`, `status`] |
| Claim | `id`, `planId`, AABB or named place bound to that plan |

Mutations only through host APIs exposed to skills/MCP/CLI. LLM memory is never authoritative.

## Skill surface (design intent)

High-level intents, not raw packets. Categories: session/body, sense (budgeted), move/explore, gather/craft/build, inventory, social/society, cancel/help. Exact catalog is frozen in [refs/agent-society-tool-catalog.md](../refs/agent-society-tool-catalog.md) at plan time. MCP and CLI must stay at **100% behavioral parity** on that frozen list.

## Data flow

1. Operator starts dedicated host + N seats.
2. External mind attaches to one seat; reads self/society/look; invokes skills.
3. Society writes go to the store; plan task completion requires host validation hooks where specified by acceptance.
4. Human plays/chats via web client; may be added to group/friendship like any citizen.
5. Seat disconnect retains society + world; reconnect restores the same citizen id.

## Error handling

- One exclusive long action per seat; conflicts → cancel/replace with typed outcomes.
- Observation caps with drop counters; no unbounded event dumps.
- Claim/plan conflicts → explicit error codes; no silent overwrite.
- Unauthenticated remote skill access is forbidden in default config (local bind).

## Strict success, parity, and confidence

**Exact-tier rule:** 100%. For M1, **waivers are prohibited**. Failure → fix the implementation or record a denominator change in a new frozen scenario/contract version with a new digest (never shrink quietly). Unknowns listed, never passed.

**Freeze artifacts (immutable for M1 job `agent-society-m1-v3` / contractVersion 3):**

- [refs/agent-society-m1.scenario.json](../refs/agent-society-m1.scenario.json)
- [refs/agent-society-catalog.contract.json](../refs/agent-society-catalog.contract.json)
- [refs/agent-society-parity-cases.json](../refs/agent-society-parity-cases.json)
- [refs/agent-society-m1-checklist.md](../refs/agent-society-m1-checklist.md)

Denominator changes require bumping `scenarioId` / `contractVersion` and re-hashing; prior freezes remain in git history. Create ops take explicit ids so frozen entity ids are reproducible.

**Parity axes:**

| Axis | Exact requirement |
|---|---|
| MCP ↔ CLI | Each operation in the frozen contract invoked independently on both transports; `ok`, `code`, and canonicalized `data` match — 100% |
| Society durability | After forced reconnect of all M1 seats (server never stopped), SHA-256 of the **durability projection** matches pre-snapshot — 100%. Projection excludes `updatedAt` and `citizens[].online` per scenario. |
| Plan → world | Every task in the frozen scenario has `requiredFinalStatus: done` and matching world evidence query — 100% of tasks |
| Citizen model | Human registered via `register_human`; scripted society API cases treat human and agent citizens identically — 100% |
| Action exclusivity | Exclusive ops + replace policy + outcome codes from scenario — 100% of scripted cases |
| Observation budget | Caps and drop counter from scenario — 100% |

**Confidence:** Pass claims require recorded evidence under `.tmp/agent-society/` (commands, hashes, verification.json). Chat vibes are not evidence.

### Milestone 1 acceptance scenario (all exact)

Execute frozen [m1.scenario.json](../refs/agent-society-m1.scenario.json) end-to-end:

1. Dedicated host running; three seats + human web client; human registered as citizen.
2. Friendship, group, plan, claim match frozen ids/fields.
3. All three plan tasks reach `done` with world evidence queries succeeding.
4. Disconnect/reconnect all agent seats; durability projection hash unchanged; world evidence still matches.

Village-scale is **out of M1 denominator**.

### Milestone 2 (specified, not M1 accept)

Same architecture; ~8–12 agents; multiple groups; extended acceptance denominator frozen at M2 job creation.

## Testing strategy (planning)

- Contract/unit tests for society store and skill outcome codes.
- MCP↔CLI parity suite generated from the frozen catalog.
- Scripted M1 acceptance harness producing snapshots under ignored `.tmp/agent-society/`.
- No soft visual “looks good” gates without hashed/canonical evidence.

## What is left to the builder

- Exact on-disk society persistence format (JSON sidecar vs embedded) — must meet durability parity.
- Process packaging (CLI entrypoint name, ports) — must keep host independent of browser tab.
- Which existing flying-squid options are required for dedicated mode — prove with acceptance host.
- Dependency vetting for `@modelcontextprotocol/sdk` (or equivalent) before install.

## Builder calls (defaults used for planning)

1. Society persistence: canonical JSON document beside the world folder, atomic replace on write.
2. Package layout: `packages/agent-play/` for skills/society/runtime; `scripts/agent-host/` for the dedicated process entry; adapters under `packages/agent-play/mcp` and `packages/agent-play/cli`.
3. Default bind: localhost-only for MCP/CLI in M1.
4. Implementation remains unauthorized until a later explicit user request.

## References produced with this design

- [Program plan](../plans/2026-11-28-agent-society-program.md)
- [Tool catalog](../refs/agent-society-tool-catalog.md)
- [Catalog contract](../refs/agent-society-catalog.contract.json)
- [Frozen M1 scenario](../refs/agent-society-m1.scenario.json)
- [Society schema](../refs/agent-society-schema.md)
- [M1 checklist](../refs/agent-society-m1-checklist.md)
- [Brainstorming state](../evidence/agent-society-brainstorming-state.json)
- [Review ledger](../evidence/agent-society-codex-review.md)
