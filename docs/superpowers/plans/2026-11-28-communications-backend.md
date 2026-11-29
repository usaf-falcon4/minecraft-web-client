# Communications Backend Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans inline, with an independent Claude Code milestone review after implementation. The user authorized implementation and explicitly requested reconciliation with Claude.

**Goal:** Deliver the approved standalone backend with persistent teams, private text and authorized media access.

**Architecture:** Express HTTP commands and authenticated ws events run in a dedicated Node process. Serialized JSON storage owns durable state; LiveKit handles media independently. The future isolated media client consumes the service contract.

**Tech Stack:** TypeScript, Node 22+, existing Express/ws, Node test runner and crypto/fs; no new dependencies.

**Spec:** ../specs/2026-11-28-communications-backend-design.md

## Global constraints

- All work under the project-local `.worktrees/` directory, on task/feature branches; preserve main.
- Guest names are unverified; secrets never in URLs or persisted plaintext.
- Authorize private data at every boundary; all collections and payloads bounded.
- Game/media UI and client process isolation deferred; return an audio-first media policy without claiming client enforcement.
- Scoped checks only; Claude supplies the independent milestone review and signed verdict.

## Review focus

1. Session revocation and WebSocket reconnect cannot bypass current authorization.
2. Officers cannot escalate roles or leak officer-only base coordinates.
3. Failed durable writes leave memory and emitted events unchanged.
4. Cached LiveKit credentials cannot reach a new private room generation after removal.
5. Slow or unauthenticated clients cannot grow unbounded queues or monopolize connections.

### Task 1: Durable guest and team domain

Files: `services/comms/{store,domain}.ts`, `services/comms/domain.test.ts`, `services/comms/tsconfig.json`.

Interfaces: `Store.open(path)`, `Store.transact(fn)`, `Store.close()`; `Community.execute(actor, action, payload)`, `Community.view(actor, online)`, `Community.authenticate(token)`.

- [ ] Write failing Node tests for guest auth/expiry, team policy/role authorization, private bases and messages, persistence/concurrency/failure/lock exclusion.
- [ ] Run with `node --import tsx --test services/comms/domain.test.ts`; verify missing implementation fails.
- [ ] Implement transactional store, validation and domain commands.
- [ ] Run scoped tests; commit coherent domain changes with spec and plan.

### Task 2: Network and LiveKit contracts

Files: `services/comms/{server,media,index}.ts`, `services/comms/{server,media}.test.ts`; root package scripts; service README.

Interfaces: `createCommsServer(config)` returns `{ server, listen(), close() }`; HTTP `/v1` routes; WebSocket `/v1/events`; `MediaRooms.credentials(user, channel)` and `MediaRooms.flushRetired()`.

- [ ] Write failing real HTTP/WebSocket tests for authorization, simultaneous clients, public/private chat, origin/payload/rate limits, presence/reconnect/revocation and media retirement failure/recovery.
- [ ] Verify RED; implement bounded transport, origin policy, per-request authorization and media JWT/Twirp contracts.
- [ ] Run Node service tests, scoped tsc and changed-file lint/format. Smoke-launch the CLI with a disposable ignored data directory; commit.

### Task 3: Independent reconciliation and sign-off

Files: `docs/reviews/communications-backend/` review intake, raw Claude responses and signed agreement.

- [ ] Give Claude the approved spec, exact code commit/diff, tests, baseline and limitations; request adversarial milestone review.
- [ ] Add reproducing tests for material findings, verify RED, fix, verify GREEN.
- [ ] Ask Claude to verify reconciled findings and independently sign a verdict for the resulting code commit.
- [ ] Record Codex's agreement, exact reviewed commit, evidence and unverified live deployment/client limitations. Integrate task to feature only; leave main unchanged.

## Execution ledger

- Authorization: user approved the backend scope and requested implementation plus Claude reconciliation.
- Ruling: the native worktree creation tool exposes no target directory; Git created `.worktrees/communications-backend` and the app attached it. This honors the user's mandatory placement.
- Ruling: implement in this session; the user already authorized execution, so no second plan-approval pause. Independent review is Claude Code as explicitly requested.
