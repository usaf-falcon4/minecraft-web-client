# World ecology, spatial policy and procedural generation

> **START / STATUS:** researched architectural proposal, not implemented functionality or approval to start code. Read [project order](../PROJECT-ORDER.md), [project program](../plans/2026-11-28-world-ecology-program.md) and [workbench workflow](../WORKBENCH-WORKFLOW.md).

## User intent and scope

Every introduced entity and world feature needs an explicit account of what it does, where it belongs, how frequently it occurs, and what environmental conditions and gameplay systems it depends on. Trees, animals, rivers, caves, structures, resources, hazards and dimension content must form a coherent playable world, not a collection of converted assets.

**Confirmed:** “underworld” means the Overworld underground and caves. It is not a new custom dimension. The Nether is a separate dimension. These are separately deliverable projects extending common contracts, not independent competing world engines. “Space” here means geographic/volumetric world space; outer-space content is not added by this proposal.

The existing P1/P2/P3 priorities stay intact. World-policy foundations support P1; small surface/population/underground batches support P2; ships consume the same water/terrain/context services. Do not delay all visible content until every environment project is finished.

## Existing foundation and actual gaps

- `src/createLocalServer.ts` injects a worker factory for the noise generator. The current single-file/unsupported-worker path can generate in process: worker isolation is not universal today.
- `src/worldgen/worker.ts` loads `minecraft-worldgen`'s worker entry. `src/worldgen/datapack.ts` layers bundled vanilla, optional built-in extension and player-loaded local datapacks; `src/opencraft/worldgen/classic.ts` preserves classic generation compatibility.
- The locally installed `minecraft-worldgen 0.1.7` describes modern 1.21+/26.x generation. That does not establish terrain/rule parity for pinned Voltz 1.7.10 or Create Guns and Boats 1.19.2.
- Existing authority/world/lifecycle/content plans already require versioned registries, dimensions, persistence, safe activation and source evidence. This proposal supplies an explicit world-policy/ecology ownership layer beneath those content modules; it does not replace them.
- The dependency catalog already identifies biome/worldgen/creature families, but static assets and descriptions do not prove runtime spawn tables, placement predicates, AI, frequency or dimension behavior. These facts require pinned source/config/runtime evidence.

## Recommended architecture: rules plus providers

Use one data-driven **world-policy registry** and deterministic query/planning interfaces. Mods contribute owned, namespaced definitions through versioned adapters. The host validates policy, authorizes world mutations and owns live entities. Existing generation workers compute bounded terrain/placement proposals; they never independently commit inventory, damage, population counts or world state.

This is not an LLM writing arbitrary executable rules during play. Validated definitions reference bounded predicates and approved behavior providers. Reject unknown operators, unresolved dependencies, cycles and duplicate ownership before activation. An explanation query must report which rule allowed/rejected a placement or spawn and its source/profile/version.

Keep three systems separate:

| System | Responsibility | Timing / authority |
|---|---|---|
| World generation | Terrain, caves, water, ores, plants and initial structures | Seeded planning; worker computation; host commit for new terrain |
| Population/spawning | Eligible living entities, encounter attempts, group sizes, caps and replacement | Host simulation ticks, loaded regions and current conditions |
| Entity behavior | Movement, goals, combat, feeding, breeding, HP/stats, drops, reactions and persistence | Authoritative behavior providers; clients render/interpolate |

Share habitat/context queries, not one undifferentiated random callback. A static tree is not an animal spawn; a placed NPC/structure population is not necessarily a naturally respawning mob.

### Existing S7 service ownership

