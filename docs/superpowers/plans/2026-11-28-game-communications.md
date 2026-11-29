<!-- project-order:start -->
> **PROJECT HANDOFF — P5 — Communications**
> Read [PROJECT-ORDER](../PROJECT-ORDER.md) first: prioritize playable P1/P2/P3 progress, use at most two independent project branches, and preserve this document's prerequisites. This is navigation, not implementation authorization.
<!-- project-order:end -->

# In-game Communications Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL when implementation is separately authorized: superpowers:executing-plans for inline work, or superpowers:subagent-driven-development if explicitly selected. This document is a plan only. The user currently authorizes research, specification and planning, not product code.

**Goal:** Deliver guest-friendly teams, public/private chat, private bases, independently owned voice/video and automatic audio-first degradation without putting media on the game thread.

**Architecture:** A small standalone Node/TypeScript control backend owns identity, authorization and transactional state. LiveKit owns media forwarding. An isolated communication surface owns media/UI and exchanges a bounded versioned bridge with the game. Surface/gateway selection is evidence-gated before contracts are frozen.

**Tech stack:** Existing TypeScript/React/rsbuild, Express/ws, LiveKit client, Vitest and Playwright. Transactional SQLite and an official LiveKit server SDK are candidates subject to pinned-runtime/dependency vetting; nothing is installed by this plan.

**Spec:** [2026-11-28-game-communications-design.md](../specs/2026-11-28-game-communications-design.md). Read the [research ledger](../../communications/RESEARCH.md) and [reconciled agreement](../../reviews/game-communications/agreement.md) too.

## Global constraints

- No implementation begins until the user separately authorizes it after reviewing these documents.
- All worktrees live inside the primary project's `.worktrees/`; never develop on `main`.
- Hierarchy: project → milestone → task. Task branches integrate into their milestone, not directly into the project. One independent milestone-bouncer gate is required before each milestone enters the project.
- Off-game-thread media ownership is mandatory; separate OS process is preferred and reported by environment. Never silently fall back to running the media client on the game thread.
- The game bridge carries plain bounded control/state only, never raw audio/video, MediaStreams, DOM or SDK objects. It never blocks gameplay.
- New dependencies/tools require explicit vetting and approval before addition. Existing package/runtime compatibility must be checked, not inferred from latest documentation.
- Guest names do not prove Minecraft identity. Membership, history, base context and media access are server-authorized.
- Private commands/transmission never fall back to public/server destinations.
- One capture owner, at most proximity plus one selected team/channel room, one active transmit destination and video in one room initially.
- Proposed safety/controller values: PTT renewal ≤10 Hz, expiry 750 ms; pose ≤10 Hz and stale after 2 s; stats 1 Hz; speaking deltas ≤5 Hz; authority renew 5 s/deadline 10 s; degrade on two poor samples, recovery after 15 healthy seconds and ≥10 s upgrade dwell.
- Proposed quality ceilings: 24 kbps mono speech; 180p/10 fps/150 kbps data saver; 360p/15 fps/400 kbps balanced; optional 720p/24 fps/1 Mbps enlarged. All require measurement and version-compatible settings.
- Tests/lint/format are scoped during tasks. A passing backend suite does not prove live media, UI, isolation, LAN or performance.
- Preserve the earlier unapproved prototype separately; implement from the reviewed design after authorization, not by silently promoting that code.

## Review focus

1. A game stall while PTT is held, delayed key-up and replayed bridge messages must close transmission, never leave a private/public mic latched open.
2. Lost/partitioned browser storage, session replacement, wrong-world pairing and simultaneous ownership changes must not leak authority or strand ownership without a declared recovery path.
3. Membership removal during room creation/token refresh, media API outage and restart must prevent access to the new generation and accurately report old-room cleanup.
4. Weak uplink, weak downlink, CPU pressure and missing statistics must cause the correct directional adaptation without clipped first syllables or hidden video decoding.
5. Production COOP/COEP, fullscreen/pointer lock, third-party permissions and mobile suspension must not invalidate the isolation claim or trigger a silent fallback.

## Milestones and dependency graph

| Milestone | Deliverable | Depends on | Release restriction |
|---|---|---|---|
| M0 | Feasibility, frozen protocol/runtime/support decisions and calibrated budgets | User implementation authorization | No production feature claim |
| M1 | Small standalone backend: identity, durable teams and permissions | M0 contracts/runtime decision; backend work may proceed alongside the surface experiment | No voice/video claim |
| M2 | Contexts, moderation, text, scoped bases, event replay and authorized media lifecycle | M1 | No live audio/isolation claim |
| M3 | Migrated independent proximity/team audio and safe bridge | M0, M2 | Audio acceptance required before video |
| M4 | Team/chat/base UI, safe commands and compact communication shell | M2, M3 surface contract | No camera auto-enable |
| M5 | Optional video tiles and measured quality adaptation | M3, M4 | Supported browsers/devices only |
| M6 | Owner deployment, disconnected LAN, moderation/recovery and complete evidence | M1–M5 | Final product acceptance |

Each milestone is a collection of the tasks below, with explicit ownership, scoped verification and a gate. Do not collapse all milestones into one implementation task.

