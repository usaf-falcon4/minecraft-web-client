# Minecraft phased execution backlog

This adds assignable work and acceptance gates to the sixteen-stage roadmap. It contains 135 program-level tasks/work packages and nine named closure steps for each of the 163 observed physical components. The 1,467 component steps are reusable work-package gates, not 1,467 equally sized or fully specified engineering tickets. Actual object, animation, configuration and integration leaf tasks must expand from reference-confirmed IDs in Stage 0. We cannot honestly list unknown runtime objects as already specified tasks.

All implementation entries remain planned and not started. The eight product choices are accepted; P00-02 records that decision separately from unperformed runtime/version verification. This update creates planning files only. Read CONFIDENCE_AND_GATES.md for feasibility and ANIMATION_AND_AGENT_PLAN.md for animation, skills and bounded specialist assignments.

## Task fields and sizing

Each entry has a stable ID, owner role, prerequisites and a concrete completion criterion. The JSON backlog also records status and task kind. Listed dependencies are readiness prerequisites; add actual component/provider/integration prerequisites before dispatch. Phase numbers and recommendedSequence are presentation guidance, not an instruction to serialize unrelated work. Independent ready branches and disjoint packets can run concurrently after their contracts freeze.

An entry beginning with Schedule is a work package to expand, not an instruction to call a scheduler or a claim that a whole mod fits one short task. Reference and review slices target 20-60 minutes; bounded implementation checkpoints target 45-120 minutes. Larger prototypes span multiple checkpoints. Durations are dispatch guidelines, not total effort estimates. Evidence capture can continue without occupying an agent slot for its full elapsed duration.

The original Stage 0 becomes more specific with a host capability audit. Stage 1 now requires a thin end-to-end gameplay slice. Stage 14 now includes sustained soak and interrupted-save trials. These gates address risks before bulk content work and before release.

## Critical dependency paths

Reference/host audit -> difficult capability experiments and end-to-end slice -> shared contracts -> tooling/animation foundation -> shared gameplay -> component branches -> active integrations -> sustained validation -> release.

After shared prerequisites pass, Voltz content and Create content can use independent module lanes. Performance instrumentation and regression checks run throughout, starting at the first representative fixture. Content authoring waits for its format/rig/API contract; a global unresolved branch need not block unrelated ready work. Original-server and original Java-save interchange are separate future extensions. Required local/LAN capabilities remain in scope and have explicit gates.

## Program tasks


## Phase 0 Reference and scope

### P00-01 Confirm the target and audit host capabilities

Owner: lead. Prerequisites: none; planning inputs exist. Status: planned, not started.

Done when: Record checkout/reference versions; use the source audit as partial static evidence, then execute isolated baseline checks for registries, persistent containers, dimensions, save codecs, renderer/animation and ownership before architecture commitment.

### P00-02 Record confirmed product direction and review defaults

Owner: lead. Prerequisites: P00-01 for runtime evidence. Status: design choices accepted; actual host/version evidence pending.

Done when: All eight visual-review choices accepted for detailed planning; preserve current launch/offline/combined-world scope, reversible toggles and safe-copy native-world support. Prove actual host/version coverage in R5/F7 rather than reopening settled product choices.

### P00-03 Specify isolated reference capture

Owner: qa. Prerequisites: P00-02. Status: planned, not started.

Done when: Define disposable copies, new test worlds, capture format and no-mutation checks.

### P00-04 Capture both initialized registries

Owner: reference. Prerequisites: P00-03. Status: planned, not started.

Done when: Future reference dumps cover enabled modules, object IDs, recipes, tags, dimensions, controls, containers and channels.

### P00-05 Reconcile configuration and duplicate resources

Owner: reference. Prerequisites: P00-04. Status: planned, not started.

Done when: Resolve global/world/server precedence, 587 overlapping paths and quest selection; retain disabled/stale dispositions.

### P00-06 Resolve dependency selection and rights

Owner: reference. Prerequisites: P00-05. Status: planned, not started.

Done when: Record selected nested versions, active optional consumers, legacy hooks and per-component distribution decisions.

### P00-07 Expand objects and freeze requirement IDs

Owner: lead. Prerequisites: P00-06. Status: planned, not started.

Done when: Convert candidates into runtime-confirmed object/state/animation/integration IDs with evidence links and named gaps.

### P00-08 Review the reference gate

Owner: qa. Prerequisites: P00-07. Status: planned, not started.

Done when: Allow downstream scope only when denominators and unavailable obligations are explicit; no automatic scope reduction.

## Phase 1 Feasibility gates

### P01-01 Create moving-body reference fixtures

Owner: physics. Prerequisites: P00-08. Status: planned, not started.

Done when: Define buoyancy, stabilization, transforms, contacts and passenger/raycast traces with tolerances before candidate work.

