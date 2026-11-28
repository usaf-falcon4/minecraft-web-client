# Minecraft parity verification and delivery roadmap

## Status and execution boundary

This is the future implementation and test plan. Research consisted of read-only file inspection, metadata/resource inventories, source review and document validation. No game was launched, mod changed, asset imported, game feature implemented, benchmark run or asset tester built.

Confirmed product direction now overrides earlier profile assumptions: extend the same app/launch, support complete local offline gameplay, combine both collections in one world and expose feature-set checkboxes. See the [Superpowers design](../superpowers/specs/2026-11-28-offline-modpack-extension-design.md). Original server and Java-save interchange remain separate future extensions; existing web-world compatibility is the remaining builder-check scope question.

The component dossier covers 163 physical components, including 162 archives and unpacked MCHeli. The dependency catalog covers 233 JAR nodes, including 77 nested occurrences. Those planning counts establish inventory coverage, not verified runtime features. The first execution stages complete the behavioral denominator before any 100% parity claim.

The [execution backlog](EXECUTION_BACKLOG.md) adds task IDs, owner roles, prerequisites and acceptance criteria. The [confidence gates](CONFIDENCE_AND_GATES.md) and [animation and subagent plan](ANIMATION_AND_AGENT_PLAN.md) govern uncertainty, runtime motion, skill selection and bounded assignments. Every component has nine explicit closure steps in the machine-readable backlog; actual object-level tasks expand after reference discovery.

## Future reference capture

Use disposable copies of each exact installed profile and capture source hashes before and after. Keep original worlds, configs, accounts and launcher installations unchanged. Create new reproducible test worlds for observations. Capture client and authoritative-server effective settings separately; global and per-world configs may differ.

For each profile record the selected Forge/game/Java versions, selected JarJar libraries, complete initialized mod list, enabled/disabled modules, active resource/shader packs, effective registries, legacy ID mappings, conditions, tags/ore dictionary, dimensions, recipes and custom recipe handlers, loot, structures, equipment slots, key mappings, commands, network channels, quests, GUI/container types, models/materials and sound events.

Static filenames and locale labels are candidates. Deduplicate aliases, tooltip keys, overwritten resources, generated variants and inactive integrations against this captured runtime. Preserve ownership/provenance even when identical bytes are deduplicated. Resolve the 579 modern and eight legacy overlapping asset/data paths by actual loading and merge behavior. Tags may merge; ordinary resource overrides may select a winner; neither behavior should be assumed globally.

Legacy models, recipe registration, mobs and machines may be constructed in Java and absent from JSON resources. Inspect pinned source where available and capture effective output from code-driven renderers, machine recipes and handlers. If closed-source behavior remains unavailable, retain a requirement with a measurement task rather than inventing an implementation detail.

Create one reference scenario per individual stateful object and every important integration. Each scenario identifies starting state, exact actions/inputs, timing, reference state transitions, outputs, resource deltas, visuals/audio, expected errors and allowed numerical tolerances. Record stochastic behavior separately from deterministic replay.

## Requirement and evidence model

Expand each component row into stable object and behavior IDs. A record must include source profile/version/digest; original ID; registration condition; variants; acquisition; effects/state machine; config controls; model/material/audio references; persistence schema; multiplayer messages; dependency/integration IDs; performance scenario; rights disposition; test IDs; implementation version; and evidence links.

Every coverage dimension has a status: candidate, reference-confirmed, specified, implemented, verified, failed, or blocked. Preserve these independently. A requirement can have verified textures and failed persistence. Every nonapplicable dimension needs an explanation tied to the original behavior. Unmeasured dimensions do not receive a pass.

Freeze the denominator only after reference enumeration and reconciliation. Later discoveries add dated requirements with provenance and trigger affected release-gate reevaluation. Store known gaps and changes with profile releases rather than rewriting history.

## Asset tester specification

