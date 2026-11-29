<!-- project-order:start -->
> **PROJECT HANDOFF — P3 — Eureka / Valkyrien Skies ships**
> Read [PROJECT-ORDER](../PROJECT-ORDER.md) first: prioritize playable P1/P2/P3 progress, use at most two independent project branches, and preserve this document's prerequisites. This is navigation, not implementation authorization.
<!-- project-order:end -->

# Eureka and Valkyrien Skies parity program

> **For implementation:** Use the repository's project workflow and the Superpowers writing and execution workflow. Each task carries a failing check, a minimal implementation, and a focused verification before task review.

**Status** Research-stage program. This program specifies feasibility probes and downstream engineering gates. Firm up exact file paths and interfaces after the applicable feasibility gate. Neither a physics engine nor a protocol implementation has been selected. [Research specification](../specs/2026-11-28-eureka-ships-research.md).

**Goal** Make the pinned Create Guns and Boats ship experience optional, offline-first and host-authoritative in the existing browser game, with interactive moving blocks and persistent state.

**Architecture hypothesis** Extend the current local Flying Squid host with a ship-scoped block store, body adapter and transactional operation journal. Publish revisioned render state and peer events through current lifecycle boundaries. Use the pinned Forge build for differential reference.

**Tech stack** TypeScript, Flying Squid/Mineflayer, rsbuild, the existing three.js renderer and current browser storage and test tooling. Reserve any physics-library choice until E1 passes.

## Constraints and acceptance model

- Freeze the Minecraft 1.19.2 Forge pack profile, Eureka 1.5.1-beta.2 and VS2 2.1.2-beta.1 for the first implementation. Preserve the paired dependency/core versions and profile hashes in fixture manifests. Modern comparison profiles have their own expectations.
- Use a project-local `.worktrees/` checkout, scoped tests and the repository milestone review. Production code work happens after the authorized feasibility and design gates.
- Keep the installed reference read-only. A disposable clone may hold saves, effective-config variants and instrumentation. For JAR assets, use the existing modpipe workflow and separate porter/judge. Prevent unresolved-rights binaries, renders or mod assets from entering tracked files or distributable builds.
- Keep a coverage ledger keyed by feature ID, pack version, variant/config branch and fixture ID. A row records source, runtime observation or explicit unknown, expected state/metrics, actual result, environment, and artifact digest. Exact checks require a complete, equal match; conformance checks are evaluated at predeclared metrics and tolerances. An uncaptured case remains open. Code-visible possibilities and preserved upstream quirks require separate status from proposed browser safeguards.
- The client can restart and open the local world with network disabled after provisioning required rights-cleared assets. Test normal packaged and supported single-file/worker-fallback paths. Browser host/guest multiplayer is part of the outcome. Original Forge protocol compatibility is a separately measured adapter.
- No new dependency lands before maintainership, release activity, license, asset/binary risk, alternatives and benchmark evidence are reviewed per repository rules.

## Review focus

1. A crash, quota loss, or conflicting autosave after the source block is removed must not destroy or duplicate inventory or world blocks. Covered by E1.2 and E2.2.
2. A player walking on a ship remains unmounted. Static client collision and missed ticks must not accumulate invisible carry or send the player out of a loaded area. Covered by E1.3 and E2.4.
3. A guest can arrive during an assembly or disassembly. A late delta or stale placement must not duplicate a ship or write into a reused ID. Covered by E3.8.
4. The same config and source label can refer to different ship behavior when a base or add-on version changes. Covered by E0.1, E0.3 and E3.9.
5. Optional mode changes, unknown imported fields and a failed physics job must leave unrelated world state accessible and ship state recoverable. Covered by E1.4, E3.7 and E4.2.

## Candidate work surfaces and contracts

