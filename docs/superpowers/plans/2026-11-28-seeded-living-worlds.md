# Seeded Living Worlds Implementation Plan

> **START / PROJECT ORDER:** Seeded-world milestones; ecology-program W IDs are separate project IDs. Consult `docs/superpowers/PROJECT-ORDER.md` on the project-order planning branch until integrated, and the [research index](../research/2026-11-28-seeded-living-worlds/README.md). Authorization remains research/planning and local documentation integration only; no product implementation or publication.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Current authorization: research, brainstorming, specification, planning and review only. Do not execute the implementation tasks.** The user explicitly prohibited writing code. All file changes below are future proposals; no implementation or test code is supplied here.

**Goal:** Deliver versioned, repeatable offline worlds with coherent terrain, biome rules, selected living inhabitants and sound, validated against pinned Java references.

**Architecture:** Extend the existing browser generator/local-server/audio seams, preserving existing saved worlds and OpenCraft. Immutable generation/content identity, mutable simulation checkpoints and client presentation remain separate. Exact labels require independent target-version evidence.

**Tech Stack:** Existing TypeScript, React, three.js/minecraft-renderer, rsbuild, Vitest, Playwright, minecraft-worldgen 0.1.7 and Zardoy flying-squid 0.0.139. Exact-version official Java reference tooling is future recon work; no additional framework/CLI/dependency is approved.

**Spec:** [2026-11-28-seeded-living-worlds-design.md](../specs/2026-11-28-seeded-living-worlds-design.md).

## Global constraints

- First target: Java 1.21.4 Overworld; it is a target to prove, not an existing verified capability.
- First eight biomes: plains, forest, desert, snowy plains, swamp, ocean, lush caves and pale garden.
- Seed: signed 64-bit, canonical decimal string at boundaries; never round through JavaScript Number.
- Proposed X/Z bounds: [-29,999,984, +29,999,984); exact 1.21.4 border behavior requires reference confirmation. Overworld minimum Y -64, height 384, maximum stored Y 319. Other dimensions use their own declared storage/logical bounds.
- Existing Classic/OpenCraft/noise saves retain their generators, seed meaning and saved terrain.
- Offline local play is the primary delivery target. A Java server is not a mandatory new local launch requirement.
- One simulation authority per world. The local server owns gameplay; generation workers only calculate candidate chunks.
- Local play pauses on deliberate game pause/document suspension and resumes without wall-clock absence catch-up. Multiplayer host time remains authoritative.
- Proposed W2 budgets: desktop active-play p95 frame time <=33.3 ms; authoritative tick work p95 <=50 ms at the sealed workload. These are goals, not measurements.
- Modpack bytes pass exclusively through modpipe; source installs remain read-only; rights and capability gates are independent.
- No new framework/CLI/dependency is approved here. New tools require name, maintainer, maintenance activity and reason existing dependencies do not suffice.
- All worktrees remain under the primary project's .worktrees directory. Tasks merge into the milestone/feature branch; milestone-bouncer accept is required before project merge.
- Use scoped checks during tasks. No whole-repository suites as a task default. Never edit installed node_modules as a durable implementation.

## Review focus

1. Selected protocol differs from algorithm or cached content version: reject exact generation before opening/mutating the world. Tasks 1–3 own the tests.
2. Global datapack changes or legacy saves reopen under different terrain: retain original world identity and existing chunks; report missing dependencies. Task 2 owns the tests.
3. Wide/negative coordinates, worker interleaving, stale results and neighbor writes mix worlds or erase edits: keep keys collision-free and publication transactional. Task 4 owns the tests.
4. Chunk reload/reconnect repeats initial mobs, loot, POI ownership or effects: persist once-only state and distinguish simulation events from client playback. Tasks 5–8 own the tests.
5. Unsupported codecs/species/audio, unavailable assets or a failed device run are counted as parity: keep explicit axis-level status and sealed denominators. Tasks 1, 3, 5, 7 and 8 own the tests.