## Planned file ownership

| Area / proposed files | Owner responsibility |
|---|---|
| `docs/communications/decisions/`, `docs/communications/acceptance/`, ignored `.tmp/comms/` | Feasibility decisions, evidence indexes and disposable captures; no secrets/media recordings committed |
| `shared/comms/{protocol,validation,policy}.ts` and tests | Serializable wire/domain contract, bounds and compatibility; no Node/React/LiveKit imports |
| `services/comms/{index,server,store,identity,teams,chat,bases,events,media,admin}.ts`, `migrations/`, scoped tests/config/README | Standalone authoritative backend, durable data and operations |
| `apps/comms-client/src/{session,bridge,media,audio,quality,state}.ts`, React UI components, own rsbuild config | Independent communication client execution, rendering and media lifecycle |
| `src/comms/{bridge,commands,indicators}.ts`; selected existing voice/chat/control/waypoint integration | Thin game adapter and migration; no new game-side media ownership |
| `e2e/comms/{playwright.config,isolation,audio,teams,video,network,lan}.ts` | Real player-entry-point contract/media/UI verification, adapted to approved local capture/shaping tools |
| Root package/workspace scripts and deployment examples | Register only approved packages/build entries; independently launch game, backend and communication client |

These are proposed future paths. M0 records any necessary path adjustment before dependent work; avoid creating empty scaffolding or speculative modules.

## M0 — Resolve the highest-risk boundary first

### Task 0.0: Provider inventory and experiment prerequisites

**Files:** `docs/communications/decisions/legacy-provider.md`, experiment dependency ledger. **Produces:** explicit legacy-provider support decision and a vetted disposable-call setup.

- [ ] Locate the current voice provider/token issuer, inventory discovery/nearby/entity-binding messages and determine whether its trust/signing interface is available. Unknown providers remain unsupported for verified migration; guest calls use the new backend.
- [ ] Choose non-secret discovery adaptation or an explicit direct backend/surface attestation exchange. Never forward legacy media credentials through the new game bridge.
- [ ] Before Task 0.1's real call, vet/obtain approval for the disposable LiveKit deployment and any token tool/dependency; existing installations may be reused. Do not install a new CLI implicitly.
- [ ] Record actual hostnames/sites, HTTPS/certificates and provider/runtime prerequisites. No experiment runs under the current documentation-only authorization.

### Task 0.1: Surface and process feasibility

**Files:** disposable `.tmp/comms/isolation/`; durable findings `docs/communications/decisions/surface.md`; future `e2e/comms/isolation.spec.ts` only after an actual candidate is selected.

**Consumes:** spec §§3–5,19; existing production headers/fullscreen/voice behavior. **Produces:** `SurfaceDecision` naming supported environments, embedded/window/paired route, process evidence, storage/permission flow, unsupported fallback and limitations.

- [ ] Establish an unchanged game baseline and record actual browser/OS/device/headers, mic/camera permissions and remote-call setup. Do not claim a mock track proves real permission/audio behavior.
- [ ] Test cross-site embedded surface and a separate paired window/device route with real capture/playback. Include a deliberate 2 s game-JS stall, independent mute, PTT held/released, fullscreen/pointer lock, denied autoplay, hidden/background surfaces, storage eviction and LAN HTTPS.
- [ ] Compare origin versus site explicitly. Verify the comm surface owns video DOM/audio graph and that no raw media crosses the bridge. Record process evidence where tools expose it; mark absence of proof explicitly.
- [ ] Write the decision with supported/unsupported outcomes and the provisional A01–A04 budgets. If no route satisfies hard off-game-thread requirements, stop dependent media implementation and present the concrete browser/native/second-device tradeoff to the user.
- [ ] Commit only the decision/evidence index and independently review this feasibility gate; do not keep a throwaway experiment as product code without authorization.

**Pass:** at least one declared deployment route meets independent-execution behavior and safe PTT; remaining platforms have honest outcomes. **Fail:** relying on a subdomain, remote backend or worker name as proof.

### Task 0.2: Freeze contracts, permissions and dependency/runtime choices

**Ordering clarification:** execute this task as **0.2a** (domain contracts, roles, runtime/dependency decisions and test harness; independent of 0.1) and **0.2b** (surface/bridge/pairing contracts after 0.1). M1 depends on 0.2a and may proceed alongside the surface experiment after separate authorization. M3 requires 0.2b. Create `services/comms/vitest.config.ts` and the scoped harness before invoking its RED command.

**Files:** `shared/comms/protocol.ts`, `validation.ts`, `policy.ts` and matching tests; `docs/communications/decisions/{contracts,runtime}.md`; future scoped test/typecheck scripts.

**Consumes (0.2b only):** Task 0.1 decision; 0.2a uses domain requirements independently. Read spec §§7–8,15,18. **Produces:** versioned `GameMessage`, `SurfaceMessage`, `CommandEnvelope`, `BackendEvent`, `GameContext`, `IdentityAssurance`, `Role`, `MediaPolicy`, `RoomEpoch`, `ControlLease` types and validators. Define `validateMessage(input: unknown, boundary): ValidatedMessage` and `can(actor, action, subject): Decision` without media SDK types.