| Owner | Existing touchpoint | Proposed result |
|---|---|---|
| Session and content | `src/createLocalServer.ts`, `src/opencraft/register.ts`, runtime registry and game data | One session-owned ship authority with profile digest, manifest, configuration and explicit shutdown. |
| Physical state | `src/opencraft/life/engine.ts`, `src/opencraft/life/body.ts`, `src/opencraft/vehicles/garage.ts` | Ship-scoped state and isolated tick integration. Body backend consumes immutable or revisioned terrain/force inputs, then provides contact and pose results. |
| Selection and movement | `src/controls.ts`, `src/mineflayer/plugins/mouse.ts`, `src/mineflayer/playerState.ts`, `src/mountedPlayerState.ts` | Route gestures to authenticated host requests and render read-only state while sharing the complete frame semantics. |
| Rendering | `src/appViewer.ts`, `src/customChannels.ts`, `minecraft-renderer` interfaces | Ship-local sections with explicit timelines, placement/damage bounds, models, materials and independent disposal. |
| Persistence | `src/flyingSquidUtils.ts`, `src/loadSave.ts`, `src/browserfs.ts` | Revisioned journal with relocation preview, durable commit, rollback/replay and validated load. |
| Connectivity | `src/index.ts`, `src/localServerMultiplayer.ts`, `src/serviceWorker.ts` | Local and guest entry points, shared state handshake, offline assets, clean teardown and explicit support matrix. |

Probe the following contract before freezing TypeScript signatures. A target includes dimension plus either world location or ship ID, ship revision and local block position. Directions/normals and points have distinct transformation semantics. A pose includes dimension, stable ship ID, position, center of mass in local space, orientation, linear/angular velocity, tick and revision. A mutation includes operation ID, preconditions on both storage revisions, complete old/new snapshots or recoverable reference, and a single published commit. Driving input includes ship and seat/control lease identity, sequence, forward/left/vertical axes and buttons, and is accepted by the host only while the lease is current. Keep simulation and entity movement in authoritative time. Client interpolation may read published history and discard stale work.

## E0 — Establish the release inventory and oracles

### E0.1 Pin the exact installed content

- [ ] Recompute SHA-256 for both JARs and confirm baseline IDs from Forge metadata and startup logs on a clone. Record archive layout, resource digests, embedded dependencies, checksum, source branch/SHA candidate, and unresolved build correspondence.
- [ ] Compare the Eureka release against `3c344962b7e1fb61bada9d41a5ca7df9df9f3921` and VS2 against `cb72d0f763fe0877176f58c901931079384b6f52`. Sample behavior signatures and runtime registrations, and keep binary as execution oracle.
- [ ] Freeze denominators for all 29 Eureka block items, blockstates/model variants, 31 recipes, 29 loot tables, six recipe unlock entries, seven tags, ten locales, GUI/wheel/retro resources, two block entities and two menus. Index exact effective VS mass rules, entity handlers, permissions, commands, test registrations, and config overrides. Disposition every unmatched resource or registry entry.
- [ ] Record installed Create 0.5.1.h, Clockwork, Big Cannons, storage compatibility and selected boat/vehicle mods with observed activation and effective pack configurations. For each source-only candidate adapter, require an activation or live behavior check.

### E0.2 Capture reproducible Java reference runs

- [ ] Create repeatable, disposable fixtures from the matrix below. Record precise block coordinates/state, containers, geometry, seed, dimension, clock/tick alignment, starting pose, commands/inputs, and config hashes. Capture pinned minimal dependencies and fuller pack for integration cases.
- [ ] Measure motion with synchronized server tick and available physics tick, phase/action event, transform, applied force/impulse where visible, contact, block state, block-entity/inventory digests, load transitions, and optional synchronized video. Save source before/after snapshots and record absent metrics. Keep restricted evidence in approved ignored locations.
- [ ] Execute at least three repeats for the controlled numerical scenarios to identify measurement noise and scheduling variance. Increase repeat count when the measurement cannot distinguish candidate behavior. Record exact independent seed set for balloon randomness and parametric fixtures. Agree on per-scenario windows, units, comparator, platform profile, and thresholds before evaluating a browser backend.

### E0.3 Resolve source, version and rights exposure

