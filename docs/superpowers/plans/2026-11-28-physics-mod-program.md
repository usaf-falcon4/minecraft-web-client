<!-- project-order:start -->
> **PROJECT HANDOFF — P4 — Physics effects and environment**
> Read [PROJECT-ORDER](../PROJECT-ORDER.md) first: prioritize playable P1/P2/P3 progress, use at most two independent project branches, and preserve this document's prerequisites. This is navigation, not implementation authorization.
<!-- project-order:end -->

# Physics Mod parity program

**Status:** research-stage program, not an implementation-ready plan or an approved design. [Research and feature ledger](../specs/2026-11-28-physics-mod-research.md). No dependency has been approved or selected. No tests or benchmarks have been run. Each phase produces evidence before its successor; the complete ledger, not a first slice, defines release.

**Goal:** optional, offline-first Physics Mod feature parity across the pinned Lite/Pro references, with multiplayer and safe enable/disable.

**Working architecture:** separate cosmetic event-driven effects from any authoritative mechanics proven necessary. Existing local host owns world changes; browser clients own local visual effects. Scope of gameplay-changing gravity and collapse remains a pending product decision and source observation.

## Phase P0: Establish immutable references and scope

- [ ] Freeze exact creator builds, MC versions, loaders, hashes, license/asset treatment and reference environments; 1.19.2 and current Pro must remain distinct. Gather all menus, release notes and configuration keys. Record differences and list every feature variant, trigger and setting in the PM ledger.
- [ ] Capture controlled scenes with setup, time, seed where possible, configuration and outcome: destruction, death, items, environment, weather, cloth and settings. Repeat scenarios for reference uncertainty. Confirm collapse and gravity authority explicitly, including remote-server behavior. Unavailable Pro observations remain blocked, not passed.
- [ ] Define a supported-browser/device matrix and baseline performance measurements. Record independent tolerance method for visual, behavioral and numeric outcomes before implementation.

## Phase P1: Integration and backend evaluation

- [ ] Audit `src/appViewer.ts` event ordering and data ownership; measure death snapshot, model/equipment state and old block state. Reconcile existing local break particles in `src/sounds/botSoundSystem.ts` with remote and explosion effects. Define deduplication and missing-cause handling.
- [ ] Evaluate Rapier and Jolt against existing dependencies and actual WASM API. Compare measured representative bodies, constraints, cloth, terrain contacts, memory, support and deployment; pin versions and inspect maintenance and license closure. Seek repository-required approval before adding any dependency.
- [ ] Verify both `src/appViewerLoad.ts` backend modes, worker transport, single-file output, caching and offline startup; exercise GPU/WASM resource cleanup on enable, disable, failed init, world switch and renderer reset. Measure bounded allocation and expose quality reductions to the player.

## Phase P2: Effects and environment

- [ ] Deliver block break/particles, then all PM-01 material and block-model cases; avoid duplicate particle generation and demonstrate break versus non-break events.
- [ ] Deliver PM-02 ragdolls and fracture with every supported entity model, equipment and pose. Exercise duplicate events, entity unloading, skin/resource changes and limit behavior.
- [ ] Deliver PM-03/04 item and particle behavior; preserve authoritative pickup and inventory while testing despawn, merging, collisions, configuration and resource reload.
- [ ] Deliver PM-06/07 ocean and liquids against version-specific scenes: shore, cave, surface, boat, underwater, static/flowing boundaries and transitions. Profile both render paths and ensure fluid presentation cannot silently mutate gameplay.
- [ ] Deliver PM-08/09/12 snow, smoke, fire and weather. Verify tracks, sources, occlusion, distance, time and limits independently.
- [ ] Deliver PM-10/11/13/14 cloth, lines, vines, moving blocks and projectile effects against every reference attachment, supported viewpoint and event type. Verify collisions, seams and lifecycle.

## Phase P3: World mechanics, configuration and release

- [ ] Once the user decides world-changing scope and reference semantics are established, implement PM-05 and actual gravity behavior in the authoritative host as appropriate. Include conservation of blocks/items, chunk boundaries, checkpoint recovery, multiplayer replay protection and effects deduplication. Non-authoritative modes must not be misrepresented as world physics.
- [ ] Inventory and implement PM-15 settings, per-feature toggles, valid ranges and migrations. Add accessibility/performance controls without silently lowering required parity.
- [ ] Exercise PM-16 resource packs, modded content, actual saved worlds, supported browsers/devices, offline cache closure and host/guest sessions. Record measured output and unresolved incompatibilities.
- [ ] Run each feature's frozen independent cases and end-to-end player scenarios, review resulting recordings and reference comparisons, and verify the full ledger has no missing or unknown required cases. Document any unverified versions and do not label a partial set full parity.

## Work packets and concrete verification

These packets are sequencing proposals, not completed implementation tickets. Future executors must turn the observed reference values into explicit interfaces and tests before changing code. `src/parity/` names in earlier plans are proposals, not existing modules.

### P0-A Reference capture and catalog

Own the source ledger and reference fixtures. Enumerate each selectable effect, its exclusions, numeric setting, default, dependent setting and input context for each pinned build. Record the creator's exact version and release provenance, loader, file hash, game version, configuration hash, assets/resource pack and operating environment. Record the reference license and keep restricted inputs and captures in the repository's ignored evidence locations. For each scene provide a reproducible setup, expected event order, camera, elapsed time and minimum repeat count. Include 1.19.2 Pro v153 only after obtaining and hashing the actual build; do not promote release-page names into a sealed artifact identity. Exit: each PM-01–16 row has a version-qualified case list, an explicit unknown list, and a reference for each supported setting. No reference access means blocked, not omitted.