Build this only after implementation is authorized. It is an authoring/QA application using the actual web renderer and shared runtime asset loader, not an isolated viewer with different rendering behavior.

The tester must:

1. Import the frozen resource/runtime ledger and present every asset, object, state and variant with source and compiled hashes. Filter by mod, role, state, format, missing dependency, validation failure and review status.
2. Validate archive/path bounds, namespace case, duplicate identifiers, referenced textures/models/materials/sounds, missing parents, dependency cycles, loader types and unsupported formats. Understand version-specific paths and generated/Java-rendered content.
3. Decode textures, alpha, palettes, frame animation and dimensions. Show raw pixels, UV seams, tint/biome/dye rules, connected states, emissive/glint behavior and color-management settings. A file hash proves identity; it does not prove appearance after lighting/material conversion.
4. Render item GUI, held left/right hands, first person, third person, dropped items, blocks at all relevant orientations/states, GUI backgrounds, equipped armor/accessories, player slim/classic skins, legacy skins, 3D second layers and corpses.
5. Load each model format and code-derived geometry with collision and selection overlays, pivots, bounds, transform origins, bones, attachment points and animation event timelines. Exercise MCHeli hulls/rotors/turrets and Create/Clockwork moving assemblies.
6. Exercise material/geometry variants procedurally: every door state/material, dyed machine, chest tier, covered Carpenter block, multipart face, diagonal connection, connected glass, fluid fill and animated mechanism. Render contact sheets, but keep individual failures addressable.
7. Play and inspect sound events, variants, duration, volume/pitch, looping, spatial attenuation and contextual selection. Compare source event semantics as well as waveform availability.
8. Generate a deterministic neutral reference scene plus matched in-world scenes. Lock camera, lighting, seed, weather/time, render distance, UI scale, anti-aliasing and post-processing. Capture reference and candidate frames at the same animation phase.
9. Provide side-by-side, blink, pixel difference, silhouette/alpha mask, landmarks, UV sampling and per-material color checks. Use perceptual metrics only as screening; retain human review for meaningful visual discrepancies.
10. Track render/compile/decode time, geometry count, draw calls, texture/GPU bytes, errors and post-unload allocations. Test failed loads and context loss. Export a requirement-linked report with reproduction data and review status.

Use Blockbench when a model needs inspection or editable recreation. Verify its export through the tester and the running game. A successful Blockbench preview is not acceptance for first-person animation, collision, interaction, replication or persistence.

## Acceptance suites

### A Catalog and acquisition

Compare complete runtime registries and aliases, creative/search visibility, every recipe and machine recipe, ingredient tags, recipe conflicts, outputs/byproducts/container returns, loot/trades, world-generation acquisition, quests and permissions. Include configured-disabled objects and inactive integrations as distinct states. Test invalid ingredients and full/blocked outputs.

For stochastic loot/spawns, compare the actual configured probability rules first, then sample with recorded seed/RNG assumptions and statistical confidence. Do not assert exact drop sequences from a different RNG without proving compatibility.

### B Visuals and sound

Every registered visual state and source resource must map to an expected rendered use or an explained non-runtime role. Verify all player/armor/accessory/corpse skin combinations; machine and decorative colors; vehicle models/liveries; animated controls/rotors; particles; GUIs/icons/fonts; connected/multipart/diagonal states; fluid/gas visuals; and configured lighting/shaders.

Use exact raw-pixel checks for eligible unchanged textures. Freeze color-space/rendering settings before rendered comparisons. Choose per-fixture tolerances from repeat reference captures, document them before candidate results, and review silhouette/animation/semantic failures even when a global similarity score passes. Sound checks cover triggering, selection and attenuation as well as playback.

### C Simulation and conservation

For each machine/network/system compare resource and item deltas, processing time, buffer/overflow rules, power/heat/gas/fluid/stress behavior, input/output sides, upgrades, redstone controls, damage/failure modes and settings. Test graph splits/merges, disconnected ports, full networks, simultaneous use and interrupted work. Inventories, fluids and energy must not duplicate or vanish across transactions and reloads except where the reference intentionally consumes or dissipates them.