- [ ] Verify module license and notices for Eureka, VS2 wrapper, compiled API/core, Krunch, nested/shaded code, and every asset included in a proposed distribution. Address pinned VS2 repo LGPL versus JAR Apache metadata with evidence at the exact artifact level. Identify the allowed way to acquire or compare reference dependencies.
- [ ] Index 1.19.2 maintenance and 1.20.1 branch behavior as separate profiles. Track passive balloons/floaters, tag blacklist, water overlap, speed limits, forced disassembly, seat behavior, config layer and packet differences per version.
- [ ] Close E0 only when each downstream task has an input row or a named gap with next evidence. Closed Krunch source remains an implementation risk. Published numerical equivalence remains open until comparison.

## E1 — Feasibility gates

### E1.1 Registry and world address probe

- [ ] Trace Flying Squid registration, section palette/protocol encoding and persistence using a small original or fixture-only test block with multiple states and one inventory-bearing block entity.
- [ ] Demonstrate in-browser placement, round-trip id/state, mining, moving to ship storage and retrieving it after restart without network. Prove that a ship cell never aliases a world cell at the same integer tuple and that dimensions isolate identical coordinates.
- [ ] Record changes needed in the existing game-data/protocol/renderer registry. If the current host requires replacement, capture unsupported operation, measured cost and migration impact before choosing an alternative.

### E1.2 Durable relocation probe

- [ ] Demonstrate staged transfer of a known chunk-crossing fixture holding a chest, loot table and block ticks. Preflight touched chunks, bounds, operation IDs and world/ship revisions while the source remains accessible.
- [ ] Force failure both before and after journal write, source mutation, destination mutation, publication and checkpoint flush. At recovery, assert a single valid owner for each block and uniquely marked item. Hold one checkpoint open while a second operation retries and test stale revisions.
- [ ] Compare current writable-world and read-only ZIP behavior, quota failures and missing expected chunk files. The probe passes with deterministic replay or rollback and no duplicate or lost tile state.

### E1.3 Physics and frame probe

- [ ] Define sample fixture shapes, mass provider resolution and explicit frame conversion. Assert point, vector, normal and quaternion round trip, 90° facing mapping, independent render/simulation timestamps, and `v+ω×r` on sampled contact points.
- [ ] Benchmark the existing implementation base and approved candidate backends with a compound 45° hull, shore/body contacts, moving body on body, partial immersion, high-speed crossing, ballast mass shift, moving entity step and an unloaded terrain transition. Measure broadphase/physics time, worker queue lag, terrain rebuild and memory separately.
- [ ] Drive an ordinary unmounted player through the existing Mineflayer path on a translating and a rolling deck. Compare authoritative movement, predicted movement, carry, jump and correction under packet delay and capped catch-up. Demonstrate both stationary and rotated world contact. Reject candidates that satisfy body-only tests while walking contacts remain unstable.
- [ ] Determine solver and world units, fixed tick scheme, settings and limits based on E0.2. Separate numerical limits from gameplay requirements. Compare substitutes by observed error and device cost. Check WASM/worker asset startup and permissions before requesting adoption.

### E1.4 Worker and optional lifecycle

- [ ] Verify a cold network-disabled app startup after provisioning, with and without a worker path where supported. Measure cache and package size delta, browser memory, active timers and off-thread geometry.
- [ ] Inject a ship-step error during a running world. Confirm Life and unrelated systems continue, ship input receives a coherent result, and journal recovery still works. Repeat world switch and toggle to detect stale subscriptions, meshes, bodies, audio and leased storage.
- [ ] Freeze the design only after E1.1–E1.4 report results, known differences, file/interfaces to use, approved dependencies, expected nonfunctional budgets and any product decision needed for unmaintained or proprietary references.

## E2 — Vertical slice through the existing game

### E2.1 Session, frames and storage

- [ ] Create one opted-in local world through the ordinary menu. Provision its resolved content locally, open a test helm from survival/creative, expose staged world/ship transactions through the approved host extension, and publish a coherent default snapshot. Verify a legacy world opens with its expected registry and local controls.
- [ ] Write and run focused tests for `same coordinates, different frames`, `normal independent of translation`, `stale operation rejected` and `unload invalidates deferred results`. Fail on the missing feature, then implement only the frame/ownership contract from E1.