- [ ] Write failing contract tests for unknown major version, oversized envelope, non-finite pose, wrong-world scope, duplicate action registration, forged sender and role escalation. Expected: rejection before handler invocation; valid round-trip preserves IDs/sequences.
- [ ] Verify RED with `pnpm exec vitest run --config services/comms/vitest.config.ts shared/comms`; implement the smallest transport-independent contract and permission table; verify GREEN.
- [ ] Inspect actual runtime/dependencies; choose a pinned backend runtime and SQLite API/adapter. Vet the official server SDK and any proposed tool with name, maintainer, current release activity, license/runtime and rationale; obtain required dependency approval before installation. Record schema/migration and backup strategy.
- [ ] Establish scoped `comms:test`, `comms:typecheck`, and independent start/build scripts using existing tooling. Commit contracts/decision and run changed-file checks. M0 sign-off records unresolved provider/browser checks rather than inventing compatibility.

## M1 — Small standalone backend

### Task 1.1: Transactional storage and process lifecycle

**Files:** `services/comms/store.ts`, `migrations/001_initial.sql`, `store.test.ts`, `index.ts`, scoped config and README.

**Consumes:** contracts/runtime decision. **Produces:** `openStore(config): Promise<CommsStore>`, `transaction<T>(fn): Promise<T>`, cursor/outbox access and `close(): Promise<void>`; schema for identities, teams and scoped state described in spec §7.2.

The transaction callback is synchronous: `transaction<T>(fn: (tx: Transaction) => T): Promise<T>`. Reject async callbacks; no network operation or `await` is allowed inside a shared-connection transaction. Serialize writers and deliver external work from the committed outbox.

- [ ] Write failing real-database tests for concurrent writes, unique membership/IDs, transaction rollback, failed disk operations, incompatible migration, two process writers, committed outbox replay after restart and backup/restore. Assertions: no partial membership/event; monotonic committed cursor; old database remains readable after failed migration.
- [ ] Verify RED; implement parameterized transactions, foreign keys/indexes, bounded queries, durable outbox and deliberate busy/failure behavior. Do not use a memory-only success path or whole-state JSON as an unreviewed replacement.
- [ ] Implement independent service startup/health and graceful drain: stop admission, complete/reject outstanding commands deterministically, close sockets/timers, finish storage transactions, close database. Verify a subprocess launch, restart and graceful shutdown with active work.
- [ ] Run store tests and service typecheck, scoped lint/format; commit. Evidence records runtime/platform, not merely an HTTP 200.

### Task 1.2: Guest/device sessions, enrollment and owner recovery

Also owns host-local operator tooling and invite-code enrollment: expiring bounded-use hashed codes by default, deliberate operator opt-in to public enrollment, and a documented protected recovery boundary. Tests reject remote/unauthenticated operator commands, exhausted/expired codes and identity enumeration through recovery responses.

**Files:** `services/comms/identity.ts`, `admin.ts`, identity tests; identity/device/session migrations.

**Consumes:** store and assurance types. **Produces:** `enrollGuest(input)`, `authenticate(bearer)`, `renewDevice(input)`, `revokeDevice(actor,id)`, `recoverIdentity(proof)` and an audited local/operator recovery procedure; all return scoped public profiles plus appropriate newly issued credentials only.

- [ ] Write failing tests: plaintext credentials absent from DB/logs; expired/revoked bearer denied; concurrent renewal invalidates queued old-token commands; recovery preserves ownership and rotates authority; guest cannot claim a verified Minecraft UUID; foreign device cannot resume identity.
- [ ] Verify RED; implement chosen credential storage/hash/rotation and rate limits under transactional checks. Authenticate the exact current credential at mutation commit, not just at HTTP arrival.
- [ ] Test missing/partitioned/evicted browser storage via the M0 enrollment route, expired pairing and lost-owner recovery. Ensure operator recovery requires the protected admin boundary, leaves an audit trail and does not expose a public bypass.
- [ ] Verify GREEN, document guest ban evasion/name limits and recovery consequences, commit.

### Task 1.3: Team membership, roles and request/invitation lifecycle

Also owns backend named-channel create/rename/delete commands and tests. Creation/editing requires a manager; deletion archives/deletes history according to configured retention, invalidates channel access and retires any media generation through the outbox. The last default channel cannot disappear without team archival or an explicit replacement. Task 4.1 later supplies its UI.

**Files:** `services/comms/teams.ts`, team tests/migrations; `server.ts` team routes.

**Consumes:** current authenticated subject, store, permission table. **Produces:** typed team create/edit/archive, invite/revoke/accept, request/cancel/approve/reject, leave/kick/ban/unban, role/ownership commands; default General channel and authorization-version changes/outbox records.

- [ ] Write failing tests for the full permission matrix, invite expiry/replay, banned subject, rejected request, officer-versus-officer removal, cross-community IDs and simultaneous last-owner transfer/leave/delete.
- [ ] Verify RED; implement state transitions and idempotency without dispatching external media work inside a database transaction.
- [ ] Verify authorized public summaries exclude invitations/private rosters/bases; role changes and membership removals emit durable scoped invalidations. No success before commit.
- [ ] Run M1 scoped test union/typecheck/changed-file lint, commit tasks to the M1 branch and invoke independent milestone-bouncer. Only accept permits M1 integration; do not advertise voice/video yet.

