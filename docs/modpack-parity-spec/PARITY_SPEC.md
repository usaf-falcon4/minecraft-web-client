# Web Minecraft parity specification

## Product objective and reference profiles

Provide the content and play behavior of both installed modpacks together as additions to the current web game, preserving the existing launch/play flow and complete local offline operation. Game-level feature-set checkboxes select content. Preserve reference identities, presentation, skins, materials, progression, recipes, machines, vehicles, weapons, mobs, structures, interfaces and configuration through explicit combined-game compatibility mappings. Each capability supports durable saves and a documented loading/unloading policy.

The [Superpowers offline extension design](../superpowers/specs/2026-11-28-offline-modpack-extension-design.md) records the confirmed product requirements and proposed implementation calls. The user agreed to all eight design choices for detailed planning. The functional review and its scenarios are part of the [current project plan](../superpowers/plans/2026-11-28-modpack-extension-program.md).

Use these source and product verification tracks:

1. **Voltz source reference** pins the observed 1.7.10 installation, local additions and patched variants for catalog/behavior comparisons.
2. **Create Guns and Boats source reference** pins the observed 1.19.2 installation, overrides, disabled Oculus state and visual packs.
3. **Combined expanded game**, the required product, runs both collections in one world. Its compatibility mappings and all supported checkbox combinations receive explicit integration tests. Source references remain separate research fixtures rather than separate mandatory games.

Do not update a reference to a newer upstream release during implementation. Current project pages may describe later content. Installed digests, project/file identity, effective settings and captured runtime behavior control comparison. The source versions differ in vanilla rules and serialization; record source differences and deliberate mappings into the existing game's host rules rather than pretending one world runs both vanilla engines simultaneously. [Voltz project](https://www.curseforge.com/minecraft/modpacks/voltz-community-modpack), [Create Guns and Boats project](https://www.curseforge.com/minecraft/modpacks/moocow).

## Definition of full parity

For every reference object or behavior, maintain a stable requirement ID and independent statuses for the following coverage dimensions:

- Identity and availability: registry ID, legacy numeric ID and metadata where relevant, object type, namespace, variants, enabled state, dependencies, and creative/search visibility.
- Acquisition and progression: crafting, machine processing, drops, loot pools, trades, spawning, world generation, quests, prerequisites, unlocks, and permissions.
- Appearance: geometry, UVs, texture variants, palettes and tints, transparency, connected textures, overlays, emissive materials, particles, animation, first-person rendering, third-person rendering, GUI and inventory icons.
- Behavior: state transitions, interaction rules, redstone behavior, resource costs, capacities, timing, rates, physical constraints, failure modes, damage, status effects, and numerical boundaries.
- Sound and feedback: sound events, variations, volume, pitch, attenuation, ambience, subtitles where present, HUD indicators, tooltips, and instructional scenes.
- Configuration and controls: reference defaults, effective settings, server authority, permissions, key mappings, controller/touch equivalents, and per-feature toggles.
- Persistence: item/block/entity serialization, NBT or equivalent payloads, reload, chunk unload/reload, dimension transfer, death, reconnect, upgrade, rollback, and unknown content preservation.
- Multiplayer: authoritative state, transactions, custom messages, interest management, prediction where needed, late joining, reconnect, ownership, access controls, and version mismatch handling.
- Lifecycle: install, dependency resolution, activate, quiesce, save, deactivate, reactivate, update, and remove, including release of CPU, GPU, audio, worker, UI, and network resources.
- Integration: every installed optional integration that actually activates, shared tags, overlapping resources, cross-mod machines, storage, equipment slots, world generation, and mutually affected player abilities.
- Delivery: provenance, source license and asset rights, distribution method, offline behavior, performance budget, evidence, and reproducibility.