Include each nuclear system separately; ICBM/turrets/forcefields; every weapon's load/fire/aim/reload/attachment/ammunition behavior; every Artifacts effect and stacking/removal condition; every mob's AI lifecycle; every food/effect; every enabled Quark/Supplementaries feature; multipart/redstone propagation; and executable OpenComputers programs.

### D Physics and transport

Use fixed-step reference traces for each vehicle/control regime and assembled-body type. Measure motion, mass/inertia, stabilization, buoyancy, propulsion, collision, raycasts, passengers/seats, aiming/recoil, block interaction on moving bodies and assembly/disassembly. Include high velocity, grazing/inside collisions, rotated/translated bodies, chunk/dimension boundaries and save/rejoin while aboard.

Record tolerances per physical observable, such as positional error over a defined maneuver and contact outcome. Do not choose a loose tolerance merely because a replacement physics engine diverges. If exact equivalence cannot be established, report the remaining physics divergence and withhold full parity for affected behaviors.

### E Saves and migrations

Round-trip every item/block/entity/equipment/quest/computer/vehicle state through save, close, reload and export/import. Test chunk unloading, dimension transfer, owner changes, death/recovery, version upgrade, failed upgrade and rollback. Preserve original registry identities and unknown opaque data in disabled-module placeholders.

Separate native web saves from original Java save import. If original worlds are imported, define 1.7.10 IDs/metadata and 1.19.2 block-state/NBT mappings, tile entities, chunks/height/light, dimensions, vehicle/ship data and mod-specific payloads. Keep an original backup and an unmapped-data report. A successful vanilla chunk preview is not proof a modded save migrated correctly.

### F Multiplayer and services

Test local and remote authority with two clients first, then the performance capacities. Exercise late join, reconnect, latency/loss, container races, double firing/reload, shared networks, projectile hits, ship passengers/storage, quest parties, death recovery, permissions and version/config mismatches. Hash authoritative snapshots at checkpoints and compare every client's converged state.

For Simple Voice Chat/Essential/CraftPresence/auth features, test reachable service functions, unavailable/offline behavior and scoped permissions. Original-service compatibility needs its own verified integration evidence. Replacement social or voice functionality cannot pass as original protocol compatibility by appearance alone.

### G Module lifecycle

Test each dependency closure at first install, cold/warm activation, failed activation, update, quiesce, checkpoint, live unload where supported, restart-required unload, reactivation, disable, cache eviction and removal. Include open containers, running jobs, equipped artifacts, airborne vehicles, active computers, in-flight missiles and players in module-owned dimensions.

Required invariants: no state loss; no dangling registry references; no duplicate event handlers; no orphan workers/timers/UI roots; no stale network subscriptions; no continuing hidden simulation; GPU/audio ownership released; and disabled content restored exactly on reactivation. Unsupported unsafe live unload must produce a clear scheduled-restart transition rather than partial removal.

### H Dependency conformance

For every dependency node trace consumers, required/optional side/range/order, selected version and consumed APIs. Test missing/version-conflict/cycle conditions, inactive optional integrations, duplicated embedded versions and consumer behavior after replacement. A dependency is removable from the browser distribution only after the corresponding requirements pass through another service or are proven unused in the frozen reference.

### I Performance and resilience

Run the ten benchmark families and budgets in DEPENDENCIES_AND_PERFORMANCE.md. Keep warmed/cold, strict-visual/reduced-visual and local/remote modes separate. Record raw CPU/GPU/worker/network/memory traces with scene and device manifests. Test interrupted download, quota exhaustion, corrupt assets, worker crash, WebGL context loss, low-memory eviction and tab backgrounding/resume. Failure recovery must preserve saved progress and clear ownership.

## Delivery sequence

### Stage 0 Freeze the reference and close uncertainty