### P01-02 Evaluate physics backends in bounded experiments

Owner: physics. Prerequisites: P01-01. Status: planned, not started.

Done when: Measure one body, one collision, one buoyancy fixture and one passenger fixture separately; retain backend decision evidence.

### P01-03 Evaluate executable computer compatibility

Owner: simulation. Prerequisites: P00-08. Status: planned, not started.

Done when: Test language semantics, coroutine/event ordering, one component call and save/resume in separate experiments.

### P01-04 Evaluate authoritative registration and containers

Owner: network. Prerequisites: P00-08. Status: planned, not started.

Done when: First prove a real persistent vanilla container with atomic transactions, two-client access and save/reload; then prove custom block/entity/item/container identity, replication and reconnect without duplication. The existing default chest handler is not sufficient.

### P01-05 Evaluate staged module removal

Owner: runtime. Prerequisites: P01-04. Status: planned, not started.

Done when: One running machine/container checkpoints, becomes inert and restores without state loss; cancel pending work and release styles/UI/channels/animation/workers through owned handles or an explicit restart boundary.

### P01-06 Evaluate explosion and projectile workloads

Owner: simulation. Prerequisites: P01-01, P01-04. Status: planned, not started.

Done when: Measure bounded destruction and projectile-to-moving-body collision with deterministic outcomes.

### P01-07 Prove a thin end-to-end gameplay slice

Owner: runtime. Prerequisites: P01-04, P01-05. Status: planned, not started.

Done when: One reference-confirmed processor and transfer connects real UI, authority, animation events, save/reload, two clients and checkpoint/disable/reactivation. Baseline container and unknown-data/dimension fixtures must pass; isolated or visual-only demos do not pass.

### P01-08 Prove complete offline closure and applicable LAN services

Owner: network. Prerequisites: P00-08. Status: planned, not started.

Done when: Verify local code/assets/runtime closure, identity without online sign-in, disconnected-LAN joining and proximity voice. Original Forge/Java-save interchange remain separate future tracks, not remote fallbacks.

### P01-AN01 Probe gun aim reload and interruption

Owner: animation. Prerequisites: P00-08, P01-04. Status: planned, not started.

Done when: One pinned firearm samples aim/reload/recoil and cancellation, first/third-person poses and exactly-once authoritative ammo/event timing.

### P01-AN02 Probe mob locomotion and attack blending

Owner: animation. Prerequisites: P00-08. Status: planned, not started.

Done when: One pinned creature samples idle/locomotion/attack/hurt transitions, skeletal attachment and authoritative contact/event timing.

### P01-AN03 Probe machinery procedural motion

Owner: animation. Prerequisites: P00-08, P01-04. Status: planned, not started.

Done when: One shaft/piston processing cycle derives motion phase from simulation state, survives frame-rate changes and preserves resource timing.

### P01-AN04 Probe rotor turret and mounted attachments

Owner: animation. Prerequisites: P00-08, P01-02. Status: planned, not started.

Done when: One rotor/turret uses correct source pivots, phase, aim/attachment spaces and sound/event triggers under render-rate variation.

### P01-AN05 Probe passenger pose on a moving body

Owner: animation. Prerequisites: P01-02, P01-04. Status: planned, not started.

Done when: One seated passenger retains pose, equipment and camera/raycast attachment through body movement, correction and save/rejoin.

### P01-09 Review feasibility and confidence

Owner: lead. Prerequisites: P01-02, P01-03, P01-06, P01-07, P01-08, P01-AN01, P01-AN02, P01-AN03, P01-AN04, P01-AN05. Status: planned, not started.

Done when: Update subsystem confidence from raw traces; stop bulk authoring for any failed foundational capability.

## Phase 2 Package and runtime foundation

### P02-01 Specify public package and service contracts

Owner: runtime. Prerequisites: P01-09. Status: planned, not started.

Done when: Versioned manifests, capability IDs, scopes, ownership and typed API contracts pass design review.

### P02-02 Implement dependency and profile resolution

Owner: runtime. Prerequisites: P02-01. Status: planned, not started.

Done when: Required/optional/order/range/side/conflict handling produces a deterministic lock and actionable errors.

### P02-03 Implement staged registry ownership

Owner: runtime. Prerequisites: P02-01. Status: planned, not started.

Done when: Register/rollback profile-qualified IDs and aliases atomically; no world corruption on failure.

### P02-04 Implement config and ruleset negotiation

Owner: network. Prerequisites: P02-01. Status: planned, not started.

Done when: Client/common/server/world settings and digest mismatches behave predictably.

### P02-05 Implement authoritative module hosting

Owner: simulation. Prerequisites: P02-01, P02-03, P02-04. Status: planned, not started.

Done when: Local and remote hosts use the same rules and message contracts.

