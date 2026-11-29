# Completeness, reactions and world size

This ledger answers whether the research contains every biome's reactions, weather, animals, treasure, effects and animations. **The biome declaration inventory is complete for the selected version; the executable living-world inventory is not.** No runtime capability is certified by this research.

## What is actually in hand

All 65 Java 1.21.4 biome JSON definitions were retrieved from pinned data commit `277751c76153ac1a084813188ac7ceea2028b625`, parsed and summarized. [biome-research.json](biome-research.json) records each biome's source/blob identity, climate/precipitation fields, declared spawn species by category, music/ambient references and generation-reference counts. It links every complete original declaration, including weights/groups and detailed references not duplicated in the summary.

[coverage-index.json](coverage-index.json) records the complete biome identifier universe and category sizes from the versioned registry summary: 65 biomes, 149 entity types, 1,651 sound events, 34 structures, 20 structure sets, 204 configured features, 238 placed features, 1,237 loot tables and 112 particle types. Entity types include non-animals; loot tables include blocks/entities/gameplay, not only treasure; sound events are not a count of audio recordings. These are identifiers, not counts of completed features. [Registry summary](https://github.com/misode/mcmeta/blob/1.21.4-summary/registries/data.json).

The [source catalog](sources.json) contains 170 selected records across Java code, mapping indexes, data, implementations and documents. A fetched declaration is not proof that its references or executable behavior work in the browser. The [runtime](runtime-rules-recon.md) and [animation/loot](animation-loot-recon.md) supplements trace further method bodies; [agent readiness](agent-readiness.md) identifies concrete missing prerequisites.

## Coverage by system

| System | Research in hand | Incomplete closure before claiming full support |
|---|---|---|
| Biome definitions | All 65 target declarations; original structured summary and source identities | Effective datapack overrides, complete transitive references and runtime codec coverage |
| Terrain/caves | Staged Java architecture, target noise/surface data, installed generator source | Exact target numeric fixtures, expanded climate table, all relevant feature/carver/structure algorithms and generation histories |
| Animals/monsters | All declared biome spawn candidates; representative vanilla spawn implementation and framework patterns | Every species predicate/variant, initial/natural/structure/event/spawner sources, caps, despawn and initialization traces |
| Reactions/AI | Spawn/goal/POI architecture and selected source patterns | Species × stimulus × state/action matrix, priority/cooldown/pathfinding decisions, persistence and observable effects |
| Weather/environment | Target dimension fields; every biome's precipitation/climate declarations; custom app weather inspected | Exact natural scheduling, sky/temperature/light effects, lightning, freezing/snow accumulation, fire/crops/fluids and special entity reactions |
| Treasure/loot | Structure and loot resource map, current app subset, inspected buried-treasure definition | Complete referenced loot functions/predicates/pools, placement/map discovery, deferred RNG, luck/context and once-only container state |
| Effects/sound | All biome effect/music/ambient references summarized; official block-driven ambience example; current sound system | Complete sound/particle assets and state-dependent client/gameplay triggers, timing/attenuation/mixing/subtitles and offline lifecycle |
| Animations | Inspected Java quadruped/creeper pose-gait examples; existing renderer/modpipe paths identified | Target-version per-entity action/pose state, blends/timing, attack/hurt/death/special moves, particles/audio synchronization and actual motion evidence |
| Persistence/authority | Existing save/legacy paths inspected; proposed transactional model | Executed migration/reload/reconnect/chunk lifecycle and one-authority tests |
| Size/performance | Target dimension bounds and border-source pattern; coordinate-key collision identified | Actual supported client extent, far-coordinate render precision, device memory/frame/tick/startup and storage behavior |

Empty natural spawn lists do not mean no life: special blocks, structures and events can create entities outside those lists. Likewise a precipitation flag does not mean rain reaches a cave or every cold biome always snows. Treasure belongs to structures/containers and rule contexts as well as locations. An animal model/texture does not establish its animations or behavior.

## Reaction and animation completion contract

For each declared entity/block/feature, list applicable stimuli: proximity/sight/sound/vibration; target or faction; interaction/food/tool/item; damage/projectile/explosion; light/day/night/weather; water/lava/fire/freezing/fall; breeding/taming; POI/home/work; structure/event triggers; unload/reload and death. Record source version/symbol, prerequisites, priority, timer/RNG, authoritative outcome, animation/particles/audio, saved state, fixture and result. Inapplicable entries need an evidence-backed reason; unknown entries stay unknown.

For each supported entity action, record model/rig, animation driver (Java procedural method, keyed clip or other source), input state, pose/event ID, duration/loop/transition, interruptibility, locomotion/root-motion policy, audio/particle markers and reduced-visual-intensity behavior where applicable. Do not invent an enumerable vanilla animation JSON collection when behavior is computed by Java. The inspected gait examples establish that distinction only; their 1.21.1 formulas do not certify target 1.21.4 models. [Quadruped code](https://github.com/Soumeh/1.21.1-Deobfuscated/blob/414d16968de22d168f6b636a9e8d1f80401161d7/minecraft/src/net/minecraft/client/render/entity/model/QuadrupedEntityModel.java), [creeper code](https://github.com/Soumeh/1.21.1-Deobfuscated/blob/414d16968de22d168f6b636a9e8d1f80401161d7/minecraft/src/net/minecraft/client/render/entity/model/CreeperEntityModel.java).

The buried-treasure example includes multiple pools, weights/count functions and a named random sequence. Reading its item names is insufficient to reproduce container generation and persistence. [Target loot definition](https://github.com/misode/mcmeta/blob/277751c76153ac1a084813188ac7ceea2028b625/data/minecraft/loot_table/chests/buried_treasure.json).

## World-size contract

| Quantity | Proposed target or observed data | Current evidence boundary |
|---|---|---|
| Logical horizontal extent | Proposed centered X/Z bounds [-29,999,984, +29,999,984), width 59,999,968 blocks each axis, approximately 60 million × 60 million | Border pattern inspected in 1.21.1 Java; exact 1.21.4 containment/default border needs target oracle. This is a proposed supported domain, not measured client capacity |
| Chunk footprint | 16 × 16 blocks horizontally; vertical sections and full column bounds follow dimension profile | Generate, load and save on demand; never allocate the full logical world |
| Overworld | Minimum Y -64, height 384, highest stored block Y 319; logical height 384 | Inspected target dimension JSON |
| Nether | Minimum Y 0, storage height 256, highest stored block Y 255; logical height 128 | Storage/build range, normal generation and logical height are different concepts |
| End | Minimum Y 0, height/logical height 256, highest stored block Y 255 | Inspected target dimension JSON |
| Active simulation/render area | Finite configurable distances and bounded worker/cache ownership around relevant players | Logical extent is independent of active memory/work; device presets require measurement |
| Practical saved-world size | Explored/modified chunks and entities consume persistent device storage | Browser/device quotas differ; no universal safe save size is established. Quota failures must preserve last committed state and report clearly |

Sources: [border implementation](https://github.com/Soumeh/1.21.1-Deobfuscated/blob/414d16968de22d168f6b636a9e8d1f80401161d7/minecraft/src/net/minecraft/world/border/WorldBorder.java), [target border symbols](https://mappings.dev/1.21.4/net/minecraft/world/level/border/WorldBorder.html), [Overworld type](https://github.com/misode/mcmeta/blob/277751c76153ac1a084813188ac7ceea2028b625/data/minecraft/dimension_type/overworld.json), [Nether type](https://github.com/misode/mcmeta/blob/277751c76153ac1a084813188ac7ceea2028b625/data/minecraft/dimension_type/the_nether.json), [End type](https://github.com/misode/mcmeta/blob/277751c76153ac1a084813188ac7ceea2028b625/data/minecraft/dimension_type/the_end.json).

W1 must prove cache/session uniqueness and stable rendering/movement near distant coordinates, negative limits and the proposed border. The installed key collision at chunk pairs (0,65536)/(1,0) blocks a full-extent claim until tested and repaired at source. Geometry sent to GPU needs a precision strategy that preserves visible block-scale detail far from origin; a correct seed/noise calculation alone does not provide it. Border crossings, teleports, dimension scaling, storage quota and stale worker results each require their own safe behavior.

## What “enough research to build” means

There is enough architecture, source evidence and declarative biome inventory to specify and begin a bounded implementation after authorization. There is not yet an independently verified, exhaustive behavioral/animation/asset dataset for all Minecraft content. W0 locks the missing denominator and reference corpus; W1–W6 close named parts. No code is authorized by this document, and a research/planning sign-off cannot promote missing evidence to completed gameplay.