## Prerequisites and file ownership

The initial inspected code baseline is main commit `fdd0d9266ae23a5cf7b42dda1575226e49f78246`. This documentation branch derives from an older research feature branch. During final recon primary main advanced to `b6494ea56e3b48078b02cf6f74dbf142542a122c` with dimension and save/storage fixes, including `src/storageWrites.ts`, `src/flyingSquidUtils.ts` and adjacent tests/patches. Reuse and reconcile those existing seams; do not implement a duplicate save layer or assume the earlier persistence state remains current. File-level storage completion does not by itself certify atomic multi-resource simulation checkpoints. Inspect the actual then-current tree and project workflow before implementation; this research has not executed or reviewed the concurrent fixes as a milestone.

Reuse the existing shared simulation program's authority/dimension/version contracts if implemented; they are not assumed to exist today. This plan refines S7, not a replacement for its entire surrounding program. One owner controls world identity and dimension contracts; one controls local server lifecycle; one controls audio. Serialize changes to `src/createLocalServer.ts`, `src/opencraft/register.ts` and the world-creation UI. Parallel implementation is an optional future execution choice, not authorization from this document.

Proposed cohesive file groups:

| Group | Future files | Responsibility |
|---|---|---|
| Reference evidence | `scripts/worldResearch/`, `docs/superpowers/research/.../reference-lock.json`, ignored `.tmp/world-reference/` | Authorized acquisition, artifact verification, reference plans/observations; restricted raw files ignored |
| World identity | `src/worldgen/profile.ts`, `seed.ts`, `worldDescriptor.ts`, adjacent tests | Profile capabilities, shared parser, immutable identity and save compatibility |
| Generation admission | `src/worldgen/contentLock.ts`, `generationSession.ts`, adjacent tests | Ordered content identities, generator selection, lifecycle and publication gates |
| Simulation adapter | `src/parity/simulation/worldGeneration.ts`, `creatureScheduler.ts`, `livingWorld.ts`, adjacent tests | Existing-program S7 seams, spawn reasons, clock/state authority and lifecycle |
| Presentation | `src/sounds/environmentAudio.ts`, adjacent tests; existing sound-map/music seams | Biome/block audio policy through current playback engine |
| Later subsystems | Separate W3–W6 subplans | Structure/POI closure, world processes, dimensions and pack-specific content; expand only after reference discovery |

These paths are proposals, not files created in this task. If an existing contract already owns the responsibility, extend it instead of creating the named duplicate.

## W0 — Establish truthful identity and feasibility

### Task 1: Lock the reference profile and capability denominator

**Files:** Future `scripts/worldResearch/referenceLock.ts`, `referenceLock.test.ts`, `docs/superpowers/research/2026-11-28-seeded-living-worlds/reference-lock.json`, `capabilities.json`. Raw binaries/worlds/traces go only in ignored `.tmp/world-reference/`; use repository-prescribed ignored locations for modpack evidence.

**Interfaces:** Consumes the source catalog/profile target. Produces a reference lock with artifact version, official metadata URL, published digest, SHA-256, generator/data/build identities, ordered packs/configs, probe method, corpus histories and per-axis capability rows. Capability outcomes are unsupported, unverified, failed or verified; implementation cannot promote itself without independent evidence.

