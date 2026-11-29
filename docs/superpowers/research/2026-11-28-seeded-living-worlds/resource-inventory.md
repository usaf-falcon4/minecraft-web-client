# World resource inventory and acquisition map

This is an engineering inventory of useful resources found and data still required. It is not a complete extracted game dataset. [sources.json](sources.json) records selected sources, inspected versions/evidence classes, ten local file hashes and package identities. All 65 target biome JSON definitions were retrieved and summarized in [biome-research.json](biome-research.json); the [coverage ledger](coverage-ledger.md) distinguishes that declaration inventory from incomplete executable rules and transitive content. No JAR, sound archive or modpack registry was imported in this research.

## Pinned starting points

| Profile | Evidence in hand | Still needed before exact implementation |
|---|---|---|
| Java 1.21.4 | mcmeta data commit `277751c76153ac1a084813188ac7ceea2028b625`; all 65 biome declarations summarized, three dimension types, version/noise metadata, tree placement, village set and buried-treasure sample; target mapping signatures | Authorized actual client/server artifact hashes, target implementation/oracle, expanded climate table, complete reachable registry/codecs and content admission |
| Java 1.21.1 | Inspected Java at `414d16968de22d168f6b636a9e8d1f80401161d7` | Architectural comparison only; do not fill 1.21.4 unknowns silently |
| Java 1.19.2 | Version-tagged sample biome/dimension/village JSON and Yarn symbol indexes | Resolve immutable commits; pinned Create Guns and Boats effective mods/config/registries and reference traces |
| Java 1.7.10 | Existing repository Voltz research, outside this new source inspection | Legacy worldgen/biome pipeline, pack-specific source/config/registration; mcmeta history beginning at 1.14 cannot supply it |
| Existing browser worlds | Code snapshot `fdd0d926...`; installed generator/server package identities and hashes | Actual cached input-JAR version/hash and each world's effective content order, runtime state and generation provenance |