Proposed owner: technical lead with QA/content support. Depends on: this plan and the installed files.

- Confirm the intended target checkout and keep the observed commit as a research anchor.
- Audit required vanilla/server/registry/render/save capabilities against actual host source before architecture commitment; closing gaps later does not justify discovering them late.
- Snapshot exact source versions, manifests, platform/runtime dependencies, configs and resource/shader activation in disposable reference copies.
- Run complete runtime enumeration and reconcile all static candidates, overlapping paths, missing namespaces and conditional integrations.
- Resolve the active quest database, unreachable entries, installed versus source metadata version differences, and actual selected Flywheel/Create Dragon Lib/MixinExtras versions.
- Apply the confirmed offline/combined requirements; treat original Forge-server and original Java-save interoperability as separate future extensions, and settle existing web-world/version migration scope.
- Classify rights at file/component level and identify unavailable server-side customizations or remote cosmetic/service catalogs.
- Freeze requirement IDs, baseline hardware, scenario fixtures, correctness tolerances and capacity definitions.

Exit: reproducible reference profiles; complete runtime denominators; explicit unresolved/blocked items; no silent omissions. Do not start bulk conversion while the reference remains ambiguous.

### Stage 1 Prove the difficult capability boundaries

Proposed owner: engine/physics/network engineers. Depends on: Stage 0 fixtures.

- Prove a moving block body with collision, passengers, buoyancy and transformed interactions against reference traces.
- Prove authoritative custom block/entity/container registration and a profile-qualified ID map.
- Prove an executable OpenComputers Lua program with a persistent disk and component callback.
- Prove a bounded large explosion and a projectile crossing a moving-body boundary without state loss.
- Prove lossless checkpoint/deactivate/reactivate for one stateful module.
- Test native/WASM/server physics options and the external voice/service interoperability path.
- Prove a thin end-to-end slice: one machine/transfer, real UI, save/reload, two clients and checkpoint/disable/reactivation.
- Probe representative animation families: aim/reload interruption, mob blend/attack, machine movement, rotor/turret and seated passenger transforms.

Exit: measured feasible approaches and known limitations for physics, executable computers, module state and networking. Failed feasibility changes the architecture or release commitment before mass content work.

### Stage 2 Build the package and capability foundation

Proposed owner: runtime/platform engineers. Depends on: Stage 1.

- Extend existing client mods with manifests, dependency resolution, stable services, config schemas, side separation, digests and diagnostics.
- Add transactional registration, content namespaces/aliases, profile locks and ownership handles.
- Add authoritative simulation modules shared by local and remote hosting, versioned messages and ruleset negotiation.
- Add persistence/migrations, unknown-content retention, backups and safe restart policies.
- Add deterministic asset layering, streaming bundles, cache budgets, cancellation and progress UI.
- Freeze animation rig/state/event/clock/attachment ownership contracts before parallel content authoring.

Exit: dependency and lifecycle suites pass on representative content; incompatible packages fail without corrupting an open world.

### Stage 3 Build authoring and verification infrastructure

Proposed owner: content tooling and QA. Depends on: Stage 2 contracts.

- Build the asset tester described above and reference capture/replay tooling.
- Add converters for actual used model/material/animation formats and custom-loader/Java-generated outputs.
- Add source-to-compiled provenance, licenses, texture/tint/animation validation and reproducible bundle builds.
- Add behavior fixtures, conservation assertions, save snapshots, multiplayer convergence checks and performance instrumentation.
- Validate one representative asset/behavior from every distinct format/system before processing a full mod.

Exit: failures are individually traceable to source requirements and reproducible in the actual runtime.

### Stage 4 Complete shared vanilla and content primitives

Proposed owner: engine/gameplay team. Depends on: Stage 3.