### E2.2 Transfer and restart

- [ ] Assemble one helm and a nine-block hull with a locked or loot-bearing inventory and an adjacent excluded block spanning two chunks. On either side of the commit its total blocks and test item stacks are identical. Test retries during an injected interruption and a stale source revision.
- [ ] Disassemble at a quarter-turn near a chunk border. Verify sections and transformed directional state, NBT/inventory, scheduled updates, excluded blocks and light at old/new locations. Attempt again with an occupied target, then assert the approved preflight policy leaves storage coherent. Restart before and after publication.

### E2.3 Moving rendering and picking

- [ ] Give the renderer explicit revisioned ship state through its world state interface. Create section geometry in ship-local space and render under a camera-relative pose. Test visibility, remeshing, dimension change, world disposal, old results after unload, and per-frame dirty work in both renderer modes.
- [ ] Validate matching ship hit face and placement under 0°, 45°, and 90° yaw, selection and damage overlays, transformed dynamic light, and shared atlas management. A ship passing through the same screen pixel as terrain must edit the host-resolved nearest target once.
- [ ] Capture the served build through the normal entry point, with wheel rendering and an interacting block entity visible while moving. Compare live observations with E0.2 fixture. This is evidence of architecture and individual behaviors.

### E2.4 Mount, drive, walk and collide

- [ ] Mount from an ordinary right-click, drive via mapped intent, turn, move through a collision, dismount and walk on the still-moving deck. Record authoritative and predicted position, platform velocity, correction path, input state and camera. A walking player remains unmounted throughout.
- [ ] Test a jump from a rotating deck, missing seat target, removed helm while controlled, long frame gap and packet delay. Assert one inherited impulse, coherent position and no stuck controls or duplicate move. Compare stationary and vanilla vehicle regression fixtures.
- [ ] End-to-end smoke sequence uses the existing menu with network disabled after provisioning. Build, assemble, steer, interact, stop, disassemble, quit, restart, and confirm total inventory and terrain state. E3 remains open even after this gate passes.

## E3 — Close feature slices

| Task | Coverage and inputs | Review criterion |
|---|---|---|
| E3.1 Content and progression | EU-01. Use E0.1 and modpipe-approved package inputs. Register all variants, item/loot/recipe/advancement tags, creative tab and localization. Map per-state collision and render models including the wheel and retro appearance. | Machine-diff IDs, recipe results and tag sets. Exercise all orientations, light states and control of resource updates. Each resource/registry count reconciles with evidence. |
| E3.2 Full helm and selection | EU-02, EU-03. Cover all shipped helms, configuration, cursor and menu intents, assembly blacklist and count error, edge/corner traversal, active rails or multiblocks, quarter turns and alignment timeout by profile, overlapping destinations and operation preconditions. | Exact source selection/transaction and safe browser outcome both recorded in oracle rows. No unexplained or stale container actions. |
| E3.3 Steering and mounting | EU-04. Implement operator seat, key binding and signed impulses, direction, inertia/mass smoothing, cruise, stopped/active steering, banks, alignment, transitions and deliberately versioned behavior. | Execute rate and sign sweeps across all headings, hull lengths and input devices. Add active/second/removed seat, menu and dismount tests. Verify actionbar and camera against trace/video. |
| E3.4 Marine/air and physical blocks | EU-05, EU-06, EU-08. Connect effective mass/drag, floaters, lift clamp, projectile/landing, ballast and anchors to approved physics and redstone hooks. | Bench waterlines, hover and ascent/descent by mass, 0–15 signal sweeps, anchor release/static state and same-variant pop distributions. Preserve measured live add/remove effects through reload. |
| E3.5 Engine and automation | EU-07. Integrate GUI, signed host actions, furnace fuel rule, carryover and remainder, hoppers, heat, emitted light/sound/particles, persisted fields and controller power. | Tick-trace fuel ramp and cooldown, compare multiple engines and redstone config branches, open inventory during motion, and recreate exact saved burn state across restart. |
| E3.6 Moving world and effects | EU-09, EU-10, EU-11. Tick containers/fluids/redstone/entities in local sections, handle joint AABBs and frame transitions, render particles/audio and lighting, attach passenger and loose entities, and validate tools, explosions, AI and projectiles. | Capture interactions across frames while rolling, colliding, unloading and rebuilding. Every operation has exactly one inventory/world mutation. Capture friction, contacts and displacement where dynamics are involved. |
| E3.7 Save, migration and ownership | EU-12, EU-16. Save stable IDs/poses, revisions, inventories and scheduler state. Close supported browser schema migration versions. Run Java import fixture only after legacy decoder/claims evidence. Include command/selector permissions, dimension and portal behavior, and explicit scope for dev registrations. | Restore full state after lost writes and process exit at phase boundaries. Missing feature/profile and rejected save remain recoverable. User-facing errors identify exact missing component. |
| E3.8 Real multiplayer | EU-13. Add host/guest handshake, input lease validation, acknowledged actions, ordered snapshot/delta, chunk announcement, lease transfer/revoke, reconnect and state correction. | Two separate actual browser peers at minimum, under delayed, duplicated and reordered delivery, guest joining at each transaction phase, stale aim and mounted disconnect. Establish a locally usable transport and scope external Forge separately. |
| E3.9 Cross-module fixtures | EU-14. Compare pinned Create machinery, contraption/actor transforms, passengers, weapons, boat/vehicle interactions, Clockwork, Sophisticated Storage and optional web effects. | Build compatible fixtures in enabled and disabled profiles. Report dependency plans for unimplemented modules with objective gates to close them. Confirm render, physics and authoritative state together per fixture. |
| E3.10 Settings and limits | EU-15. Finish config identity, effective defaults/overrides, world scope, binding parity, messages, browser fallbacks, batching/budgets and isolation. | Exercise every branch with fixture or record why it is inaccessible. Import/load preserves opaque fields and unknown config identity. Repeat sessions on target browsers, with offline assets and resource cleanup measured. |