## M2 — Text, bases, realtime and media authority

### Task 2.0: Context registry prerequisite

**Files:** services/comms/contexts.ts, migrations and scoped tests. Build backend-assigned community/server/world/dimension registration and user-confirmed connection linking before Task 2.1. Test ambiguity, reconnect, wrong-scope registration and the distinction between user-asserted filtering and verified authority. Verified attestation still belongs to optional Task 6.2.


### Task 2.1: Reliable public/private text and scoped base data

**Files:** `services/comms/{chat,bases}.ts`, respective tests/migrations, HTTP routes.

**Consumes:** team authorization, exact game context, transactional store. **Produces:** `sendMessage(actor, channel, clientMessageId, text)`, `listMessages(actor, cursor, limit)`, base CRUD/list with team/server/world/dimension/visibility scope; retention and idempotency policies.

- [ ] Write failing tests for outsider/removed-member history reads, duplicate delivery/retry, reused key with changed payload, retention gap/resync, officer-only coordinates, wrong world/dimension and NaN/oversized values.
- [ ] Verify RED; implement persisted messages, bounded indexes/pagination/retention and bases with server-side filtering. Use an independent idempotency table/window if visible history expires earlier.
- [ ] Verify text/body limits, parameterized queries, no secret/base/body logging, and role demotion removing officer-only data from subsequent responses/events. Test concurrent send and membership removal at the commit boundary.
- [ ] Run scoped checks and commit. Clearly label backend public chat as Community; native Server chat remains the existing game route.

### Task 2.2: HTTP/WebSocket transport, replay and resource bounds

Also owns `services/comms/pairing.ts` and tests, exposing `createPairing(surfaceSession, allowedActions)`, `confirmPairing(surfaceSession, challenge)`, `bindGame(pairingProof, connectionNonce)` and `revokePairing(id)`. If M0 selects relay mode, implement a bounded non-durable relay with the same action allowlist as direct mode. Test cross-session theft, unconfirmed/expired/replayed pairing, action escalation, context replacement and PTT freshness; relays never buffer/replay PTT. Direct-mode deployments do not need relay transport, but still need the pairing authority contract.

**Files:** `services/comms/{server,events}.ts`, network tests; event retention migration.

**Consumes:** domain commands and outbox. **Produces:** `createCommsServer(config)` with independent `listen/close`, authenticated `/v1` routes and `/v1/events`, paginated snapshots, sequenced event replay/resync and lease events.

- [ ] Write failing real HTTP/WebSocket tests with at least three identities for public/private fanout, revoked queued events, replay after disconnect, session replacement, denied origin, wrong path/body scope, malformed/binary input and cursor retention gap.
- [ ] Write failing pressure/lifecycle tests: auth deadline, per-identity/IP/global caps, oversized initial snapshot, accumulated slow-consumer bytes, bounded request/event queues and shutdown with active commands. Expected: explicit bounded rejection/disconnect without public/private fallback or lost committed state.
- [ ] Implement exact origin checks, per-action authentication/authorization, safe errors, rate limits and scoped fanout. Count outgoing payload size plus queued bytes before enqueueing; paginate large state rather than repeatedly serializing everything.
- [ ] Verify GREEN, typecheck/lint, contract documentation and commit. Browser session secrets must not appear in WebSocket URLs.

### Task 2.3: LiveKit room generations, leases and revocation

Use opaque per-media-session participant identities mapped to user/device; allow only one active media device lease per user initially, with explicit takeover. Cover every affected identity on revocation. Test generic cached-grant revocation and rights-version reduction, and recreation of only the current active room after idle closure/SFU restart. Old generations must never be recreated by stale outbox work. Test current-room concurrent creation and selected-provider identity semantics.

**Files:** `services/comms/media.ts`, media tests/migrations; `deploy/comms/livekit.example.yaml` after tooling/provider decisions; provider decision document.

**Consumes:** approved server SDK/runtime, access/version/outbox state. **Produces:** `authorizeMedia(actor, channelId, context): MediaSession`, `renewAuthority(session): ControlLease`, `retireGeneration(job)`, `reconcileRooms()`; minimal grants and explicit cleanup status.

- [ ] Write failing contract tests for wrong member/context, minimal room/source grants, no admin/data publishing, concurrent kick/token issuance, durable generation rotation and restart, API timeout/retry and provider configuration mismatch.
- [ ] Verify RED; implement explicit room creation and the generation transaction/outbox protocol. Self-hosted room auto-creation is disabled. Replacement-room admission is independent of pending old-room cleanup when current authorization and provider safety checks pass.
- [ ] Run actual chosen LiveKit deployment tests: replay old tokens after delete, attempt old/new room joins as removed member, token refresh/reconnect, authority expiry and admin-API outage. Verify remaining members rejoin the new generation; report old-room cleanup separately. A fake HTTP endpoint alone is insufficient for provider acceptance.
- [ ] Verify documented Cloud equivalents before marking Cloud supported. Scope secret handling, key rotation and room quotas. Run scoped media tests now; the M2 union and single independent gate occur after Task 2.4. If credentials ship, revocation must ship with them.