- Close the selected profile's vanilla gaps in blocks, inventories/crafting, combat, mobs, terrain/dimensions, fluids/light, redstone and saves.
- Implement shared machine state, atomic inventories, energy/fluid/gas ports, recipe execution, equipment/effects, multipart, placement/connection, audio/particles and UI services.
- Implement legacy/modern compatibility adapters without merging different source game rules.
- Implement shared skeletal/procedural motion, transitions, pose composition and authoritative event timing; keep video authoring outside runtime requirements.

Exit: baseline fixtures and primitives pass before downstream mod-level failures can be attributed accurately.

### Stage 5 Deliver the Voltz industry and storage systems

Depends on: Stage 4. Implement V1, V2 and V5 as separate mod closures: CoFH/Thermal; Mekanism; AE2 and additions; MFR; Extra Utilities; Big Reactors; NuclearCraft; Physica nuclear/electric systems; Iron Chests; OpenBlocks and AOBD. For each closure, enumerate objects/recipes/config, convert assets, implement authoritative behavior, integrate UI/audio/saves and run A through I where applicable.

Exit: all individual objects and active cross-mod processing/storage/energy connections pass, including interrupted transfers and network topology changes. A mod title or sample machine demo is not completion.

### Stage 6 Deliver Voltz combat and movement

Depends on: Stages 4 and 5 where energy/materials are required. Implement ICBM, turrets, forcefields, Vic firearms, powersuits and MCHeli. Expand all 112 vehicle-folder and 229 weapon-definition candidates against the runtime registry. Verify each vehicle, seat, control, paint/model, sound, weapon and resource rule, plus defense interactions and multiplayer.

Exit: full combat/vehicle catalogs pass acquisition, state, physics, appearance, save and load/unload tests. No approximation is hidden behind a shared generic weapon or vehicle.

### Stage 7 Deliver Voltz space and programmable systems

Depends on: Stages 4 through 6 as needed. Complete Galacticraft/Planets/ExtraPlanets destinations, resources, environments and progression; OpenComputers hardware/software/integrations; ProjectRed/multipart/Carpenter/Chisel building; Biomes O' Plenty; chunk loaders and player-facing utilities/quest/menu customizations.

Exit: a complete Voltz progression run and complete per-object conformance pass, with active quests reconciled and all enabled dimensions accessible and persistent.

### Stage 8 Deliver Create core and industrial additions

Depends on: Stage 4 and proven dynamic rendering. Complete core 0.5.1.h kinetics/processing/contraptions/trains/schematics/Ponder, then each installed industrial add-on as its own closure. Include the historical versions of Connected, Dreams & Desires, Stuff & Additions, Misc & Things, Crafts & Additions, Alloyed, Crystal Clear, Diesel Generators and Liquid Fuel.

Exit: full item/recipe/state catalogs plus stress, processing, transport, train and schematic behavior pass; the large-factory benchmarks remain within declared capacity.

### Stage 9 Deliver physics vehicles and artillery

Depends on: Stages 1, 4 and 8. Complete Valkyrien Skies/Eureka/Clockwork, on-ship storage fixes, Immersive Aircraft, Big Cannons/projectile library, CGM/Alloyed Guns overrides, Steam 'n' Rails, Interiors and Bells & Whistles.

Exit: moving factories/vessels with crew, storage, propulsion and artillery preserve coordinate, collision, damage and save behavior under multiplayer and unload/reload conditions.

### Stage 10 Deliver food and experience automation

Depends on: Stages 4 and 8. Complete Farmer's Delight/Respite, Nether's Delight, Central Kitchen, Slice & Dice, Garnished, Smarter Farmers and Enchantment Industry. Reconcile only active integration recipes; test container returns, tools, fluids, heat/XP, durability and automation loops.

Exit: all food/effect/machine/recipe variants pass with no item/fluid/XP duplication or loss across automation and save transitions.

### Stage 11 Deliver world content and building catalogs

Depends on: Stage 4, and Stage 8 for integrations. Complete modern Biomes O' Plenty/TerraBlender, all seven YUNG overhauls, Alex's Mobs, Quark module-by-module, Supplementaries, all decorative/building mods, furniture/devices, storage/backpacks, corpse recovery, compass and leaf behavior.