## Reference acceptance matrix

Each group derives exact directions, layouts, starting tick, seeds and scale from the E0.2 manifests. These are fixture designs, not completed observations.

| Fixture | Reference and candidate operation | Measurements |
|---|---|---|
| EU-R01 Registration | All 29 block items at their applicable state variants. Craft all 31 recipes, validate unlocks/loot, locale selection, default and retro pack. | Registry, output item and count, precise container slots, state ID, image/view parity and rendered effects. |
| EU-R02 Connectivity and cap | Place one face-only component, one edge-only, one corner-only, one disconnected, and one blacklisted bridge. Run both diagonal settings. Use a low configured max with N−1/N/N+1 allowed blocks, then verify zero unlimited and the native configured cap. | Accepted cell set, no excluded block transferred, failure and actionbar evidence, world/ship digest and captured config. |
| EU-R03 Relocation and orientation | Carry pre-marked container, hopper, observer and multipart states through four yaw quadrants and disassemble under negative X/Z and across a section boundary. Compare empty, occupied and unloaded target. | NBT/state equality with expected coordinate rewrite, facing/shape, chunk updates, light, scheduled changes, no duplicate inventory. |
| EU-R04 Mount and cruise | Same hull with first and second helms, a lower stair, upper stair or air at the seat cell, four facings, opposite keys, cruise press/hold/release, pilot walks away and helm removal. | Seat camera/position, direction, owner transitions, control packets, motion trace, cruise/HUD transitions. |
| EU-R05 Horizontal drive | Identical hull mass and external boundary unless being varied, 0/1/2/3/6 fully heated engines, positive and negative throttle, fuel exhaustion and anchored release. Repeat short/long hull with equal mass. | Heading, acceleration, yaw velocity, banking, radius, time to stop, force budget and exact control timing. |
| EU-R06 Buoyancy and ballast | Partial/full submersion with equal centers and different mass/material, three signal checkpoints plus all 16 state probes, asymmetric ballast, and paired remove-last-helm. | Height, underwater depth, water overlap, center of mass and inertia response, roll/settling and drag. |
| EU-R07 Balloons | Insufficient/near-neutral/surplus lift for same mass, no-input hover, lift/change midair, same/mixed-color neighbors, exact seed series and fall-on. | Ascent, descent, drift, vertical acceleration, dropped items and adjacent pop outcomes. |
| EU-R08 Engine | Fresh and hot engine, all heat stages, fuel changing during refill, coal and lava bucket, powered default and hard pause, saving option, hoppers from every face, save during operation. | Slot and container state per tick, power/heat stages, light, particles/audio, total time and restored burn. |
| EU-R09 Moving deck and contact | Two players, passive mob and dropped stack on rolling hull, climb/step, jump, dismount and projectile from rotating ship, shoreline and second hull collision. | Pose, momentum, ground contacts, prediction, target identity, collision order and world conservation. |
| EU-R10 Failure/migration | Stop app or deny durable writes at every checkpoint stage. Resume supported saves, outdated schema and missing-profile world. Include ship dimension transition and no-network restart. | One owner per cell/item, stable IDs/revisions, surviving opaque data, actionable error, no partial/corrupt registry contamination. |
| EU-R11 Peer lifecycle | Two browser peers, latency/reorder/duplicate shim on real path. Join during transfer, race same menu or cell action, disconnect pilot and then reconnect. | Snapshot order, rejected stale inputs, control lease, byte rate, resync latency and both observers converge to host. |
| EU-R12 Integration | Moving Create actor and inventory, contraption disassembly, launcher/cannon mount, in-game projectile, Clockwork-on hull, storage compatibility, vanilla boat and web effects. | Interaction and rider coordinates, net item counts, contact/effect placement, reference scope differences and latency. |
| EU-R13 Platform/scale | Stock and heavy fixtures with incremental ships, block count, moving entities, terrain changes and restart on agreed desktop and constrained devices. Test both meshing modes and offline asset availability. | p50/p95/p99 frame/worker/tick times, input delay, queue peaks, geometry/body memory, cache size, stale work, setup and teardown. |