Static file coverage, mod-list coverage, functional parity, visual parity, protocol compatibility, and performance are separate results. A single blended score cannot conceal missing mechanics. Percentages use frozen runtime requirement lists with explicit denominators. Unknown and untested entries never count as passing. A justified nonapplicable dimension needs an explanation tied to the reference behavior; removing a requirement changes scope and must be recorded.

## Current web client and proposed integration

The [current-state source assessment](CURRENT_STATE_AND_EXTENSION_PLAN.md) provides the more detailed readiness evaluation for this section. Existing entry points below are integration surfaces, not complete mod gameplay contracts. The [source ledger](SOURCE_REFERENCES.md) preserves exact baseline and installed-dependency anchors.

The inspected target uses TypeScript, React, Three.js through minecraft-renderer, Mineflayer/minecraft-protocol, and Flying Squid for its local server. Relevant existing seams are:

- `src/clientMods.ts` stores client mods in IndexedDB and supports main scripts, renderer modules, server plugins, settings, and activation/deactivation. Its dependency/hash contract is incomplete; use it as the entry point for a stronger package manager rather than creating a competing menu.
- `src/resourcePack.ts` loads textures, models and block states and provides resource-pack uninstall behavior. It contains a default-slot model and temporary server-pack storage; extend this to deterministic layered packages and ownership of resources.
- `src/customChannels.ts` provides custom models, interactions, recipe categories, waypoints and voice-related channels. Generalize these into negotiated capabilities; current channels are not proof of a Forge handshake.
- `src/createLocalServer.ts` starts Flying Squid. New mechanics need authoritative server extensions in local and remote modes, not client-only rendering scripts.
- `src/gameUnload.ts` provides game-level cleanup. Module-level cleanup needs its own ownership and transaction boundaries.
- `src/voice/voiceChat.ts` uses LiveKit; existing voice is not automatically the original Simple Voice Chat protocol.
- `src/react/inventory/PlayerModelViewer.tsx` resolves and displays player skins. Add armor, accessory, cosmetic and 3D skin-layer composition without replacing the existing identity path.
- `src/supportedVersions.mjs` explicitly removes 1.7 and 1.7.x. Direct Voltz server interoperability is a separate major task.

These are inspected foundations, not validated parity features. Do not modify the target repository until implementation is separately requested.

## Architecture decision

The proposed implementation extends the existing web-native local game with compatible content modules. TypeScript and, where measured beneficial, offline browser-compatible WebAssembly implement the contracts. Assets/reference data pass through an authoring pipeline into versioned local web packages. Original JARs remain pinned research inputs rather than executable browser packages.

The user has selected extension of the current app with offline local play. The proposed strategy is incremental services/modules around its existing host; a focused internal replacement remains a contingency after failed feasibility evidence. Hosted authority or a separately launched Forge runtime does not satisfy the requirement. Container, save/dimension and integrated-slice gates remain essential.

Maintain three boundaries:

1. **Reference tooling** captures the original versions, inventories, effective configs, state transitions, screenshots, audio, timings, and save artifacts in isolated copies of the installed packs.
2. **Authoring and conversion** resolves licenses, transforms eligible content, records provenance, validates dependencies and references, and emits reproducible browser packages. Its output is data plus approved web modules.
3. **Web runtime** loads validated packages and runs authoritative simulation, rendering, UI, persistence and networking through explicit services.

The app's local authoritative game host owns inventories, crafting, energy, fluids, kinetics, ammunition, projectiles, damage, AI, quests, moving structures, permissions and ownership. Local play uses native in-process/worker services. Larger workloads need local optimization and declared capacity envelopes, not an undeclared remote simulation fallback.

Do not treat a JVM-in-browser experiment or video streaming as the default architecture. Either changes deployment, offline behavior and performance assumptions substantially. If direct connection to existing Forge servers is required, plan a dedicated interoperability track: 1.7.10 protocol support, the correct Forge handshake for each profile, registry remapping, custom payloads, entity metadata, containers, tile entities and per-mod channels. A WebSocket-to-TCP proxy alone does not provide those semantics. Original official-server plugins and private server-side changes are not present in the supplied client files.