Exit: every active generated variant and structure piece is accounted for; full terrain/creature/building progression fixtures pass. Worldgen equivalence is reported separately from simple template visual matching.

### Stage 12 Deliver equipment and presentation completeness

Depends on: relevant content stages. Complete all Artifacts items/effects/mimics/loot, Curios/ExpandAbility interactions, 3D skins, recipe/inventory/HUD tools, both minimap modes, world map, ambience/acoustics, optional texture/shader profiles, supported voice/social/presence/auth behaviors and pack onboarding.

Exit: all appearance/equipment combinations and player-facing controls pass; external-service limitations are closed or explicitly block exact parity. Optional visuals load/unload without affecting authoritative gameplay.

### Stage 13 Complete all cross-mod integrations

Depends on: Stages 5 through 12. Generate the active integration graph and test every edge, not merely random mod pairs. Include shared gun overrides; Create food/XP recipes; energy/material conversions; equipment movement/armor/skin; storage on ships; cannons on moving bodies; nuclear/computer controls; forcefields versus projectiles/explosives; worldgen and structure/loot modifications; multipart/diagonal/connected materials; and both quest and recipe-information providers.

Use targeted multi-system scenarios in addition to pairwise checks. Both collections together is the primary required product configuration, with explicit recipe/ID/resource mappings and tests for supported partial feature selections. It cannot receive an optional or not-requested disposition.

Exit: zero unresolved active integration requirements and consistent outcomes across local/remote modes.

### Stage 14 Optimize within correctness constraints

Depends on: instrumentation from Stage 3; runs throughout every content stage. Profile first, change one performance variable, rerun the same fixtures and all affected correctness tests. Prioritize transfer/decode budgets, dynamic instancing, topology caching, rigid-body collider batching, AI/generation scheduling, explosion deltas, UI virtualization and resource cleanup.

Exit: all declared device/scenario budgets pass, capacities and optional quality modes are documented, and no required mechanic changed to obtain the result.

Include sustained mixed-workload soak, growing saves, repeated chunk transitions, interrupted writes and old-save migration/recovery after short fixtures pass. The detailed backlog proposes an eight-hour minimum soak with device/scenario settings frozen beforehand. Reliable code reclamation may require worker isolation or a world restart; removing registry handles alone does not prove that code and closures were unloaded.

### Stage 15 Validate releases and extension support

Depends on: all required combined-game and supported-configuration gates. Run complete local-install/offline/local-network/update/rollback/native-save/multiplayer/lifecycle suites, plus separately supported import/export paths. Reconcile inventories, rights, requirements, regressions and source digests. Keep functional, visual, original-asset, original-integration and performance support statements separate.

Deliver final developer documentation for package schemas, public APIs, migration, model formats, configs, capabilities, dependencies, tests and budgets. Validate that a new example extension can add content through public APIs and unload safely without modifying base-engine code.

Exit: a signed requirement/evidence manifest with no unknown or blocked requirement in any dimension claimed as 100%. A blocked remote service, inaccessible server customization, unresolved asset right or physics mismatch prevents the corresponding full-parity claim.

## Estimation and ownership

This is a multi-system engine/content program, not a small plugin import. Reliable calendar estimates require Stage 0 counts and Stage 1 feasibility results. Estimate each frozen requirement family in engineering/content/QA effort and asset volume, include migration/integration work, then order by dependency and risk. Do not produce a confident completion date from the number of JARs or textures alone.

Suggested future roles are platform/runtime, gameplay/simulation, physics/vehicles, networking/services, graphics/content tooling, content production and QA. Short-lived specialists receive one bounded result with exclusive ownership, while a persistent integrator owns shared contracts and final acceptance. Two independent read-only planning reviews were used for this update; implementation, installations, game tests and media generation have not started.