- [ ] Define and test the lock reader against wrong-version cached bytes, bad digest, missing source version, reordered content, unknown rule/codec and absent fixture. Assert rejection, not silent defaults.
- [ ] Implement the smallest bounded reference acquisition/probe path using existing installed tooling and an available appropriate Java runtime. The existing `e2e/minecraft-server.mjs` starts flying-squid and is not a vanilla oracle. If new tools are required, record their vetting request before installation.
- [ ] Probe target-version seed parsing and version identity directly; capture generated state before unrelated random/fluid ticks, or record those ticks explicitly. If instrumentation changes generation, the result is not a valid vanilla fixture.
- [ ] Freeze the initial independent seed/coordinate/request-history corpus and all expected comparisons. Minimum seeds cover zero, signed boundaries, a positive and negative value beyond 2^53, an ordinary text seed and blank-input resolution. Add rare-biome/structure cases by recorded Java discovery. Test negative borders, vertical biomes and wide coordinate collisions.
- [ ] Use all 65 source-linked biome declarations in `biome-research.json` as the declarative inventory; expand the coverage ledger into relevant entity/block/structure reaction, weather, loot, effect and action-animation cases. Fetch full weights/groups/graphs from the pinned declarations when needed; the summary is not the complete datapack. Preserve unverified runtime rows and source-version distinctions.
- [ ] Run only the new scoped reference-lock tests using the repository's installed Vitest/tsx binaries with a bounded config for scripts, plus replay the actual Java acquisition/probe scenario. Record commands/output, hashes and unresolved requirements. Expected: invalid evidence rejected; valid locked fixtures independently reproducible.
- [ ] Review and commit the reference tooling/metadata as one task after future execution is authorized. Do not commit source binaries or asset output.

**Stop gate:** If a target Java implementation or authorized reproducible oracle cannot be obtained, keep exact axes unverified. Continue only with explicitly labeled compatibility/creative research; present a revised parity proposal before changing the 1.21.4 target.

### Task 2: Share seed parsing and persist world identity

**Files:** Future `src/worldgen/seed.ts`, `seed.test.ts`, `profile.ts`, `worldDescriptor.ts`, `worldDescriptor.test.ts`; modify `src/react/CreateWorld.tsx`, `CreateWorldProvider.tsx`, `src/loadSave.ts` and the actual local-server save seam selected during recon. Preserve `src/opencraft/register.ts` migrations and its existing regression tests.

**Interfaces:** `parseSeedInput` consumes raw text plus a profile and returns either “choose random once” or a canonical signed-long string with parse reason. `createWorldDescriptor` consumes resolved seed/profile/content lock and returns immutable versioned identity. `readWorldDescriptor` consumes save data and returns a known descriptor or legacy-unverified identity without changing seed meaning. `assertWorldContent` compares actual required content to the descriptor before new generation.

- [ ] Write failing oracle-driven cases for signed-long extrema, overflow, plus sign, surrounding ASCII whitespace, blank text, NBSP, Unicode digits and surrogate pairs. Assertions come from Task 1's actual 1.21.4 probe, not assumptions borrowed from 1.21.1.
- [ ] Add round-trip and migration cases for high/low NBT words, saved typed zero, older random seeds, Classic and OpenCraft worlds, noise saved as default, and a seed above 2^53. Assert terrain hashes and generator selection remain unchanged on reopen.
- [ ] Test interrupted transactions and storage quota exhaustion. Assert the last committed descriptor/world revision remains usable and the failed write is reported rather than silently discarding player changes.
- [ ] Implement one parser used by UI preview and server creation; resolve random once. Persist descriptor through the existing save path. Keep legacy parser/generator interpretation for existing worlds.
- [ ] Make each world resolve its own ordered pack hashes. Test changing the global extra pack, extension pack absence, edited source pack, reordered packs, interrupted save and missing content. Assert no new mismatched chunk is published and no old terrain is regenerated or deleted.
- [ ] Run the new seed/descriptor tests and affected existing `opencraft/register.test.ts`, `opencraft/worldgen/classic.test.ts` with scoped Vitest filters. Test Create World → close → reopen through the real browser UI.
- [ ] Review/commit this behavior-preserving identity slice. Expected: identical preview/resolved seed, stable saved identity, explicit content mismatch and legacy compatibility.

### Task 3: Admit one actual generation profile