### P02-06 Implement save schemas and unknown-content retention

Owner: persistence. Prerequisites: P02-01, P02-03. Status: planned, not started.

Done when: Define native save schemas, coordinate all dimension providers, and preserve unknown logical IDs/NBT/opaque data with backup/rollback. Original 1.7.10 and 1.19.2 save interchange have separate codec/registry gates; do not rely on the current legacy serializer.

### P02-07 Implement streaming and cache ownership

Owner: graphics. Prerequisites: P02-01. Status: planned, not started.

Done when: Content-addressed bundles support demand loading, cancellation, bounded memory and eviction.

### P02-08 Implement quiesce and activation transactions

Owner: runtime. Prerequisites: P02-02, P02-03, P02-04, P02-05, P02-06, P02-07. Status: planned, not started.

Done when: Dependency closures activate/deactivate safely; restart-required changes remain explicit.

## Phase 3 Tooling and animation foundation

### P03-01 Implement reference replay and state comparisons

Owner: qa. Prerequisites: P02-08. Status: planned, not started.

Done when: Action traces reproduce fixtures and emit requirement-linked state differences.

### P03-02 Implement catalog and asset validation

Owner: tooling. Prerequisites: P02-08. Status: planned, not started.

Done when: Missing parents/resources, unsupported formats, collisions and conditional variants report per source ID.

### P03-03 Implement the asset tester

Owner: tooling. Prerequisites: P03-02. Status: planned, not started.

Done when: Use the actual runtime loader/renderer for views, UV/material/audio checks and deterministic screenshots.

### P03-04 Implement animation contracts and inspection

Owner: animation. Prerequisites: P02-01, P01-09. Status: planned, not started.

Done when: Build on existing eligible custom-model/mixer/player hooks; make rigs/clips/procedural graphs, authoritative event/time sampling, ownership and both renderer-backend paths inspectable. Unsupported source formats need explicit adapters.

### P03-05 Implement source-format conversion samples

Owner: tooling. Prerequisites: P03-02, P03-04. Status: planned, not started.

Done when: One valid sample per actual format and Java-generated geometry path retains provenance and editable source.

### P03-06 Implement performance and lifecycle telemetry

Owner: performance. Prerequisites: P02-08. Status: planned, not started.

Done when: Extend existing worker/mesher/cache/benchmark hooks with reliable frame/tick percentiles, resource ownership, queues and actual capacity thresholds; repair measurement sampling before treating reported FPS as acceptance.

### P03-07 Implement multiplayer and save conformance fixtures

Owner: qa. Prerequisites: P03-01, P02-06. Status: planned, not started.

Done when: Container races, reconnect, chunk reload and round-trip persistence produce reproducible assertions.

### P03-08 Review tooling gate

Owner: qa. Prerequisites: P03-01, P03-03, P03-04, P03-05, P03-06, P03-07. Status: planned, not started.

Done when: A representative fixture from every content/animation format fails and passes for the correct reason.

## Phase 4 Shared gameplay primitives

### P04-01 Close profile-specific vanilla gaps

Owner: simulation. Prerequisites: P03-08. Status: planned, not started.

Done when: Record and implement required legacy/modern inventory, combat, world and physics baselines independently.

### P04-02 Implement atomic inventories and recipes

Owner: simulation. Prerequisites: P04-01. Status: planned, not started.

Done when: Transactions, outputs, byproducts, full buffers and cancellation conserve resources.

### P04-03 Implement energy fluid and gas networks

Owner: simulation. Prerequisites: P04-02. Status: planned, not started.

Done when: Ports, units, conversions, topology changes and authoritative ordering are tested.

### P04-04 Implement equipment effects and entity hooks

Owner: simulation. Prerequisites: P04-03. Status: planned, not started.

Done when: Slots, attributes, stacking, movement abilities and removal/death/reconnect are tested.

### P04-05 Implement multipart connections and redstone

Owner: simulation. Prerequisites: P04-04. Status: planned, not started.

Done when: Placement, collision, covers, diagonal/connected states and propagation timing are tested.

### P04-06 Complete shared state world and persistence services

Owner: runtime. Prerequisites: P04-05. Status: planned, not started.

Done when: World/dimension access and storage providers, commands/permissions and machine/entity serialization honor the frozen registry/save contracts; default overworld-only assumptions are removed where required.

### P04-07 Complete player and world rendering primitives

Owner: graphics. Prerequisites: P04-06. Status: planned, not started.

Done when: Skin/armor/accessory composition, particles, spatial audio and GUI/input hooks are available.

### P04-08 Review primitive conformance

Owner: qa. Prerequisites: P04-07. Status: planned, not started.

Done when: Reference fixtures pass and downstream modules can use public APIs without global-engine patches.