### Task 2.4: Moderation and context/proximity authority (prerequisite to M3)

**Files:** `services/comms/{moderation,contexts,proximity}.ts`, migrations, API/permission tests. **Consumes:** identities/teams, M2 events/media generations and Task 0.0 provider inventory. **Produces:** audited force-mute/publication restrictions, report/suspension APIs, operator server-voice policy, registered contexts and versioned participant bindings/cohort events.

- [ ] Write failing tests for officer/owner/operator moderation hierarchy, guest ban evasion policy, reconnect after force-mute, wrong-context links and unknown/forged media-to-entity binding.
- [ ] Register backend-assigned server/world IDs; user-confirmed links remain user-asserted. Supply listener/remote-pose, discovery, cohort and binding contracts from spec §§7.3/10/15. Trusted assurance is unavailable until Task 6.2 passes.
- [ ] Implement current community/team access and explicit opt-in checks for proximity entry; guest attenuation/cohort filtering is not privacy. Unknown entity bindings are not spatially audible. Rights reductions rotate media authority as specified, including receive-only grants for force-muted members.
- [ ] Verify report privacy/retention, public-voice disabled by default, operator policy authentication and negative permission tests. Include in M2's test union/gate before M3 uses these capabilities. Run the full M2 scoped union plus neighboring identity/team checks and its single independent milestone gate here. Force-mute and community-suspension reconnect tests belong here, after generic media revocation exists.

## M3 — Independent audio and migration

### Task 3.1: Independent communication surface and secure game bridge

This task creates `e2e/comms/playwright.config.ts` before any M3 browser test uses it. Enforce the M0-tested browser/platform/topology support list at startup; unknown combinations disable media or select a verified companion route. Disable legacy game-page media ownership in unified mode everywhere, including unsupported environments. Test actual internet/LAN site arrangement and production certificate/header policy.

Apply the game-controller allowlist to direct and relay routes. First mic arming, camera start, open mic and sensitive management actions require surface gestures/confirmation; `/comms video on` is only an intent to open that confirmation. Test forged game commands, server-originated click/chat invocation and unconfirmed relay pairing. Capture status is authoritative in the surface.

**Files:** `apps/comms-client/` minimal independent app/build entry; `apps/comms-client/src/{bridge,session}.ts`; `src/comms/bridge.ts`; bridge tests and `e2e/comms/isolation.spec.ts`.

**Consumes:** M0 decision and shared protocol, M2 authority/pairing. **Produces:** `connectGameBridge(config): GameBridge` with `send`, bounded listeners, `close`; `connectSurfaceBridge(config): SurfaceBridge`; exact-origin direct channel or paired relay adapter selected by evidence.

- [ ] Write failing bridge tests for forged origin/source, replayed nonce/sequence, incompatible version, wrong game context, oversize command and coalesced pose saturation. Verify no media/SDK object is accepted.
- [ ] Verify RED; implement pairing, latest-value pose buffering and explicit lifecycle ownership. Game input never waits for backend/network; surface owns its state/UI event loop.
- [ ] Repeat M0's real stall/headers/fullscreen/permissions/storage tests in the served integration, including blocked popups/background suspension. Verify fresh pairing after game/server identity changes.
- [ ] Verify GREEN and record support evidence; commit. No unsupported same-thread fallback.

### Task 3.2: Migrate existing voice capture/playback and spatialization

Apply the 24 kbps speech preset and DTX here. Consume one listener pose plus at most 32 bounded remote observations, current context/cohort and explicit participant bindings; do not key authority by Minecraft display name. Verify capture/send continuity as well as receive audio during a stalled game when open mic was explicitly enabled inside the surface. PTT follows its separate expiry policy.

**Files:** `apps/comms-client/src/{media,audio,state}.ts`; existing `src/voice/voiceChat.ts`, `voiceSpatializer.ts`, `customChannels.ts`, `react/VoiceMicrophone.tsx`, relevant settings providers; audio regression tests and `e2e/comms/audio.spec.ts`.

**Consumes:** game poses/context and voice-discovery adapter, surface session, M2 media authority. **Produces:** `CommsAudio` lifecycle (`join/leave`, `setInputDevice`, `setLocalMute`, `setPeerVolume`, `setOutputVolume`, `applyPose`, `dispose`) entirely owned by the surface; thin compatibility adapter for existing game controls.

- [ ] Before moving code, write failing migration/regression checks for listen-only joining, lazy mic permission, existing device/mute/volume behavior, late participant/track subscription reconciliation, reconnect and teardown. Name the current preserved behavior in each test.
- [ ] Move LiveKit/capture/audio graph ownership and replace direct `bot/appViewer`/renderer listener access with validated pose/context input. Use an independent audio context; the game receives only low-rate speaker/status deltas.
- [ ] Verify one microphone capture owner, at most two permitted voice rooms, one transmit destination, no duplicate playback and no capture after leave/dispose. Team speech stays audible regardless of game distance; cohort access is authorized, while guest range filtering is presentation only.
- [ ] Test two real participants while the game is stalled, rendering heavily and changing worlds. Record speech continuity/mouth-to-ear timing and paired frame baselines. Preserve legacy voice until the replacement passes, then disable legacy ownership everywhere once unified mode is enabled, without leaving two clients active.
- [ ] Run scoped audio/bridge tests, player-entry-point capture, commit.