**Files:** Future `src/worldgen/contentLock.ts`, `contentLock.test.ts`; extend `src/worldgen/datapack.ts`, build scripts and generator selection in `src/createLocalServer.ts`. If installed-package source needs a durable change, identify its owned upstream source repository first; do not patch node_modules. Generator-side upstream work is separately scoped/reviewed.

**Interfaces:** `loadGenerationProfile` consumes descriptor plus verified content and returns the existing ChunkSource interface, supported canonical block/biome/feature definitions and a capability report. Exact profile loading rejects substitutions and unsupported reachable registry types. Compatibility profile loading records every substitution separately.

- [ ] Build failing tests for 26.3 source data labeled 1.21.4, an existing wrong-version JAR cache, missing expanded climate preset, unresolved feature/tag/template processor and unknown output block. Exact admission must reject each.
- [ ] Implement content hash/version verification and profile selection using current worker/datapack hooks. Preserve source schema adapters; resolve ordered transitive closure and required executable codecs.
- [ ] Compare isolated RNG samples, climate lookups, density probes, base terrain, surface, aquifers, carvers, ordered features and structure output against independent 1.21.4 fixtures. Use canonical names/properties, not raw palette IDs. Classify each axis; fix a bounded discrepancy or record infeasibility.
- [ ] Confirm the selected profile controls simulation plugin registration: the proposed Java profile cannot automatically enable OpenCraft military, habitat tables or creative weather. Existing worlds keep their prior plugin behavior.
- [ ] Run scoped profile/content tests, worker-version regression and actual browser creation. Expected: source identity matches real bytes and all unsupported scope remains visible. A beautiful terrain screenshot does not pass this gate.
- [ ] Review/commit admission separately from any upstream algorithm repair. W0 ends with a feasible profile and truthful capability matrix, or a bounded revised proposal.

## W1 — Coherent terrain, publication and saves

### Task 4: Prove chunk lifecycle and large-coordinate correctness

**Files:** Future `src/worldgen/generationSession.ts`, `generationSession.test.ts`; existing `src/worldgen/workerFactory.ts`, `workerProgress.ts`, `perf.ts` only as required; actual generator source for scheduler fixes after identifying its repository. Connect S7 through `src/parity/simulation/worldGeneration.ts` when that contract is available.

**Interfaces:** `GenerationSession` owns one descriptor/dimension/revision. `requestChunk` consumes signed chunk coordinates and returns the existing ChunkData plus identity/revision/stage metadata. `publishChunk` validates identity, revision, neighborhood completion and saved edits. `close` cancels or ignores outstanding work and frees owned resources. The exact transport follows existing pool interfaces; workers never directly commit live world state.

- [ ] Write failing end-to-end scheduler tests for `(0,65536)` versus `(1,0)`, signed/negative coordinates, separate dimensions and same coordinates across two worlds. Test the actual cache, not only a replacement key helper.
- [ ] Add target-confirmed world-border containment, proposed distant/border teleports, per-dimension height/scale and far-coordinate render/movement precision cases. Assert stable visible block-scale detail, correct chunk addressing and explicit out-of-domain rejection without wrapping.
- [ ] Add failed/late/reordered worker response, cancellation, cache eviction, partial generation save, reopen, neighboring tree/structure writes and player edits during pending generation. Assert one completion/publication, no stale overwrite and no duplicated initial population.
- [ ] Repair coordinate keys at their source and implement session publication gates. Preserve target neighborhood/status dependencies; use recorded histories for decoration. Do not impose a fake arbitrary-order Java guarantee.
- [ ] Compare workers 0, 1 and multiple, fresh and warm caches, and restart under the frozen histories. Base density/biomes must match; decorated histories must meet their separately declared comparators. Check light, block entities and heightmaps as separate outputs.
- [ ] Run scoped lifecycle tests, worker-version/progress regressions and browser journeys across borders, teleport, close/reopen and creation failure. Record actual visual and state evidence.
- [ ] Record startup-to-safe-spawn, generation percentiles, frame/tick timing and memory/worker counts on the sealed desktop and mobile profiles. Preserve low-memory single-worker policy. Test single-file in-process mode separately; responsiveness and full offline content remain separate acceptance axes.
- [ ] Review/commit W1, then invoke milestone-bouncer once for W0–W1 integration before project merge. No milestone acceptance is implied by this plan review.