## Phase 5 Voltz industry and storage

### P05-01 Schedule Thermal and CoFH component closures

Owner: simulation. Prerequisites: P04-08. Status: planned, not started.

Done when: Close all assigned Thermal/Foundation/Dynamics/CoFH objects, recipes, animation and settings.

### P05-02 Schedule Mekanism patched closure

Owner: simulation. Prerequisites: P04-08. Status: planned, not started.

Done when: Close installed patched processing, energy, gas/fluid, transport, equipment and active generators.

### P05-03 Schedule AE2 and storage additions

Owner: simulation. Prerequisites: P04-08. Status: planned, not started.

Done when: Close AE2/ExtraCells/WCT/AE2 Stuff/BDLib/library contracts including grids and autocrafting.

### P05-04 Schedule MFR AOBD and factory integrations

Owner: simulation. Prerequisites: P04-08. Status: planned, not started.

Done when: Close active machines, generated materials/recipes and integration consumers.

### P05-05 Schedule Extra Utilities OpenBlocks and chests

Owner: simulation. Prerequisites: P04-08. Status: planned, not started.

Done when: Close utility, movement, XP/fluid, storage and grave-related catalogs.

### P05-06 Schedule all nuclear system closures

Owner: simulation. Prerequisites: P04-08. Status: planned, not started.

Done when: Verify Big Reactors, NuclearCraft and Physica independently before their integrations.

### P05-07 Validate factory conservation and workload

Owner: qa. Prerequisites: P05-01, P05-02, P05-03, P05-04, P05-05, P05-06. Status: planned, not started.

Done when: Run splits/merges, blocked outputs, save/reload and declared factory capacities.

### P05-08 Review Voltz industry gate

Owner: lead. Prerequisites: P05-07. Status: planned, not started.

Done when: Every allocated component/object closes its required dimensions with traceable evidence.

## Phase 6 Voltz combat and vehicles

### P06-01 Schedule ICBM content closure

Owner: simulation. Prerequisites: P05-08. Status: planned, not started.

Done when: Each active payload, launcher, control and defensive interaction has a verified requirement.

### P06-02 Schedule turret and forcefield closures

Owner: simulation. Prerequisites: P05-08. Status: planned, not started.

Done when: Trust/targeting/energy/ammo/shapes and all active collisions/defense interactions pass.

### P06-03 Schedule Vic firearm closure

Owner: animation. Prerequisites: P05-08. Status: planned, not started.

Done when: Each firearm/ammo/attachment has firing, reload, recoil, animation, save and network evidence.

### P06-04 Schedule powersuit closure

Owner: simulation. Prerequisites: P05-08. Status: planned, not started.

Done when: All modules, heat/weight/energy, controls, colors and player poses pass.

### P06-05 Resolve MCHeli runtime definitions

Owner: reference. Prerequisites: P05-08. Status: planned, not started.

Done when: 112 vehicle-folder and 229 weapon candidates map to active IDs, variants and conditions.

### P06-06 Schedule MCHeli vehicle and weapon batches

Owner: physics. Prerequisites: P05-08. Status: planned, not started.

Done when: Separate vehicle type/skin/rig/HUD/control batches pass per-object reference fixtures.

### P06-07 Validate combat transport integrations

Owner: qa. Prerequisites: P06-01, P06-02, P06-03, P06-04, P06-05, P06-06. Status: planned, not started.

Done when: Projectiles/fields/ships/passengers/cameras/damage and simultaneous clients converge.

### P06-08 Review Voltz combat gate

Owner: lead. Prerequisites: P06-07. Status: planned, not started.

Done when: No generic substitute hides missing vehicle or weapon behavior; capacity and lifecycle pass.

## Phase 7 Voltz space programming and experience

### P07-01 Schedule Galacticraft Core closure

Owner: simulation. Prerequisites: P06-08. Status: planned, not started.

Done when: Rockets, oxygen, equipment, machines, travel and interfaces pass.

### P07-02 Schedule Planets and ExtraPlanets closures

Owner: simulation. Prerequisites: P06-08. Status: planned, not started.

Done when: Every enabled destination, environment, structure, resource and progression step passes.

### P07-03 Schedule OpenComputers hardware and software

Owner: simulation. Prerequisites: P06-08. Status: planned, not started.

Done when: Component/robot/terminal/disk/program behavior and active machine integrations pass.

### P07-04 Schedule ProjectRed multipart and building

Owner: simulation. Prerequisites: P06-08. Status: planned, not started.

Done when: ProjectRed, Chisel and Carpenter content closes all shared-space and visual states.

### P07-05 Schedule legacy biome and chunk loading

Owner: simulation. Prerequisites: P06-08. Status: planned, not started.

Done when: Version-specific terrain/resources and required chunk-ticket simulation pass.