### Task 3.3: Fail-safe PTT, authority expiry and independent mute

Add surface-to-game ptt.challenge to the 0.2b contract and tests: every 100 ms while armed, session-bound and latest-value-only; accept any issued challenge aged at most 250 ms, not just the latest. Use `press {pressId}`, `renew {pressId,seq}` and `release {pressId}`, not renewal as an implicit press. Only press opens a lease; expired/released IDs stay dead via a bounded counter/high-water mark. Prior surface arming is mandatory. Echo receiver challenges valid for at most 250 ms; test delayed higher-sequence renewals, replayed press, renewal saturation, delayed release and buffered relay input. Press/release bypass renewal coalescing. A route that cannot bound freshness disables game PTT rather than increasing the privacy deadline; independent surface controls remain available.

**Files:** `apps/comms-client/src/pttLease.ts`, tests; `src/controls.ts`/thin commands; audio integration tests.

**Consumes:** receiver clock, bridge/session nonce, monotonic renew/release, current authority lease. **Produces:** `TransmitLeaseController` with `renew/release/invalidate/dispose`; explicit `TransmitState {destination, mode, active, reason}`.

- [ ] Write failing clock-controlled tests: held PTT without renewal closes after 750 ms; old sequence/nonce is ignored; delayed key-up cannot reopen; fresh press required after expiry; blur/world change/device failure/authority loss closes; private route never becomes public.
- [ ] Verify RED; implement surface-owned deadline/mute and explicit open-mic mode. Receiver time, not an arbitrary sender timestamp, bounds the lease. State transitions do not depend on a game rAF callback.
- [ ] Deliberately stall the real game and separately interrupt the control connection. Verify independent surface mute, PTT bound and ten-second authority deadline, including hidden/tab-switch behavior. Record any platform that cannot sustain the policy as unsupported.
- [ ] Run M3 union plus existing voice/control neighbors; independent milestone gate must accept isolation/audio before video work is promoted.

## M4 — Team UI, commands, text and base waypoints

### Task 4.1: Team/channel management and compact communication shell

**Files:** communication-client React components `TeamPanel`, `ChannelPanel`, `ChatPanel`, `BasePanel`, `CommsShell`; shared styles; `src/comms/indicators.ts` and existing pause/HUD entry points; UI acceptance tests.

**Consumes:** paginated state/events and permission table. **Produces:** closed/drawer/pinned shell modes, team CRUD/request/invite/role controls, named-channel management, private text and context-scoped base controls.

- [ ] Define player flows for guest join/recovery, team create/request/approve, denied/officer actions, channel selection, private text and base visibility. Verify actual API denial in addition to hiding buttons.
- [ ] Build the compact surface-owned UI with explicit public/private/transmit labels, keyboard/touch focus restoration and accessible statuses. Keep native server chat visibly distinct from Community and team chat.
- [ ] Wire permitted base deltas to existing waypoint presentation; clear on removal, demotion, world/server/dimension change and disconnect. Do not expose coordinates for inactive contexts merely to simplify rendering.
- [ ] Through the served game, capture keyboard/touch, fullscreen/pointer lock, invite/rejection/kick/recovery and wrong-world outcomes. Test reduced motion and small screens. Run scoped UI/permission/waypoint checks and commit.

### Task 4.2: Safe command registration and collision-aware aliases

Test that script/server-originated chat/click/custom-channel input cannot invoke local commands. Camera/open-mic and sensitive management requests open surface confirmation; changing destination stops camera/open mic and requires deliberate re-enable. Server-wide voice occupies the single selected channel slot. Game requests cannot silently arm capture or switch active publication to public.

**Files:** `src/comms/commands.ts`, `src/builtinCommands.ts`, `src/react/ChatProvider.tsx`, relevant completion/control adapters and tests.

**Consumes:** versioned command dispatch and capabilities. **Produces:** `/comms …` registry, optional negotiated `/team` alias, bounded local acknowledgments and completions.

- [ ] Write failing tests: server-owned `/team` stays server-owned; unknown private subcommand, denied team chat or missing bridge never falls through to `bot.chat`; ID/quoted-name parsing is bounded; duplicate registry names rejected.
- [ ] Verify RED; add one small registration/dispatch extension rather than scattered string cases. Do not intercept `/login` or server authentication flows; do not persist sensitive command content in inappropriate chat logs/history.
- [ ] Verify completions never disclose private teams/channels/bases and commands show their destination. Exercise failures through the normal chat entry point, then run M4 union and existing chat-command neighbors.
- [ ] Independent M4 gate and commit/integration after accept.

## M5 — Video and measured adaptive quality

### Task 5.1: Optional camera lifecycle and compact tiles

**Files:** communication-client `VideoPanel`, `VideoTile`, `media.ts`; preferences; `e2e/comms/video.spec.ts`.