## W2 — A bounded living and audible world

### Task 5: Add authoritative initial/natural spawning

**Files:** Future `src/parity/simulation/creatureScheduler.ts`, `world-and-creatures.test.ts`; adapt existing `src/opencraft/life/plugin.ts`, `engine.ts`, `view.ts`, `spawning.ts` only at profile-selected seams. Keep custom rules intact for their worlds.

**Interfaces:** `getBiomeAt` consumes dimension and block X/Y/Z and returns actual canonical biome identity. `evaluateSpawn` consumes profile, spawn reason, authoritative tick, relevant loaded world/player/light/fluid/cap state and its simulation RNG, and returns a rejected reason or spawn intent. `commitPopulation` consumes a generated chunk revision and its initial population intents and commits once with the checkpoint.

- [ ] Write failing cases from target traces for initial versus natural population, light/distance/cap boundaries, structure overrides, placement/fluid/collision predicates, peaceful/difficulty rules, unavailable species and world/chunk reload. Assert exact rejection/acceptance reasons and no duplicate initial entities.
- [ ] Implement category scheduling and target predicates from evidence. Preserve weighted group semantics, spawn reason, UUID and persistence flags. Do not renormalize away unsupported species while labeling the result exact.
- [ ] Run scoped creature tests and existing OpenCraft life regressions. Verify selected surface, water and cave cases through the player's entry point, including two clients where the existing host mode is supported.
- [ ] Review/commit with per-species/biome capability rows. Natural populations are stateful; seed-only identical animal counts are not an acceptance criterion.

### Task 6: Implement selected behavior and simulation checkpoints

**Files:** Future `src/parity/simulation/livingWorld.ts`, `livingWorld.test.ts`; adapt existing entity/body/brain/view and persistence seams as discovered. Reuse the existing shared authority/clock contract if implemented.

**Interfaces:** `advanceWorld` consumes authoritative tick inputs and loaded/simulated chunk state; it produces committed state changes and uniquely identified semantic events. `checkpointWorld` stores revision, entities/UUIDs, simulation RNG streams, clocks/weather, population markers, pending queues, active simulation-config epoch/history references and per-instance template revisions together. `restoreWorld` restores rules and state before accepting simulation input. The authority alone admits gameplay epochs at safe ticks under the configuration spec; creation/generation identity stays immutable. Client audio randomness is outside these streams.

- [ ] Define the exact tested actions for cow, sheep, pig, chicken, zombie, skeleton, creeper and one version-appropriate water creature from reference traces: movement/obstacles, reaction/targeting, interactions, damage/death/drops and persistence/despawn where applicable. Unsupported behavior remains named, not inferred from a model rendering.
- [ ] For each selected action, lock its visible animation/pose/effect and audio events, timing and interruptibility using target-version evidence. Inventory procedural Java animation separately from asset clips; use the runtime/animation recon documents and current renderer seams. A generic walking cycle cannot pass attack, hurt, death or species-specific actions.
- [ ] Write failing traces for each declared action, reload mid-action, unload/sleep behavior, host reconnect, pause/suspension/resume and varied render FPS. Assert no second authority, duplicate loot/event, lost persistent entity or wall-clock catch-up.
- [ ] Test authority-only config admission, old/new instance template revisions, world-global scheduler changes, failed epoch save/migration rollback and replay across a config change. Assert immutable generation identity, atomically restored active rules/state and custom fidelity classification where rules were overridden.
- [ ] Implement the bounded behavior adapters and transactional checkpoints. This task explicitly owns authoritative game-age/time-of-day progression, pause/resume, and persisted manual/fixture-driven clear/rain/thunder state with target-profile local precipitation and presentation. It does not use OpenCraft's creative weather driver. Natural weather scheduling, lightning, freezing/accumulation and fire/crop/fluid effects remain W4 and must stay marked unsupported/unverified in W2. Preserve existing Classic/OpenCraft runtime behavior by profile.
- [ ] Test day/night progression, pause/suspension, save/restore of manually selected weather, and the declared local precipitation/presentation states against controlled reference cases. Assert no spontaneous natural weather transition or creative storm is enabled by this W2 slice.
- [ ] Run scoped trace/regression tests and player-visible interaction/save/reopen journeys. Record motion plus authoritative outcomes; a screenshot does not establish combat/pathfinding behavior.
- [ ] Review/commit with explicit limitations for nonselected species and unimplemented goals.