### P07-06 Schedule legacy HUD quests and pack customization

Owner: ui. Prerequisites: P06-08. Status: planned, not started.

Done when: NEI/Waila/inventory/minimap/menu/auth/quest and configuration capabilities close individually.

### P07-07 Validate complete Voltz progression

Owner: qa. Prerequisites: P07-01, P07-02, P07-03, P07-04, P07-05, P07-06. Status: planned, not started.

Done when: Recorded acquisition-to-endgame scenarios cover all quest/dimension/tech prerequisites.

### P07-08 Review Voltz profile gate

Owner: lead. Prerequisites: P07-07. Status: planned, not started.

Done when: All allocated component closures pass; unresolved server/service/rights dimensions remain visible.

## Phase 8 Create core and industrial additions

### P08-01 Schedule core kinetic networks

Owner: simulation. Prerequisites: P04-08, P01-09, P03-08. Status: planned, not started.

Done when: Power, stress/speed/direction, topology and machinery controls pass.

### P08-02 Schedule core processing and transport

Owner: simulation. Prerequisites: P04-08, P01-09, P03-08. Status: planned, not started.

Done when: Belts/items/fluids/recipes/sequencing and side effects pass.

### P08-03 Schedule core contraptions trains and schematics

Owner: simulation. Prerequisites: P04-08, P01-09, P03-08. Status: planned, not started.

Done when: Assembly, movement, rail controls, save data and schematic acquisition/use pass.

### P08-04 Schedule core instruction and animation content

Owner: animation. Prerequisites: P04-08, P01-09, P03-08. Status: planned, not started.

Done when: Every active Ponder scene and machinery animation/event timeline is accounted for.

### P08-05 Schedule Connected and historical expansion add-ons

Owner: simulation. Prerequisites: P04-08, P01-09, P03-08. Status: planned, not started.

Done when: Connected, Dreams and Desires, Stuff and Misc additions close by pinned catalog.

### P08-06 Schedule material electric and fuel add-ons

Owner: simulation. Prerequisites: P04-08, P01-09, P03-08. Status: planned, not started.

Done when: Alloyed, Crafts and Additions, Crystal Clear, Diesel and Liquid Fuel closures pass.

### P08-07 Validate Create factory and train workloads

Owner: qa. Prerequisites: P08-01, P08-02, P08-03, P08-04, P08-05, P08-06. Status: planned, not started.

Done when: Reference stress/recipe/transport and declared dynamic-render capacities pass.

### P08-08 Review Create industry gate

Owner: lead. Prerequisites: P08-07. Status: planned, not started.

Done when: No add-on inherits a pass from core Create; all allocated closure evidence is complete.

## Phase 9 Create physics transport and artillery

### P09-01 Schedule Valkyrien Skies capability closure

Owner: physics. Prerequisites: P08-08. Status: planned, not started.

Done when: Persistent ship-local voxels/meshes, rotation/transforms, bounds/picking/collision/passengers and replication pass reference fixtures; translation-only section objects and global static buffers are not treated as complete moving-body support.

### P09-02 Schedule Eureka and Clockwork closures

Owner: physics. Prerequisites: P08-08. Status: planned, not started.

Done when: Pinned assembly/stabilization/propulsion/control and animation catalogs pass.

### P09-03 Schedule moving storage compatibility

Owner: simulation. Prerequisites: P08-08. Status: planned, not started.

Done when: Storage coordinates, transactions, GUIs and saves remain correct on moving structures.

### P09-04 Schedule Immersive Aircraft closure

Owner: physics. Prerequisites: P08-08. Status: planned, not started.

Done when: Vehicle/upgrade/control/fuel/rig/expression behavior passes for every active type.

### P09-05 Schedule Big Cannons and projectile contracts

Owner: simulation. Prerequisites: P08-08. Status: planned, not started.

Done when: Manufacture/assembly/loading/fuzes/recoil/penetration/failure and networking pass.

### P09-06 Schedule CGM Alloyed Guns and rail add-ons

Owner: simulation. Prerequisites: P08-08. Status: planned, not started.

Done when: Effective gun overrides plus Steam Rails/Interiors/Bells and Whistles close independently.

### P09-07 Validate crewed moving factory scenarios

Owner: qa. Prerequisites: P09-01, P09-02, P09-03, P09-04, P09-05, P09-06. Status: planned, not started.

Done when: Shipboard storage, mechanisms, cannons, passengers and reconnect work together.

### P09-08 Review Create transport gate

Owner: lead. Prerequisites: P09-07. Status: planned, not started.

Done when: Transforms, physics, visuals, lifecycle and supported capacity match declared reference obligations.

## Phase 10 Food farming and experience

### P10-01 Schedule Farmer Delight food and devices