### P1-A Renderer and event ownership

Inspect `src/appViewer.ts`, `src/sounds/botSoundSystem.ts`, `src/appViewerLoad.ts` and the installed renderer's `src/three/modules/blockBreakParticles.ts` and `rendererModuleSystem.ts`. Build a mapping for entity death, local digging completion, block change, explosions, entity removal, chunk unload and reload. Existing block particles already use a 512-entry pool, a 20 Hz step and atlas/biome tint; preserve their behavior while ensuring no duplicate effects. Choose event IDs and semantics only after real remote, local and server traces show which causes are available. Verify local and remote break, failed dig, state-only change, reconnect, resource reload, model/tint parity, block-entity cases, and renderer reset. Both backends need serializable messages, not references to Three.js objects. Exit: traces prove one owned effect per qualifying event and all listeners and GPU allocations return to baseline on unload and toggle.

### P1-B Rigid and soft body candidate gate

Compare locally packaged exact versions of Rapier and Jolt, plus the existing lightweight particle path, on identical fixtures. Explicitly verify APIs exposed by the JavaScript artifacts for collision filtering, compound voxel shapes, joints, soft-body attachment, scene queries, teardown and serialization; upstream native features do not prove JS support. Measure compressed and uncompressed payload, offline initialization, peak and steady memory, startup delay, tick p50/p95/p99, frame p95/p99, supported body counts and event queue pressure. Include desktop, Android and iOS, both backend modes, single-file bundle, worker-unavailable and non-cross-origin-isolated cases. Freeze workloads and acceptance thresholds before running. Compare static block contacts, dynamic bodies, ragdoll joints, rope, cloth, chunk unload and long-running memory. Repository rules require explicit approval of any newly introduced dependency; this packet produces an evidence-based request, not an installation.

### P2-A Block and entity visual slices

For block debris cover every reference mode, opaque/transparent blocks, partial shapes, tint, animated texture and configured lifetime. Exercise mining, explosion, server updates and content replacements; preserve authoritative drops, count and timing. For entity death capture model, pose, animation time, equipment, skin, hurt/visual metadata and local transform before `entityDead` deletes it. Verify each vanilla family and intended modded model through fall, contact, despawn, unload, death/revive and resource reload. Separate fracture geometry, rigid-body simulation and instanced drawing so a shader or backend limitation cannot silently suppress supported modes. Test allocations and explicit policy for exceeding configured capacity; budget-limited operation is a reported quality setting rather than full fidelity.

### P2-B Environment and soft surfaces

Ocean: compare wave spectrum and phase across time, weather, water bodies, shore, waterfalls, camera above/below water, render distance, wave hitbox setting and interaction with boats/entities. Identify which geometry is display-only and which reference settings affect collision. Liquids: test finite sources, flow transitions, boundaries, waterlogging, particles and unload; compare current and older reference modes independently. Snow: cover block variants, movement tracks, repeated tracks, weather, track lifetime, unloaded chunks and render distances. Cloth/ropes: cover cape, player clothing, banner, leash, fishing line and vines under walking, flight, swimming, rain, teleport and chunk unload, including body attachment and both views. Smoke/fire/weather: cover each documented source, light, density, alpha, terrain occlusion, wind, rain/snow/dust and configurable particle limits. No standalone solver library should be treated as proof of these feature-specific rendering and gameplay semantics.

### P3-A Authority and safety of toggles

Trace existing player physics (`mineflayer/lib/plugins/physics.js`), separate OpenCraft Life gravity (`src/opencraft/life/body.ts`) and local server block authority (`src/opencraft/life/engine.ts`). If actual gameplay gravity or collapse is included, define one authoritative ruleset and adapters for all relevant movement systems; debris-only gravity is not sufficient. For toggling test a world with moving bodies, active collapse and debris, inventory drops, reconnecting guests and pending checkpoint. Stateful changes apply at a validated checkpoint/reload; world data must survive disabling the feature. Test invalid settings, unsupported peers, event replays and save failure; fail clearly rather than silently revert rules or destroy content.

### P4-A Evidence and delivery

Maintain a case-level trace from PM ID to reference build, observed behavior, source evidence, owner, fixture, test result, device/backend and unresolved status. For every accepted case retain logs, deterministic or repeated measurement where appropriate and visual motion evidence. Verify both ordinary remote servers (cosmetic-only behavior unless negotiated) and an explicitly supported authoritative multiplayer mode. Perform the project-wide changed-scope checks and independent review after implementation is actually authorized. The design, thresholds, exact engine and full denominator remain unapproved and cannot be represented as finished implementation.


<!-- project-order:continue -->
> **CONTINUE — P4 — Physics effects and environment**
> Return to [PROJECT-ORDER](../PROJECT-ORDER.md#continue-from-here). Record converted/registered/accepted-in-game counts and evidence; take the next dependency-ready task or independent batch. After complete project acceptance, perform its serialized minor-version checkpoint, then continue to the next ready project. Do not push or treat this handoff as permission to implement.
<!-- project-order:continue-end -->