### Task 7: Add biome/block environmental audio policy

**Files:** Future `src/sounds/environmentAudio.ts`, `environmentAudio.test.ts`; modify `botSoundSystem.ts`, `musicSystem.ts`, `soundsMap.ts` and `basicSounds.ts` only where necessary. Reuse resource-pack and underwater support.

**Interfaces:** `updateEnvironmentAudio` consumes profile, listener's dimension/biome/water/weather/sky context and nearby relevant block/entity state, plus client time and semantic events. It issues requests through the existing resolver/playback system. `dispose` cancels timers, pending work, sources and listeners for the world session. Every async completion checks session identity.

- [ ] Write failing selection/lifecycle cases for surface-to-lush-cave and water transitions, Pale Garden block states/music policy, missing event definitions, muted categories, browser gesture unlock, resource-pack change, background/resume and world unload while a sound fetch is pending.
- [ ] Implement versioned loop/additions/mood/music and block-event policy, with source-confirmed timing. Return cancellable playback ownership where the existing API lacks it. Keep event deduplication separate from intentional ambient repetition.
- [ ] Run existing sound-map/water tests plus new scoped policy tests. In the browser, record/listen to the locked scenarios and verify positional attenuation, category controls, fades, no overlapping stale music and no playback after disposal.
- [ ] Test all required audio offline in the intended build mode. Missing assets may degrade playback but remain a failed/unverified audio-parity axis.
- [ ] Review/commit. Unit event selection plus real audible evidence are both required.

### Task 8: Prove the complete eight-biome player journey

**Files:** Future `e2e/seeded-living-worlds.spec.ts`; original tracked scenario descriptions/metadata under `docs/superpowers/research/.../`; raw recordings/worlds under approved ignored evidence paths.

**Interfaces:** Consumes W1 generated worlds, W2 rule capability rows/checkpoints and audio policy. Produces independent scenario results by requirement and axis, with immutable fixture IDs and evidence links.

- [ ] Create through the actual UI using the locked numeric/text seeds; inspect seed/profile display, walk/teleport to the eight independently recorded locations, interact with supported creatures, experience day/night, manually scripted weather presentation and audio, save, close and reopen. Natural weather transitions and gameplay effects are W4 scenarios, not passed by this journey.
- [ ] Exercise edited structure/chunk borders, lost optional sound, missing required datapack, host reconnect and browser suspension. Assert expected safe behavior and preserved state. Keep unverified biome/species behavior visible.
- [ ] Test offline cold-start with required locally packaged content and no successful network fetches. Regular and single-file builds are separate cases; do not imply the latter passes because the former does.
- [ ] Repeat under the sealed desktop and actual mobile presets. Compare state, recorded motion/audio, timing and resource cleanup; record failures honestly rather than dropping cases.
- [ ] Invoke milestone-bouncer once for W2, fixing material findings and running changed-file formatting/lint plus confidence-expanded adjacent tests. Only an accept permits project merge.

## W3–W6 — Program roadmap with separate detailed subplans