## Package and extension contract

Every future package manifest must declare:

- Globally unique package ID, semantic package version, schema version, engine/API compatibility, source game profile, source project/file IDs, source digests and build digest.
- Content namespaces, exported capability IDs, required and optional dependencies, conflicting capabilities, load ordering, singleton services and selected integration modules.
- Separate client, authoritative server, worker and authoring entry points. Record which packages can run fully offline and which require a service.
- Registries for blocks, items, fluids/gases, entities, dimensions, biomes, structures, recipes, tags, loot, equipment slots, effects, sounds, particles, GUI panels, commands, achievements and quests.
- Typed config schema with client/common/server/world scopes, defaults, ranges, live/restart policy, replication rules and migration functions.
- Asset manifest with role, geometry/material/texture dependencies, source digest, compiled digest, variants, color and tint rules, usage rights, attribution, ownership, intended memory, and streaming group.
- Save schema version, upgrade and downgrade policy, unknown-payload retention, stable IDs, worldgen compatibility version, and tested source save formats.
- Lifecycle policies, resource ownership, tests, budgets, feature flags and capability diagnostics.

No add-on should depend on arbitrary main-window globals as its stable API. Provide versioned services for events, scheduling, inventories, recipe execution, energy/fluid ports, kinetic graphs, transforms, equipment, effects, world access, UI, networking, storage and assets. Resource registration returns owned disposable handles. Optional integration packages activate only when both endpoints are available and compatible. Package updates must not silently move a world to a different ruleset.

Use profile-qualified canonical IDs internally to prevent legacy and modern objects with the same name from merging. Maintain explicit aliases back to the original IDs for display and migration. Never use a texture filename or an English translation key as a substitute for a registry ID.

## Loading and unloading requirements

Use an explicit lifecycle: discovered, validated, staged, activated, quiescing, checkpointed, deactivated, or failed. The staged-to-active transition is atomic across dependency closure, authoritative state, assets and clients.

At load, resolve exact versions and optional integrations; reject cycles, namespace conflicts and incompatible save schemas; compute the download and memory cost; load only needed resources; register data in a staging context; and activate at an authoritative tick boundary. A failed stage releases staged resources and leaves the previous profile usable. Multiplayer clients must agree on the required capability and ruleset digests before entering the world.

At unload, compute dependent modules and affected world objects. Stop new transactions; settle or cancel crafting and network operations; close related containers; release seats and controls safely; stop projectiles/vehicles only according to documented world rules; checkpoint state; detach systems; and release owned assets and listeners. A library cannot unload while an active dependent still needs its service.

Different unload classes must be visible:

- Visual/audio/UI modules may unload live if their ownership and fallback contracts permit it.
- Gameplay modules may unload live only after a proven quiesce/checkpoint sequence. Otherwise schedule the change for a safe world restart while preserving the user's selected profile.
- Terrain, dimensions, registries and reference physics backends normally require a world restart. Disabling a generator affects newly generated terrain only unless a separate migration is approved; existing chunks preserve their contents and generation version.
- Removed modules leave inert, reversible placeholders retaining original IDs and opaque item/entity/block payloads. They do not delete blocks, inventories, player equipment, dimensions or progress. Reload restores the objects and behavior. Export and backup preserve those payloads.

Cache eviction is separate from disabling content. Remove memory ownership first; remove downloaded bytes only when the user requests cache removal or a bounded eviction policy selects unused content. The requirement to load and unload does not imply arbitrary live removal of active machine logic without an intervening checkpoint.

## Rendering and asset requirements

Cover all indexed resources and all runtime-generated visuals. JSON item/block models, custom model loaders, Java-built entity geometry, OBJ/MTL and MCHeli models, multipart geometry, skinned animation, block-entity renderers, first-person hand poses and custom GUIs need separate conversion paths. A JAR with no model files can still generate extensive geometry in code.