## E4 — Integrate and release

- [ ] **E4.1 Evaluate exact and conformant parity.** Execute frozen reference/candidate matrix with matching profiles, seeds, settings and accepted comparators. Archive raw observations and comparison output. Verify version attribution and unaffected vanilla, renderer, vehicles and optional Physics Mod paths.
- [ ] **E4.2 Verify release operation.** Package approved assets and dependencies locally. Restart offline, resume from independent checkpoints, complete standard launch/mount/drive/disassemble workflow and exercise clean detach, toggle, device pressure and peer failures. Repeat long-running scenarios and measure worker leaks/degraded tick budgets.
- [ ] **E4.3 Independent replay and disposition.** Reviewer checks evidence against the original inventory, reruns sampled exact and motion cases independently, audits permissions/conservation and licensing, and reopens unresolved rows. Report the compared fields with each exact result. Any unsupported feature behavior remains open with next evidence and affects the overall parity claim.

## Verification commands and tooling

Use existing repository commands after verifying the target file paths post-gate. Run scoped unit and integration tests through the existing Vitest scripts or binaries and focused Cypress through the existing configuration. For source verification, use read-only SHA-256/ZIP metadata and installed `javap -private` where needed. For real assets, follow the modpipe job lifecycle, independent rerun and binary rights rules. Store behavior traces and captures under approved ignored paths. A new instrumentation tool, runtime, solver or packaged dependency must carry its own approval and provenance. The E1 decision includes exact per-platform commands for any newly adopted tooling.

No implementation, Java reference workload, physics benchmark, or live multiplayer test has been executed for this document.


<!-- project-order:continue -->
> **CONTINUE — P3 — Eureka / Valkyrien Skies ships**
> Return to [PROJECT-ORDER](../PROJECT-ORDER.md#continue-from-here). Record converted/registered/accepted-in-game counts and evidence; take the next dependency-ready task or independent batch. After complete project acceptance, perform its serialized minor-version checkpoint, then continue to the next ready project. Do not push or treat this handoff as permission to implement.
<!-- project-order:continue-end -->