The 1.21.4 metadata reports data version 4189, protocol 769, data-pack format 61 and resource-pack format 46. They are separate numbers with different uses. [Pinned metadata](https://github.com/misode/mcmeta/blob/277751c76153ac1a084813188ac7ceea2028b625/version.json).

## Required resource families

Paths below describe expected target-version registry families; schema and directory names need explicit adapters for earlier releases. “Acquire” means future tooling work, not files already extracted here.

| Resource | Acquire/retain | Required runtime or validation behavior |
|---|---|---|
| Version/artifact metadata | Official version JSON, artifact URL, published digest, independent SHA-256, loader/mod list, effective config | Detect cached wrong-version bytes; separate protocol, data, algorithm and presentation identities |
| Registry reports | Blocks/states/properties, biomes, entities, fluids, items, sounds and IDs; post-load modded reports | Canonical names for comparison; target protocol IDs only at transport boundary |
| Dimensions/presets | `dimension`, `dimension_type`, world presets; height/min Y, logical height, coordinate scale, skylight and environmental flags | No Overworld-only assumptions; stable dimension IDs and per-dimension chunk/entity/POI storage |
| Noise/density | `worldgen/noise`, `density_function`, `noise_settings`, all referenced graph nodes and surface rules | Executable node-type coverage, RNG/float/overflow fidelity, reference sample probes |
| Biome sources/climate | Source settings, multi-noise presets plus expanded matching Java parameter tables | Quart coordinate sampling, Y/depth, interval/nearest/tie semantics; preset JSON can be only a reference |
| Biomes/effects | `worldgen/biome`: climate properties, precipitation, visual effects, particles, sound policy, generation/spawn references | Schema adapter, biome-at-position, effect blending separated from game rules |
| Configured carvers | Carver definitions, masks/probabilities and step registration | Execute target code; compare against density/noise-cave stage separately |
| Configured/placed features | Trees, vegetation, ores, springs, lakes and feature graphs; ordered placement modifiers/predicates | Preserve step and modifier order; transitive reference closure; cross-chunk writes |
| Structures | Structure and structure-set definitions, spacing/salt, biome tags, terrain adaptation, jigsaw pools, processors, NBT templates | Candidate selection is not actual assembly; structure influence, entities, block entities and special spawn overrides |
| Tags | Block/fluid/entity/item/biome/structure tags with pack priority, replacement and references | Resolve exact membership before rules; edits/config cannot change a saved world's generation implicitly |
| Loot/recipes | Target `loot_table`, recipes, predicates/item modifiers and referenced functions | Seeded/deferred loot, inventories and opened state persist; cooking/chest subset is not full coverage |
| Population rules | Biome category weights/groups/costs, spawn restrictions and structure/special sources | Initial vs natural vs structure vs spawner reasons; light/collision/caps/player distance/eligibility |
| Entity definitions/AI | Attributes, dimensions, movement, sensors/goals/brain, interactions, variants, loot and despawn policy | Behavior dossiers and target Java traces; these are not all declarative vanilla JSON |
| POIs/settlements | POI types, palette scanning, reservations/tickets, schedules, job/trading/raid state | Add/remove beds/workstations updates ownership and persists; settlements are more than a structure |
| World processes | Game rules, clocks, scheduled/random block/fluid ticks, block-entity state, weather/lightning | Loaded/simulated chunk policy, pause/resume, event sequencing, authority and save transactions |
| Sound definitions | Asset-index metadata, `sounds.json`, event aliases, variants/weights, stream/preload/category/subtitle/attenuation fields as supported | Resolve through existing sound map; audit recursive event refs and playback cancellation |
| Audio policies | Biome loops/additions/mood/music plus block/entity/weather/underwater triggers | Versioned client policy and semantic gameplay events; no shared terrain RNG |
| Render/animation | Blockstates/models/textures/animation metadata, entities/particles, event animations | Existing renderer/modpipe routes; an audible event or animation must correspond to actual state |
| Data-pack executable content | Functions, predicates, advancements and scripts if profile actually supports them | Explicit support list; loading worldgen JSON does not imply all command functions or arbitrary Java mods execute |
| Reference corpus | Setup/version/hashes, seeds, coordinates, stages, neighborhoods, request histories, ticks/actions, expected semantic output | Freeze before fitting; retain raw restricted evidence in ignored locations, tracked original metadata/judgments only |

Representative inspected data: [Overworld noise settings](https://github.com/misode/mcmeta/blob/277751c76153ac1a084813188ac7ceea2028b625/data/minecraft/worldgen/noise_settings/overworld.json), [tree placement](https://github.com/misode/mcmeta/blob/277751c76153ac1a084813188ac7ceea2028b625/data/minecraft/worldgen/placed_feature/trees_plains.json), [village structure set](https://github.com/misode/mcmeta/blob/277751c76153ac1a084813188ac7ceea2028b625/data/minecraft/worldgen/structure_set/villages.json). The table above is an original requirements map, not an assertion that every listed resource is present or implemented.

## First eight biome scenarios

These are proposed test slices, not the complete target biome universe. Their declarations and the other 57 target biome JSONs were retrieved and summarized; Pale Garden behavior was also checked in official release notes. Exact executable behavior still requires target implementation/oracle evidence before expected constants are written.

| Biome | Why include it | What the scenario must establish |
|---|---|---|
| Plains | Common spawn and resource baseline | Safe spawn, generated vegetation, appropriate initial/natural populations, daytime/nighttime change |
| Forest | Dense features and occlusion | Cross-chunk trees, collision/pathfinding around vegetation, correct local biome and presentation |
| Desert | Dry environment | Precipitation/environment predicate, species restrictions, light behavior; do not reuse creative sandstorms |
| Snowy plains | Cold environment | Height/temperature/sky-dependent snow/ice and relevant variants/rules |
| Swamp | Wet and special spawning | Water/surface distinction, exact target slime/special conditions, effects |
| Ocean | Three-dimensional fluid habitat | Submerged vs shore rules, water creatures, fluid/collision/underwater sound |
| Lush caves | Underground biome | Same X/Z differing Y, cave placement, relevant creature restrictions, biome music |
| Pale garden | Recent version-specific behavior | No natural animals; block-state-driven ambience and music behavior; target placement table required |

Do not claim one “mob per biome.” Species use overlapping tags, dimensions, structures, light, fluids and special predicates; some inhabitants originate from templates/events instead of natural biome selection. [Target lush-caves data](https://github.com/misode/mcmeta/blob/277751c76153ac1a084813188ac7ceea2028b625/data/minecraft/worldgen/biome/lush_caves.json), [Pale Garden release behavior](https://www.minecraft.net/en-us/article/minecraft-java-edition-1-21-4).

## Proposed normalized records

These are original contracts to implement, not generated manifests or copies of vanilla data.

- `WorldDescriptor`: immutable seed/profile/generator/content/settings identity plus save schema. Packs are ordered and content-addressed. Presentation identity remains separate unless a resource affects gameplay.
- `BiomeDefinition`: namespaced ID; source-version climate/precipitation properties; effects/audio references; ordered carvers/features; category spawn entries/costs. Keep vanilla fields through version adapters rather than inventing cross-version defaults.
- `RuleEvidence`: profile, source ID, artifact/hash, source path/symbol, observation method (`implementation`, `data`, `oracle`, `mapping`, `hypothesis`), rule/fixture IDs, rights status, capability status and unresolved conditions.
- `GenerationResult`: world identity hash, dimension, chunk coordinates, completed stage/revision, semantic palette, biome palette, height/light, generated block entities/structure metadata, population intents. Worker arrival never authorizes overwriting newer live state.
- `WorldCheckpoint`: revision/tick, mutable chunks/entities/UUIDs, population markers, POIs, clocks/weather, pending ticks and simulation RNG streams. Audio playback handles are client resources, not serialized world state.
- `CapabilityRow`: profile × registry/rule/feature ID × implementation status × oracle evidence × presentation/rights/performance axes. `unsupported`, `unverified`, `failed` and `verified` are distinct; missing rows do not disappear from a percentage denominator.

## Acquisition sequence

1. Lock the profile and official source artifact metadata; verify actual bytes before any cache is reused. Keep source installs read-only.
2. For vanilla, use bounded repository tooling to derive allowed metadata and reference probes. Design/admit that tooling first; do not hand-copy game source or datasets into tracked files. Resolve and hash dependency closure, effective load order and executable codec support.
3. For modpacks, run existing `modpipe` bounded jobs for all asset bytes and its worker/judge flow. Add a tooling-gap finding if runtime registries or behavior data cannot be captured; do not bypass the pipeline.
4. Study the exact version's implementation with already available, approved tools; record independent summaries and source symbols. New decompilers/frameworks/dependencies need repository tool vetting before installation.
5. Build controlled Java reference worlds in disposable copies, never the original pack installs. Separate post-generation snapshots from later random/fluid ticks. Capture game actions/state, audiovisual output and loaded-chunk histories.
6. Close missing IDs/codecs, rights, runtime and performance gates separately. Exporting JSON or locating a village candidate is not evidence that the game feature works.

Public source links and declared licenses are discovery evidence, not a blanket permission to ship Mojang assets, decompiled source or third-party mod content. The deliverable's resource catalog intentionally keeps URLs, provenance and original summaries without distributing those files.