Preserve texture dimensions, animation metadata, UVs, tile alignment, tint indices, biome colors, dye variants, packed colors, transparency/cutout behavior, fluid surfaces, emissive parts, particles, glint, held-item transforms, and view-dependent material behavior. Compare in a fixed neutral scene before applying scene lighting. Distinguish raw pixel color matching from final color-managed rendering. Connected glass, copycat/carved coverings and diagonal connections must preserve collision and selection shapes as well as appearance.

Create a complete appearance ledger for player skins, slim/classic body types, legacy skin layouts, second layers, 3D skin layers, armor, powersuit color/glow/transparency controls, equipped Curios artifacts, backpacks, death corpses, vehicle paints/liveries, machine dye colors, decorative variants and known cosmetic assets. Player skins are user identity inputs, not a finite set bundled in these modpacks. Essential entitlements and remotely supplied cosmetics require a separate obtainable catalog; do not invent or claim access to unavailable paid/server assets.

Shaders are independent optional profiles. Enumerate the installed BSL, Complementary Reimagined, Potato and Sildur settings, render passes, lighting, water, fog, shadows, sky, weather and post-processing. Port or recreate their selected visual behavior only through rights-compatible work. Forge/OptiFine GLSL packs are not assumed to execute unchanged in the browser renderer. Since Oculus is disabled by filename, installed availability and observed active shader behavior require separate reference captures.

Blockbench may be used for inspection, UV repair, rigging and manual recreation where automated conversion fails. Keep editable source models and export settings. It is not a runtime dependency and does not prove that converted models behave correctly in game. A new asset test application is specified in the verification plan; none is built during this planning task.

## Voltz gameplay requirements

**V1 Energy and processing.** Reproduce installed Mekanism Patched machine tiers, side configuration, upgrades, ore processing chains, gases, tanks, transporters, pipes, cables, storage, tools and generators actually registered. Reproduce Thermal Foundation materials, Thermal Expansion machines/dynamos/augments/portable equipment, Thermal Dynamics routing and filters, CoFH settings, Physica electrical behavior, and installed conversion ratios. Do not apply current Mekanism recipes or modern Thermal behavior to these versions.

**V2 Nuclear systems.** Treat Big Reactors, NuclearCraft 1.9g, and Physica Nuclear Physics as distinct systems. Enumerate multiblock validation, fuels, reactions, cooling, heat, waste, output, control/redstone/computer ports, explosions/radiation or other hazards actually enabled, and chunk persistence. Account for inventory and fluid conservation during construction, destruction and network disconnects. Exact fuel formulas and hazard parameters require version-matched reference traces.

**V3 Combat and defenses.** Inventory every installed ICBM explosive, missile, launcher, radar/support tool and enabled defensive interaction; Open Modular Turrets tiers, upgrades, target rules and access control; Physica Forcefields shapes, modules, permissions, resource use and projectile/explosion interactions; Vic's Modern Warfare firearms, magazines, attachments, aiming, recoil, reload and animated poses. Preserve source weapon values and supported actions without importing later releases' content.

**V4 Vehicles and travel.** Include MCHeli's observed 33 helicopter, 51 plane-folder, 12 tank-folder, 16 vehicle-folder and 229 weapon definition files. Folder names do not guarantee the physical category of every object; several plane-folder definitions describe boats or utility vehicles. Cover assembly/crafting, seating, mounts, flight/drive behavior, camera/HUD, fuel, repair, damage, collision, weapons, passengers, cargo and save/reload. Include Galacticraft Core, Galacticraft Planets and ExtraPlanets rockets, navigation, landing, oxygen, pressure/environment requirements, equipment, resources, dimensions, mobs, structures and progression that are present in this installation.