**Consumes:** authorized media session, surface owner, shared policy ceilings and shell state. **Produces:** explicit camera enable/disable, incoming-video policy, preview state, small/medium/large/pinned tiles and team/current-channel filters.

- [ ] Write failing lifecycle tests for no camera on join/reconnect, hide-self versus stop-camera distinction, release after off/leave/dispose and per-person video suppression without muting their audio.
- [ ] Verify RED; attach video via SDK-compatible APIs, render only inside the communication surface and enforce desktop/mobile visible-tile caps. Avoid frame-copy loops, game textures and heavy per-frame React updates.
- [ ] Test resize/pin/filter/drawer hiding, device refusal/unplug, active-speaker stability and actual hidden-track network/decoding changes using real multi-client media.
- [ ] Capture the served UI, check accessible controls/focus, run scoped checks and commit.

### Task 5.2: Directional quality controller with hysteresis

Missing-detail-stat behavior is explicit: Data saver plus available SDK quality/bytes/frame progress and playback health, not fabricated zero values or permanent audio-only. Enlarged receiving requests only layers within the publisher's own ceiling; it cannot raise capture quality or enable a camera without publisher choice.

**Files:** `apps/comms-client/src/{quality,stats}.ts`, tests; surface settings/status; shared policy refinements after measurements.

**Consumes:** available RTC/SDK stats, tile visibility, user ceilings, network/device pressure. **Produces:** `evaluateQuality(sample, current, now): QualityDecision` with separate send/receive targets and explicit reason; SDK adapter applies supported capture/publish/subscription limits.

- [ ] Write failing deterministic tests: uplink pressure reduces sending; downlink/decode pressure reduces receiving; missing fields are conservative; hidden tiles pause; healthy recovery waits 15 s and 10 s dwell; bandwidth oscillation cannot thrash; speech is preserved before camera quality.
- [ ] Verify RED; implement policy above browser/SDK congestion control, not a competing estimator. Keep small team audio warm; prevent first-syllable loss and accidental local mic mute during video-only fallback.
- [ ] Apply/measure actual SDK controls on installed versions. Include simulcast layer encoding/uplink costs, unsupported codec/hardware fallback and thermal/CPU pressure. Proposed rates are ceilings and codec targets, not on-wire guarantees.
- [ ] Verify GREEN, document calibrated thresholds and record any change from proposed spec values explicitly; commit.

### Task 5.3: Real constrained-network and frame-impact acceptance

**Files:** `e2e/comms/network.spec.ts`, approved impairment/capture adapter, `docs/communications/acceptance/media-matrix.md`; ignored recordings/captures.

**Consumes:** M3 audio, M5 video/controller and M0 baseline methodology. **Produces:** repeatable evidence for A01–A06/A10/A12 with exact browser/device/network/tool versions and commands.

- [ ] Run healthy, weak-uplink-only, weak-downlink-only, jitter/loss, TURN/TCP-only and outage/recovery profiles. Include a network too weak for speech and verify an honest unavailable state rather than endless retries.
- [ ] Measure median/p95 speech latency, dropouts/first syllables, downgrade/recovery timing, actual bytes and hidden decoding, control queue/memory, frame-time distributions and thermal behavior with off/audio/video across at least three repeated runs.
- [ ] Stress game-thread stalls while the surface continues audio/quality decisions and obeys PTT. Use supported-platform traces/process evidence; no generic browser-process promise.
- [ ] Reconcile failed budgets as defects or user-approved scope changes. M5 independent milestone gate must see real-call evidence, not only the pure quality-controller tests.

## M6 — Deployment, LAN, operations and full acceptance

### Task 6.1: Owner setup, recovery, moderation and secure LAN

**Files:** `deploy/comms/` examples, backend operational tools after approval, `services/comms/README.md`, `docs/communications/OPERATIONS.md`, deployment/recovery/LAN tests.

**Consumes:** selected runtime/provider, approved dependencies, key/enrollment/retention policy and M0 support decision. **Produces:** independently runnable local/internet deployment instructions, TLS/TURN/origin/frame policy configuration, quotas/backups/restore/key rotation and audited owner recovery/moderation.

- [ ] Test first boot, invalid/missing secrets, restart with pending room retirement, key/provider rotation, backup/restore and shutdown under active load. No token, base coordinate or message body in logs.
- [ ] Verify least-privilege grants, disable room auto-creation where required and test provider safety capabilities. Verify operator suspension, enrollment throttling and guest-ban limitations; do not require player vendor signup.
- [ ] On two actual devices with external internet unavailable, host the game/control/media locally, establish trusted HTTPS/WSS and complete team audio/reconnect. Record browser local-network/security/certificate blockers precisely. A localhost-only test is insufficient.
- [ ] Recheck hosting terms/costs, package maintenance and support matrix. Do not add a new CLI/framework silently to make deployment convenient. Commit scoped docs/config/tool changes and evidence.

### Task 6.2: Optional trusted game-provider integration

**Files:** provider adapter under `services/comms/providers/`, plugin/proxy contract documentation and integration tests. **Produces:** verified subject/context/connection attestations and participant/entity bindings, never trust inferred from names.