Owner: simulation. Prerequisites: P04-08, P08-08. Status: planned, not started.

Done when: Crops, soils, tools, cooking/cutting and food effects pass.

### P10-02 Schedule Respite and Nether Delight

Owner: simulation. Prerequisites: P04-08, P08-08. Status: planned, not started.

Done when: Brewing, Nether ingredients/processing and cross-mod acquisition pass.

### P10-03 Schedule Central Kitchen and Slice Dice

Owner: simulation. Prerequisites: P04-08, P08-08. Status: planned, not started.

Done when: Every active food integration recipe and tool/container side effect passes.

### P10-04 Schedule historical Garnished content

Owner: simulation. Prerequisites: P04-08, P08-08. Status: planned, not started.

Done when: All pinned plants/materials/processing/food/building variants pass.

### P10-05 Schedule villager farming behavior

Owner: simulation. Prerequisites: P04-08, P08-08. Status: planned, not started.

Done when: Crop choice, replanting, seeds/inventory and settings pass.

### P10-06 Schedule XP and enchantment automation

Owner: simulation. Prerequisites: P04-08, P08-08. Status: planned, not started.

Done when: Enchantment Industry fluids/devices/books/printing and quantities pass.

### P10-07 Validate automated processing loops

Owner: qa. Prerequisites: P10-01, P10-02, P10-03, P10-04, P10-05, P10-06. Status: planned, not started.

Done when: No item/tool/fluid/XP duplication or loss across full buffers and reload.

### P10-08 Review food and XP gate

Owner: lead. Prerequisites: P10-07. Status: planned, not started.

Done when: All active recipes, effects, animations and integrations close with evidence.

## Phase 11 World building and possessions

### P11-01 Schedule modern biomes and blending

Owner: worldgen. Prerequisites: P04-08, P08-08. Status: planned, not started.

Done when: BOP/TerraBlender terrain, colors, resources and generation settings pass.

### P11-02 Schedule all seven YUNG structure closures

Owner: worldgen. Prerequisites: P04-08, P08-08. Status: planned, not started.

Done when: Every active piece/family/placement/loot/progression requirement passes.

### P11-03 Schedule Alex Mobs species batches

Owner: simulation. Prerequisites: P04-08, P08-08. Status: planned, not started.

Done when: Each species/variant has AI, interaction, animation, spawn/drop and persistence evidence.

### P11-04 Schedule Quark and Supplementaries modules

Owner: simulation. Prerequisites: P04-08, P08-08. Status: planned, not started.

Done when: Every enabled module and dynamic material variant closes individually.

### P11-05 Schedule decorative and furniture families

Owner: graphics. Prerequisites: P04-08, P08-08. Status: planned, not started.

Done when: Macaw/diagonal/Rechiseled/Create Deco/Design Decor/furniture variants and devices pass.

### P11-06 Schedule inventories death search and leaves

Owner: simulation. Prerequisites: P04-08, P08-08. Status: planned, not started.

Done when: Backpacks/storage/corpse/compass/farm-build tools and distinct leaf behaviors pass.

### P11-07 Validate exploration building and recovery

Owner: qa. Prerequisites: P11-01, P11-02, P11-03, P11-04, P11-05, P11-06. Status: planned, not started.

Done when: Generation, connected/diagonal/multipart visuals, possessions and death recovery coexist.

### P11-08 Review world catalog gate

Owner: lead. Prerequisites: P11-07. Status: planned, not started.

Done when: All generated variants and disabled-module placeholders remain accounted for.

## Phase 12 Equipment presentation and services

### P12-01 Schedule every Artifacts candidate

Owner: simulation. Prerequisites: P04-08, P03-08. Status: planned, not started.

Done when: All active accessories/foods/mimic/loot/effect and slot requirements pass.

### P12-02 Schedule skin armor and accessory composition

Owner: animation. Prerequisites: P04-08, P03-08. Status: planned, not started.

Done when: Legacy/slim/classic/3D layers/corpses/backpacks/powersuits and overrides pass.

### P12-03 Schedule inventory HUD recipes and maps

Owner: ui. Prerequisites: P04-08, P03-08. Status: planned, not started.

Done when: JEI/NEI gestures/HUD/minimaps/world-map modes and profiles pass.

### P12-04 Schedule ambience acoustics and visual packs

Owner: graphics. Prerequisites: P04-08, P03-08. Status: planned, not started.

Done when: Context audio, reverb, resource packs and each optional shader profile pass.

### P12-05 Schedule original service or replacement tracks

Owner: network. Prerequisites: P04-08, P03-08, P01-08. Status: planned, not started.

Done when: Voice/social/presence/auth have distinct functionality and interoperability results.

### P12-06 Validate motion accessibility and device controls

Owner: ui. Prerequisites: P04-08, P03-08. Status: planned, not started.