**V5 Storage and factory automation.** Include AE2 rv3-beta-6 channels, energy, network topology, cells, terminals, crafting CPUs, patterns, autocrafting, security and spatial/storage features where registered; ExtraCells fluid/storage additions; Wireless Crafting Terminal linking, charging and range; AE2 Stuff devices; MineFactory Reloaded machines, farming, animal/mob systems, fluids, rednet and installed integrations; Extra Utilities generators, utility items, pipes, transfer nodes and world features actually active; OpenBlocks utilities, tanks, XP handling, movement items and grave behavior; Iron Chests capacity/tier upgrades; and AOBD generated material integrations.

**V6 Building and controls.** Cover Chisel variants, Carpenter's Blocks covering/shape/dye data, Forge Multipart and Microblocks placement/collision/redstone occlusion, ProjectRed integration/transmission logic and colored/bundled wiring, and ProjectRed illumination. These systems must work inside shared block spaces rather than being reduced to decorative cube textures.

**V7 Programmable devices.** OpenComputers needs executable computers, cases, component networks, screens, keyboards, robots, power, storage, boot media, bundled software, event/timer behavior and supported integration components. The archive includes 267 Lua files and native Lua libraries. Provide a compatible isolated Lua runtime or a measured server execution service, quotas and persistent virtual disks. Merely drawing a terminal is not parity.

**V8 Experience and pack customization.** Include Biomes O' Plenty's version-specific terrain and resources, chunk-loading rules, dynamic lights, inventory sorting/refill, Waila, NEI and addons/NER, recipe conflict selection, quest engine/tasks/rewards/party progress, custom menu images/layout, VCM default-options behavior, resource override rules, and fair-play minimap restrictions. CraftTweaker/ModTweaker capabilities and configs remain in scope even though the installed scripts directory contains no files. Validate which default quest database is active before asserting the 699-node candidate graph is playable.

## Create Guns and Boats gameplay requirements

**C1 Kinetic industry.** Implement Create 0.5.1.h power sources, speed/direction/stress networks, clutches/gears, belts, item/fluid movement, processing recipes, sequencing, contraptions, assembly, trains, signals/stations/schedules, schematics and Ponder. Separately enumerate the installed additions from Connected, Dreams & Desires, Stuff & Additions, Misc & Things, Crafts & Additions, Alloyed, Diesel Generators, Liquid Fuel, Crystal Clear and Garnished. Add-on coverage cannot be inferred from core Create support.

**C2 Moving physics structures.** Valkyrien Skies, Eureka and Clockwork need moving block assemblies with coordinate transforms, body mass/inertia, contacts, buoyancy, applied forces, seating, collision/raycasting, passengers, assembly/disassembly, save/reload and multiplayer. Capture Eureka's stabilizing behavior rather than assuming it equals unrestricted realistic physics. Reproduce the installed Clockwork 0.1.13 wings, flaps, bearings, propellers, controls and registered components. Its current upstream content differs materially from this historical version. Include Sophisticated Storage compatibility on moving structures. [Eureka project](https://www.curseforge.com/minecraft/mc-mods/eureka-ships), [installed Clockwork release](https://www.curseforge.com/minecraft/mc-mods/create-clockwork/files/5171528).

**C3 Artillery and handheld weapons.** Cover Big Cannons 5.5.1 multiblocks, metallurgy/casting, boring/building, breeches, mounts, loading and aiming, ammunition, propellant, fuzes, recoil, failure conditions, audio/visual effects, and its bundled projectile-library behavior. Cover MrCrayfish's Gun Mod and Alloyed Guns as an effective combined data configuration. The two archives contain different values under shared gun paths; resolve actual resource precedence before freezing weapon specifications. [Big Cannons project](https://www.curseforge.com/minecraft/mc-mods/create-big-cannons).

**C4 Transport and railway extensions.** Include Immersive Aircraft vehicle types and upgrades available in 0.7.9, plus Steam 'n' Rails track/vehicle variants, switches, signals/controls and installed integrations. Interiors and Bells & Whistles add separate seating, fixtures, visual variants and interactive behavior that need independent testing on moving trains and ships.