- [ ] Choose the inventoried provider or explicitly scope a compatible plugin/proxy adapter; new implementation/dependencies require separate authorization. Without it, keep guest mode usable and verified mode unsupported.
- [ ] Test issuer enrollment/key rotation, nonce freshness/replay, cross-server/world substitution, entity despawn/reuse, duplicate names and disconnect. Exchange attestations directly with backend/surface, never media credentials through the game bridge.
- [ ] Verify wrong-world malicious-client denial with an actual participating server. Claim range confidentiality only if separate SFU-recipient enforcement tests pass; otherwise proximity is presentation.
- [ ] Document provider support and migration before exposing verified assurance; guest tests cannot establish this mode.

### Task 6.3: Product-wide acceptance and final milestone sign-off

**Files:** `docs/communications/acceptance/requirements.md`, final milestone-signoff and evidence index.

**Consumes:** all milestone artifacts, requirement IDs R01–R16 and acceptance A01–A12. **Produces:** complete requirement-to-evidence mapping, explicit unsupported/deferred behavior, resolved findings and independent accept/reject.

- [ ] Walk the original player journey: guest joins, public server/community chat, team request/invite/approval, private text/audio, base marker, optional camera/pinned tiles, poor-network fallback, kick/ban, world switch, reconnect/recovery and clean leave.
- [ ] Verify no game-side duplicate media client, no private-to-public fallback, bounded resource cleanup after repeated cycles, no wrong-world coordinates, correct authority expiry, and recording-off defaults.
- [ ] Run union of scoped suites and expand to affected chat/control/settings/custom-channel/renderer-audio neighbors with evidence-based breadth. Lint/format changed files only; do not substitute a full-repo green for missing media proof.
- [ ] Dispatch independent milestone-bouncer with exact SHAs/diff, tests, live captures and known baselines. Reconcile material findings; obtain explicit consensus acceptance before any project integration. Deployment/publishing remain separately authorized actions.

## Verification commands and evidence discipline

Future scripts must be added by their owning task, not assumed to exist now:

- `pnpm comms:test -- <test-filter>` → scoped Vitest config spanning backend/shared/pure client controllers.
- `pnpm comms:typecheck` → backend/shared/client scopes, with the independent app's appropriate DOM/Node targets.
- `pnpm comms:start` / `pnpm comms:ui` → separate backend and communication app, alongside existing game startup.
- `pnpm exec playwright test --config e2e/comms/playwright.config.ts <spec>` → exact served integration cases.
- Direct installed binary invocation is the fallback if pnpm's registry verification is unavailable; never bypass signature checks. Put existing `node_modules/.bin` on PATH when rsbuild's prep shells out to tsx.

Each task follows RED → implementation → GREEN for meaningful behavior, with real storage/network/media where the requirement demands it. Documented passing expected behavior is compared against actual output; record baseline failures independently. New permanent tests must protect named risks, not mirror implementation details. Disposable experiments/captures belong in ignored `.tmp/`; durable evidence indexes contain no secrets or restricted media.

## Decision log and stop conditions

| Decision | Owner / gate | Fallback or consequence |
|---|---|---|
| Exact surface, embedding, origin/site and pairing transport | M0 feasibility + user review if product tradeoff changes | Verified companion route or unsupported mode; no same-thread fallback |
| Universal OS-process guarantee versus supported-browser guarantee | User at M0 if the preferred guarantee cannot be met | Native/second-device scope must be explicitly accepted |
| SQLite runtime/adapter and server SDK | Task 0.2 dependency/runtime vetting | Pause addition, present named options; do not silently install or hand-roll security |
| Cloud room admission/revocation equivalence | Task 2.3 provider gate | Self-hosted private media only until provider passes |
| Numeric frame/speech/quality budgets | M0 baseline, M5 measured calibration | Record failing result and fix or obtain explicit scope decision; never relabel a failure |
| Verified server identity integration | M6 optional extension after guest product works | Keep guest assurance visible; no forged Minecraft identity claim |
| UI styling/layout details | M4/M5 design work after authorization | Preserve compact modes/ownership/accessibility constraints; do not block backend on cosmetic choices |

Stop implementation if isolation cannot meet the hard boundary, a new dependency lacks approval, safe media revocation cannot be demonstrated for the selected provider, private data would leak across world/identity scope, or a milestone is rejected. No such implementation is started by this document.

## Documentation execution record

- User clarified: “talking no code writing yet” and requested only a complete researched Superpowers spec/plan.
- Product-code work was stopped. The premature draft is preserved separately; this branch starts from `main` and changes documentation only.
- Initial Claude discussion identified eight material design corrections, incorporated into the spec and tasks above. Final written-document reconciliation/signatures are recorded in the companion agreement.
- No future task checkbox is marked complete; documentation review is not implementation evidence.


<!-- project-order:continue -->
> **CONTINUE — P5 — Communications**
> Return to [PROJECT-ORDER](../PROJECT-ORDER.md#continue-from-here). Record converted/registered/accepted-in-game counts and evidence; take the next dependency-ready task or independent batch. After complete project acceptance, perform its serialized minor-version checkpoint, then continue to the next ready project. Do not push or treat this handoff as permission to implement.
<!-- project-order:continue-end -->