Done when: Touch/controller/key conflicts, reduced cosmetic motion and network-driven animation work correctly.

### P12-07 Validate optional profile loading

Owner: qa. Prerequisites: P12-01, P12-02, P12-03, P12-04, P12-05, P12-06. Status: planned, not started.

Done when: Presentation/service modules add no hidden authoritative changes and release resources when disabled.

### P12-08 Review presentation and service gate

Owner: lead. Prerequisites: P12-07. Status: planned, not started.

Done when: Rights/entitlement/remote-service and exact-visual gaps cannot count as verified parity.

## Phase 13 Complete integrations

### P13-01 Freeze active integration edges

Owner: reference. Prerequisites: P07-08, P08-08, P09-08, P10-08, P11-08, P12-08. Status: planned, not started.

Done when: Every activated dependency/compatibility/resource override edge has endpoints and conditions.

### P13-02 Validate shared resources and conversions

Owner: qa. Prerequisites: P13-01. Status: planned, not started.

Done when: Energy/material/ore/tag/food/XP recipes and gun overrides use the effective rules.

### P13-03 Validate moving systems together

Owner: qa. Prerequisites: P13-01. Status: planned, not started.

Done when: Ships/cannons/storage/machines/passengers and world queries share correct transforms.

### P13-04 Validate player systems together

Owner: qa. Prerequisites: P13-01. Status: planned, not started.

Done when: Armor/artifacts/skins/flight/swimming/death/movement and animation layers compose.

### P13-05 Validate automation defense and computers

Owner: qa. Prerequisites: P13-01. Status: planned, not started.

Done when: Computers/nuclear control/fields/turrets/explosives/networks preserve ordering and permissions.

### P13-06 Validate world generation and progress providers

Owner: qa. Prerequisites: P13-01. Status: planned, not started.

Done when: Biomes/structures/loot/quests/recipe hints and enabled dimensions agree.

### P13-07 Validate required combined-world configurations

Owner: qa. Prerequisites: P13-02, P13-03, P13-04, P13-05, P13-06. Status: planned, not started.

Done when: Both collections work together in one world, including recipe/ID/resource conflicts and supported checkbox combinations. No not-requested disposition is allowed for combined content.

### P13-08 Review integration closure

Owner: lead. Prerequisites: P13-02, P13-03, P13-04, P13-05, P13-06, P13-07. Status: planned, not started.

Done when: Every required active edge and named multi-system scenario passes without broad pairwise assumptions.

## Phase 14 Continuous performance and resilience

### P14-01 Pin benchmark devices and workloads

Owner: performance. Prerequisites: P03-06, P00-08. Status: planned, not started.

Done when: Named hardware/browser/settings/network/scene manifests and baseline traces exist.

### P14-02 Optimize transfer decode and content caches

Owner: graphics. Prerequisites: P14-01. Status: planned, not started.

Done when: Measure bundle/streaming/audio/texture costs and preserve exact required appearance.

### P14-03 Optimize rendering and animation evaluation

Owner: graphics. Prerequisites: P14-02. Status: planned, not started.

Done when: Batch/instance, cull and use safe LOD; preserve authoritative events and motion timing.

### P14-04 Optimize simulation networks and AI

Owner: simulation. Prerequisites: P14-03. Status: planned, not started.

Done when: Topology, sleep/wake, navigation and generation changes preserve fixtures.

### P14-05 Optimize physics explosions and replication

Owner: physics. Prerequisites: P14-04. Status: planned, not started.

Done when: Measured broadphase/collider/delta/backpressure work preserves outcomes and ordering.

### P14-06 Validate repeated module lifecycle

Owner: qa. Prerequisites: P14-05. Status: planned, not started.

Done when: Twenty cycles expose no unbounded memory, listeners, animation/audio or worker growth.

### P14-07 Validate failure and background recovery

Owner: qa. Prerequisites: P14-06. Status: planned, not started.

Done when: Offline/quota/corruption/worker/context loss/background resume preserve progress.

### P14-08 Run sustained soak and interrupted-save trials

Owner: qa. Prerequisites: P14-06, P14-07, P13-08. Status: planned, not started.

Done when: After short fixtures pass, run pinned 8-hour minimum mixed workloads plus chunk churn, growing saves, interrupted writes and old-save upgrades. Retain traces/recovery results and freeze duration/device matrix beforehand.

### P14-09 Review performance envelopes

Owner: lead. Prerequisites: P14-08, P13-08. Status: planned, not started.

Done when: All claimed device/scenario budgets pass; unsupported workloads are labelled rather than silently simplified.

## Phase 15 Release and extension support

### P15-01 Audit full requirement and rights closure

Owner: qa. Prerequisites: P07-08, P12-08, P13-08, P14-09. Status: planned, not started.