These are bounded follow-on research/spec milestones, not executable leaf tasks. The current evidence cannot responsibly prescribe exact AI formulas or every mod rule. Expand each after its reference dossier and predecessor interface are stable; do not dispatch an “implement all Minecraft” task.

| Milestone | Required discovery and files to allocate | Independently reviewable acceptance |
|---|---|---|
| W3a structures/loot | Complete target structure set/templates/processors, terrain adaptation and block-entity/loot semantics; extend existing generator and S7 loot seam | Placement and usable generated content match locked examples; opened containers never reroll or duplicate on reopen |
| W3b settlement runtime | Target POI scanning/reservations, villager schedules/professions/trading/restocking/breeding/threats; allocate focused village modules within shared simulation ownership | Break/replace beds/workstations; observe reassignment, schedules/trades and save/reconnect; source-derived state/event traces pass |
| W4 world processes | Target scheduled/fluid/random ticks, fire/growth, natural weather scheduling/lightning/environmental effects and selected block entities; extend existing authoritative clocks/queues | Correct cross-boundary effects, loaded-chunk behavior, pause/resume, weather timers/effects and persisted queues; no frame-dependent simulation |
| W5 dimensions/ecology closure | Per-dimension bounds/environment/generation/biomes; portals and remaining species/behaviors/audio | Nether/End generation, portal mapping, environment, persistence and remaining capability matrix pass independently |
| W6a creative worlds | Finite recipe schema, original biome/ecology/audio definitions, validation/hash/version/save rules | Same recipe/seed generates same declared world; no hidden network/LLM dependency; original deviations labeled |
| W6b pack-specific worlds | Voltz 1.7.10 and Create Guns and Boats 1.19.2 each: post-registration registries, loader/mod/config locks, modpipe assets and Java behavior dossiers | Each installed profile's selected worldgen/mob/environment cases pass its own oracle; unsupported Java behavior and rights never become soft passes |
| W6c combined browser delivery | Retain the offline program's requirement for Voltz and Create features together. Declare one browser runtime/protocol and a versioned combined feature/content/configuration lock; select one generator per dimension and one admitted/default Overworld recipe. Resolve registry, resource, recipe and rule conflicts explicitly | Both feature sets coexist in one saved browser world with tested cross-family interactions, feature toggles, multiplayer authority and persistence. Separate historical source profiles supply reference evidence; the combined world is original integration, not an exact vanilla Java version or a mixture of incompatible JVM loaders |

## Completion and review boundary

Two requested companion tracks have their own scoped design/roadmap: [world/entity/audio configuration](../specs/2026-11-28-world-configuration-design.md) and [seed explorer CLI/in-game package](../specs/2026-11-28-seed-explorer-package-design.md). Configuration schema/provenance work consumes W0 identity/capabilities; entity/spawn/home/loot controls consume their W2–W4 owners; music controls consume Task 7. Explorer E0 admission consumes W0, then E1 queries consume W1's generator/session contract before CLI or in-game consumers. Detailed downstream leaf plans require those gates and are not ready-to-dispatch implementation instructions today. The source, fixture and environment prerequisites are in [agent readiness](../research/2026-11-28-seeded-living-worlds/agent-readiness.md).

Current deliverable completion means researched design, evidence catalog, staged plan and independent planning review. Product implementation, Java differential tests, browser performance/audio checks, distribution rights and milestone merge acceptance are all future gates. The user explicitly limited this task to recon/research/brainstorming/plan/spec/review sign-off. Do not execute this plan or request implementation-method selection as part of the current handoff.

> **END / HANDOFF:** Return to the project-order index and [research index](../research/2026-11-28-seeded-living-worlds/README.md). Record owner, exact entry document, dependency-ready scope, evidence gaps and next visible acceptance target. Implementation requires its own authorization and gates; only full accepted projects receive a serialized release checkpoint. This documentation makes no version bump or push.