**C5 Food and farming.** Cover Farmer's Delight, Farmer's Respite and Nether's Delight crops, ingredients, food effects, knives/tools, soil and processing devices; Central Kitchen and Slice & Dice automation; Garnished's installed historical content; and Smarter Farmers' villager behavior. Map every active cross-mod recipe and condition. Enchantment Industry additionally needs XP fluid, enchanting/printing/disenchanting and relevant storage/machine interactions from its installed version.

**C6 World and wildlife.** Include the 1.19.2 Biomes O' Plenty/TerraBlender worldgen profile; Alex's Mobs species, biome spawning, AI, interaction, breeding/taming, equipment, drops and special behavior; all seven installed YUNG structure overhauls; Quark's enabled modules; Supplementaries' enabled content; Nature's Compass search behavior; and Artifacts campsites, mimic encounter, loot, accessories and effects. Reproduce Fast Leaf Decay as gameplay and Falling Leaves as client presentation. They are different requirements.

**C7 Building and possessions.** Include Macaw's Doors, Windows, Fences and Walls; Diagonal Fences and Windows; Rechiseled and Rechiseled Create; Create Deco and Design n' Decor; Refurbished Furniture devices, interactions and decorative variants; Effortless Building modes and resource/permission handling; Sophisticated Backpacks/Storage tiers, upgrades, filters, dyes and nested inventory behavior; and Corpse ownership/recovery/death-skin rendering. Fusion supplies connected-texture capability, not a substitute block catalog.

**C8 Equipment and presentation.** Curios slots and ExpandAbility-backed abilities must work with every installed Artifacts item and other equipped items. Include the 3D skin layer, AppleSkin, Mouse Tweaks, JEI, Xaero minimap/world map, AmbientSounds, Sound Physics and shader selection behavior. Include Simple Voice Chat proximity/group/settings behavior and Essential's attainable social/world-sharing/cosmetic functions through explicit service contracts. Original service interoperability and inaccessible cosmetic catalogs remain separately unresolved; an equivalent replacement must be labelled as such.

The component dossier and content-candidate inventories expand these families. No family-level pass substitutes for object-level enumeration.

## Asset rights and distribution requirements

Track permissions separately for source code, textures, sounds, models, shaders, menus, logos, bundled dependencies and remotely served cosmetics. The two pack listings are All Rights Reserved; individual mods have their own terms. Local availability establishes a reference input, not blanket redistribution permission. Store source and derived digests with the distribution decision for each asset.

Several installed declarations differ from current project badges. Big Cannons 5.5.1 declares a mixed MIT and CC BY-NC-SA arrangement; the current project page shows MIT. Installed Valkyrien Skies metadata declares Apache-2.0 while the current repository lists LGPL-3.0. Resolve these at the exact file/commit and component level. Unclear assets remain tracked and block an exact distributable visual-parity claim until permission or an approved alternative is established. Recreation can preserve function with original art, but that is a documented visual divergence rather than exact original-asset parity. [Current Big Cannons source](https://github.com/rbasamoyai/CreateBigCannons), [current Valkyrien Skies source](https://github.com/ValkyrienSkies/Valkyrien-Skies-2).

## Completion and future extension

Release the combined expanded game only after its runtime content/integration ledgers and supported feature configurations pass verification. Recheck source digests, rights, saves, lifecycle and performance. Keep known gaps visible. Local alternative behavior cannot be marketed as identical original-service interoperability, and visual approximations cannot pass as exact original assets.

Add future packs through the same manifest, registry, service, asset, migration and conformance contracts. New modules should add content and capability adapters without hardcoding their identities into the renderer, inventory UI or base world loop. Preserve extension examples, schema migrations, dependency diagnostics and compatibility tests as part of the eventual developer documentation.