Done when: No unknown/failed/blocked item remains in a claimed complete parity dimension.

### P15-02 Validate clean installs updates and rollback

Owner: qa. Prerequisites: P15-01. Status: planned, not started.

Done when: The expanded offline game and its supported feature configurations pass install/native save/export/import where supported/upgrade/remove/restore, preserving original data and same launch flow.

### P15-03 Validate complete multiplayer release suite

Owner: network. Prerequisites: P15-02. Status: planned, not started.

Done when: Joining/rejoining/permissions/convergence and services pass under declared capacity.

### P15-04 Complete public extension documentation

Owner: tooling. Prerequisites: P15-03. Status: planned, not started.

Done when: Schemas/APIs/formats/config/animation/events/migrations/tests/budgets are documented.

### P15-05 Validate a new independent extension

Owner: qa. Prerequisites: P15-04. Status: planned, not started.

Done when: A fresh module adds content through public APIs and unloads without base-engine edits.

### P15-06 Record support matrix and confidence

Owner: lead. Prerequisites: P15-05. Status: planned, not started.

Done when: Separate functional/visual/assets/server/save/service/performance claims match evidence.

### P15-07 Package evidence and optional demonstrations

Owner: qa. Prerequisites: P15-06. Status: planned, not started.

Done when: Raw in-engine proof is linked; any edited/video explainer is labelled and kept outside game bundles.

### P15-08 Review and publish only when authorized

Owner: lead. Prerequisites: P15-07. Status: planned, not started.

Done when: Release artifact, provenance, changelog and rollback are reviewable; deployment remains separately authorized.

P13-07 is now a required combined-world gate. The user explicitly requested both collections together; a not-requested disposition cannot satisfy it.

## Every component follows a complete closure sequence

Every component in MOD_COVERAGE.md has the nine steps below instantiated in evidence/component-task-backlog.json. A step with no observable reference effect needs an explicit reviewed disposition; it cannot be dropped because the component was labelled a library, optimization patch, cache or optional visual pack.

1. REF: runtime registration, active conditions, configs, source behavior and motion inventory.
2. RIGHTS: dependency consumer/version/side reconciliation and code/asset/service distribution decisions.
3. SPEC: object/state/recipe/animation/control/save/network requirements and test fixture IDs.
4. ASSET: approved model/texture/audio/GUI source conversion or explicit no-asset disposition, with provenance.
5. BEHAVIOR: authoritative rules or replacement capability with conservation and reference traces.
6. MOTION: clips/procedural state/event/pose composition or explicit no-motion disposition, using actual renderer evidence.
7. STATE_NET: save/reload/migration, multiplayer, ownership and reconnect behavior or reviewed applicability disposition.
8. LIFECYCLE: checkpoint/disable/reactivate, dependencies, cancellations and CPU/GPU/audio/worker cleanup.
9. ACCEPT: independent per-dimension correctness, visual/animation, integration and performance review; unresolved requirements remain incomplete.

These are closure steps, not a commitment to carry Java infrastructure into the browser. Reference-only dependencies can close BEHAVIOR through proof that consumed outcomes are supplied by a named host service, and close other dimensions with evidence of nonapplicability. Disabled Oculus and caches retain their documented state/role.

## Expand work packages into bounded leaf tasks

After the reference gate, emit one task for each confirmed object/behavior boundary, animation state family, active config family, dependency consumer contract, integration edge and required fixture. Each task links its component step and reference ID. Partition large repeated catalogs by shared format/rig/schema and bounded complexity, not arbitrary equal asset counts.

Dependency assessment also expands all 233 recursive JAR nodes from DEPENDENCY_CATALOG.md. Classify all 787 nonpackage artifact rows from the coverage ledger, then emit work for active config/custom data and preserve reviewed backup/stale/generated dispositions. Hash/resource counts do not directly become implementation ticket counts.

For every object, define acquisition, variants, states/transitions, exact parameters, controls, visual/audio/motion, save/network/lifecycle, integrations and tests. For every animation define rig/pivot, clock, trigger/events, interruption, blending and cleanup. For every integration define endpoints, active condition, shared data/ordering and conflict resolution.

Do not create thousands of empty tickets from filenames. Create reference-linked records with enough context for one specialist to complete a bounded result. Preserve newly discovered requirements with versioned scope changes.

## Definition of task completion

A task is accepted only when its output exists, IDs and source digests match, prerequisite contracts are honored, relevant checks pass, evidence is attached and independent review is complete where required. Agent completion alone changes the task to ready for review. Missing source, failed tests, unknown rights or unresolved physics/service behavior remain visible; they cannot become pass statuses.

The integrator retains ownership from kickoff through release, coordinates short-lived assignments and updates confidence at the gates. Implementation remains a separate future authorization.