The [shared-simulation S7 plan](../plans/2026-11-28-shared-simulation-gates.md#task-s7-make-generation-loot-and-creatures-reference-driven) already owns the proposed `src/parity/simulation/worldGeneration.ts`, `creatureScheduler.ts`, reference world scenarios and world/creature tests, exposing `runWorldFixture` and `generationPolicy`. W0–W4 refine and extend that service contract; they do not authorize parallel replacements. W1 surface/underground providers adapt into S7 world generation; W2 supplies population/behavior providers behind the S7 creature scheduler. W0 supplies shared policy queries. Preserve `rewriteExisting: false`, reference trace semantics and existing consumers. Before dispatch, record one S7 interface owner and the exact provider/adapter write sets; any necessary contract revision updates consumers/tests through a serialized prerequisite. The new folder names below are proposed provider boundaries, not a second authoritative scheduler.

## Content knowledge and rule ownership

Each admitted definition carries source artifact/config hashes, Minecraft/mod profile, logical ID, required capability providers, references, supported modes and evidence status. No modern defaults may silently fill missing legacy values.

| Definition class | Required knowledge |
|---|---|
| Entity | Classification, appearance/sounds, collision, movement modes, authoritative HP/stats/damage, behavior goals/triggers, interactions, persistence/despawn, drops and integrations |
| Habitat | Dimension, biome/tags, vertical/depth interval, substrate/fluid, light/sky/weather/time/temperature/humidity predicates and nearby requirements/exclusions |
| Spawn | Reason/category, candidate selection, attempt interval, weight, group-size distribution, density/local/global caps, player distance, collision safety, cost/cooldown and persistence exemptions |
| Terrain/feature | Generator phase, placement/shape/footprint, density/spacing, terrain/water/depth constraints, neighboring-region requirements and replacement policy |
| Structures/resources | Spacing/separation, reservations, biome/depth constraints, loot/encounters, progression/dependency prerequisites and uniqueness policy |
| Dimension | Stable ID, coordinate/height model, generator profile, environment/physics/fluid/light rules, storage, time, access/portal behavior and disable/recovery policy |
| Geofence | Dimension-qualified shape/vertical interval, policy operations, priority, owner/revision, hard deny versus soft suitability and boundary behavior |

Weights, attempt rates and caps are different quantities. A weight of 10 is not “10% chance per chunk” unless the source explicitly defines that denominator. Derive observed frequency from attempted/eligible/successful spawns and live density over declared area, time and loaded-player conditions. Mark missing AI/spawn rules unknown; do not count a rendered model as a working creature.

Keep **source-parity** and **curated-world** profiles distinct. Source-parity follows pinned rules and geometry where supported. A curated profile may intentionally improve geography/encounters but must record that decision and cannot claim exact original generation. Actual extracted bytes/manifests still go through modpipe; this Markdown specifies future contracts, not hand-authored asset/rule exports.

## Spatial rules and geofences

Represent a location as world instance + dimension + position; include generation/policy revision in evaluations. Use indexed region/cell queries (initially chunk-aligned or coarse-cell buckets) to avoid scanning every fence per block. Begin with bounded boxes/vertical volumes and unions; add arbitrary polygons only if a proven content requirement warrants their boundary/indexing cost.

Separate operations: `generate-terrain`, `place-feature`, `natural-spawn`, `scripted-spawn`, `entity-enter`, `player-enter`, `fluid-change`, `player-edit`, `explosion`, `portal-arrival`. Generation permission does not automatically authorize entity movement or player editing. A safe spawn region, protected build, dungeon reservation and world border need different policies.

Evaluation order: select dimension/world/profile → gather overlapping policies → apply hard denies and reserved/protected volumes → intersect required allow/eligibility predicates → evaluate soft suitability/weights → validate complete candidate footprint → host rechecks policy/revision at commit. Equal-priority incompatible authoritative policies fail registration or activation explicitly; namespaced IDs provide deterministic ordering only where ordering is semantically valid. No high weight overrides a hard deny.

The allowed planning region is not always the final write region. Generate with bounded neighbor/halo information; validate the whole tree canopy/root, cave carve, river segment or structure footprint before commit. Define explicit omit/relocate/boundary-transition behavior; never silently clip a tree or cut a river at a chunk edge. Protected player edits are not rerolled away. Fence changes apply through a recorded checkpoint/revision and do not imply deleting existing creatures/builds; relocation/removal is a separate authorized migration.

## Proposed generation algorithm

The recommendation is a **hierarchical, deterministic constrained pipeline**, adapting the existing noise/datapack backend rather than assuming it must be replaced. Exact numerical functions, grid sizes and biome parameters remain reference/measurement decisions.

1. **Freeze inputs:** seed, dimension ID, generator version, source/curated profile, module/rule digest, macro-region ID and authoritative policy revision. Use stable 64-bit seed representation; do not narrow it to a JavaScript floating number accidentally.
2. **Plan macro geography:** coordinate-addressed low-frequency elevation/continentalness and climate fields; coherent region boundaries, intended coast/watershed connectivity and biome eligibility. Reuse compatible existing outputs before inventing a second backend.
3. **Establish drainage:** for curated river improvements, choose a coarse drainage graph consistent with terrain potential and explicit lake/spill/outlet rules. Shared macro-edge contracts determine cross-region continuity. A chunk-local random river line is insufficient. Bound planning through a versioned macro hierarchy/cache; do not solve an unbounded watershed on the game thread.
4. **Construct density/strata:** compose surface height with 3D density/stratification for overhangs and underground volume; select bounded cave fields/carvers, aquifer/local fluid rules and strata consistent with the selected profile. Cave and fluid writes share spatial policy, not independent conflicting passes.
5. **Reserve before decorating:** choose structure/resource/hazard candidates in stable order using seeded per-feature streams, spacing and conflict rules. Reserve their complete footprints before trees/vegetation to prevent order-dependent overlap.
6. **Decorate:** use stable cell candidates and minimum-spacing/blue-noise-style rejection for appropriate plants/trees. Eligibility and hard policy come before weighted species choice; neighboring cells arbitrate collisions through shared stable candidate IDs. Model forests as habitat/density patterns, not uniform independent tree placement.
7. **Validate and commit:** produce a bounded plan with IDs, dependencies, footprints and expected input revision. The host commits idempotently; stale worker output is discarded/replanned. Chunk requests in different orders or worker counts must yield the same generated result under identical inputs.
8. **Populate after terrain:** pass valid habitats to the host population system, which samples candidates according to captured spawn rules and current loaded-world conditions. Generation seeds alone do not determine live ecology after players, weather, kills and AI alter simulation state.

Per-feature keyed random streams prevent adding a new plant definition from shifting every unrelated random choice. Use versioned feature membership digests where dependencies genuinely change the result. New generator versions apply to new terrain through a compatibility policy; existing chunks, structures, entities and unknown payloads remain preserved. Boundary blending/migration is an explicit capability, not a background rewrite.

## Runtime ecology and behavior

Use a budgeted host scheduler over simulation-active cells, separate from visual/render distance. Filter by dimension, habitat, policy, safety and category capacity; then sample weighted eligible entries, group size and positions using the captured source algorithm or declared curated policy. Reserve population capacity atomically before spawning a group; replay/rejoin cannot duplicate it. Track persistent/tamed/named/structure-owned entities separately from naturally replenished population according to the reference.

Record attempted, rejected-by-reason and successful spawns plus live counts by species/category/region. Measure unloaded-region and chunk-loader behavior rather than keeping every distant animal active. Do not add dynamic carrying-capacity/predator-prey mechanics unless a source requires them or the curated profile explicitly selects them. Where useful, density costs avoid unrealistic crowding, but they are not a substitute for captured caps.

Entity movement must respect relevant entry policies independently of spawn eligibility. Rivers/caves must yield navigable habitat queries for ground/swim/fly providers. Pathfinding, combat and environmental damage remain separate authoritative capabilities with their own scoped tests and CPU budgets. Disabled modules retain dormant identity/state under existing lifecycle contracts, stop relevant new generation/spawns and restore without duplicate creatures/items.

## Underground versus Nether

**Overworld underground:** another vertical environment of the same world/dimension. Own strata, cave topology, entrances, aquifers, ore/resource exposure, underground biomes, creatures, sounds and hazards. Do not create a portal/dimension or assume every underground feature is lava/demonic.

**Nether:** a separate provider using shared policies, population, persistence and content registries. Own terrain volume, lava/fluid/light/environment behavior, biome/resource/structure distribution, creatures, travel/access and safe portal arrival. Source profiles matter: modern Nether biome behavior cannot silently become the legacy 1.7.10 reference. Confirm coordinate transforms, arrival collision/ceiling rules and environment constants from each pinned source; do not invent or assume them.

Both require bounded worker generation, host-authoritative updates, save/rejoin and safe module disable/return. An inaccessible or disabled Nether retains its storage and moves/holds affected players through the existing safe checkpoint policy.

## Separate extension projects and early demos

| ID | Project | Shared dependency | Small visible proof |
|---|---|---|---|
| W0 | World-policy and content-environment registry | P1 identity/authority/versioned saves | Inspect a region and explain why a tree/creature is permitted or denied |
| W1 | Surface geography and placement | W0 + current generator capability | Connected river/shore plus biome-appropriate trees across chunk boundaries |
| W2 | Entities, habitats and population | W0 + authoritative entity/behavior capabilities | A bounded creature batch with correct habitat, sounds, movement, HP/stats and observed spawn counts |
| W3 | Overworld underground and caves | W0 + density/fluid/terrain query contracts | Continuous cave entrance/strata/aquifer plus applicable underground content |
| W4 | Nether dimension extension | W0 + dimension storage/access; reuse W1/W3 services where relevant | Safe travel, distinct terrain/environment and a reference-confirmed entity/feature slice |

W1 and W2 may run as the two independent active projects after W0 contracts freeze; W3/W4 have separate branches and ownership but consume the same contracts. Do not start all five concurrently. Full batch completion retains frozen source denominators; each project follows the workbench's review/version gates. Proposed placement in P1/P2 does not renumber or displace the accepted P1/P2/P3 priorities.

## Acceptance and open gates

- Determinism: chunk order, neighbor order, worker count/restart and negative coordinates; stable seeds/IDs across relevant browser/Node targets; separate seed/version/profile differences expected.
- Spatial correctness: whole-footprint hard denies, nested/equal-priority conflicts, vertically overlapping fences in different dimensions, reservations, protected edits and stale-policy commit rejection.
- Geography: river/cave continuity across chunk/macro boundaries, coherent water levels, no accidental surface flooding or unsupported clipping, reachable/usable candidate habitats.
- Population: source-qualified distributions/caps/rates under declared area/time/player/load conditions, group accounting, rejected-reason telemetry and no duplicate spawn after replay/rejoin. Freeze statistical method/tolerance/sample denominator before judging; do not require every random sample to equal its mean.
- Gameplay: actual sounds, movement, HP/damage/stats/interactions/drops where applicable, authoritative two-client behavior, offline save/reload and module lifecycle.
- Performance: worker/backpressure and maximum job size, host commit/simulation budgets, memory/disposal, low-memory/mobile and unsupported in-process paths. Establish measured budgets before claiming off-thread support or a target population capacity.

Before implementation, capture the actual legacy/modern rule catalogs; prove current generator/datapack compatibility; select the first visible cohort and fence semantics; resolve hydrology and underground fluid seams; freeze dimension lifecycle and reference-supported behavioral providers. These are named project gates, not evidence already obtained. No new framework, physics engine or rule-language runtime is selected or installed here.

## Primary research references

- [Existing generator repository](https://github.com/zardoy/minecraft-worldgen) and the local 0.1.7 package metadata: reusable worker/datapack integration; version description is not proof of pinned modpack parity.
- [NeoForge biome modifiers, version 1.21.1](https://docs.neoforged.net/docs/1.21.1/worldgen/biomemodifier/): design reference for separating feature placement, spawn weights/groups, placement restrictions and density costs. It is **not** the specification for Forge 1.19.2 or 1.7.10 content.
- [Mojang Caves & Cliffs II release description](https://www.minecraft.net/de-de/article/caves---cliffs--part-ii-out-today-java) and [21w37a generation notes](https://www.minecraft.net/es-es/article/minecraft-snapshot-21w37a): noise caves, carvers and aquifers are distinct mechanisms. Snapshot numbers are historical evidence, not imported modpack constants.
- [Red Blob Games: terrain from noise](https://www.redblobgames.com/maps/terrain-from-noise/): original algorithm discussion for elevation/climate/biomes/placement. This proposal's module/policy pipeline is an architectural recommendation, not an existing library feature.
- [Red Blob Games: drainage-basin exploration](https://www.redblobgames.com/x/1723-procedural-river-growing/): primary exploration of river/terrain ordering and its difficulties. A useful design input, not a demonstrated production solution or a reason to adopt an unbounded algorithm.
- Local [extension contracts](../plans/2026-11-28-extension-contracts.md), [authority/worlds](../plans/2026-11-28-authority-and-worlds.md), [content integration](../plans/2026-11-28-content-and-integrations.md) and [dependency catalog](../../modpack-parity-spec/DEPENDENCY_CATALOG.md) remain the source/version/behavior closure framework.

> **END / NEXT:** review the five project boundaries in the companion program; after separate implementation authorization, prepare W0's smallest policy-and-playable-content slice. Existing source installs remain read-only; no asset manifests/rules or game code were generated by this research.
