# Minecraft dependency decisions and performance plan

## Decision summary

The required product is now confirmed as a combined extension of the existing app with complete local offline play and the same launch flow. The [Superpowers design](../superpowers/specs/2026-11-28-offline-modpack-extension-design.md) governs architecture and proposed toggle behavior. A hosted service is not a fallback for a required local mechanic. The original installations remain source references, not separate mandatory products.

Retain all observed gameplay and presentation requirements. Replace Java-specific dependency implementations with a small set of web-native services. Keep original dependency versions in the reference environments so their behavior remains measurable. A dependency may be unnecessary as browser code while its effects remain mandatory for parity.

The recursive inventory found 233 archive nodes: 156 top-level JARs, including disabled Oculus, and 77 nested occurrences. It captured 339 dependency declarations and 136 native-library paths. There are no unresolved required target IDs among the modern declarations after matching static metadata, but **version ranges, actual selected embedded versions, legacy annotations, bootstrapping and runtime activation remain unverified**. This is not a declaration that the original installations are dependency-correct. [Raw dependency reconnaissance](evidence/dependency-recon.json).

Forge declares dependency side, version range, requiredness and ordering in mods.toml. Those are different fields and must remain separate in the reference graph. An ordering relationship is not automatically a browser service requirement. A current project dependency is not automatically part of a historical version. [Forge mod metadata documentation](https://docs.minecraftforge.net/en/1.19.x/gettingstarted/modfiles/).

## Dependency verdict vocabulary

- **Keep content and replace runtime**: the module exposes player-visible objects or behavior. Recreate those objects, but do not ship its Java runtime.
- **Keep capability and replace implementation**: a library supplies an ability, format, service or integration needed by content. Provide a tested web service with the relevant semantics.
- **Reference only**: Java loaders, patch injection, language support or packaging machinery remain in the reference installation and are unnecessary in a web-native runtime.
- **Optional integration**: implement only when both endpoints occur in the selected reference profile and the integration activates. Record absent endpoints; do not download them merely because a metadata file names them.
- **Optional visual or service profile**: retain selectable functionality and a separate parity status. It need not increase baseline gameplay download or simulation cost.
- **Blocked on reference or rights**: preserve the requirement with an explicit reason. Do not reinterpret it as unnecessary.

These verdicts apply to the proposed web-native architecture. Direct Forge-server compatibility would still need protocol and capability adapters for the effects of the original dependencies.

## Voltz dependency reconnaissance

**Forge, FML, LaunchWrapper, ASM and core transformers** are reference-only infrastructure. Implement explicit web registries, lifecycle hooks, event ordering, recipe rules and message schemas. Recreating bytecode patch injection provides no player value in a TypeScript engine. Legacy @Mod annotations, manifest core-plugin declarations and reflection need source/runtime inspection before the dependency graph is complete.

**CodeChickenCore and CodeChickenLib** provide shared legacy utilities used by the NEI/ChickenChunks/multipart ecosystem. Replace their relevant rendering, item/container, world access and event contracts with host services. Preserve NEI and chunk-loading content in their respective modules. Do not remove ChickenChunks simply because its supporting library has no gameplay items.

**Forge Multipart, Minecraft Multipart Plugin and Forge Microblocks** are content-bearing dependencies. Keep shared-space placement, microblock shapes, covers, selection/collision, occlusion and redstone behavior. ProjectRed wiring and compatible blocks rely on them. A normal cube-only renderer is insufficient. Consolidate the implementation under one multipart service but keep each original content ID and behavior.

**CodingLib and MrTJPCore** are legacy support infrastructure for the installed ecosystem. Keep the event, data, math, configuration and network capabilities that actually activate; replace their Java implementations. Identify their consumed APIs from the pinned source or annotation/runtime analysis before deciding which services can be omitted.

**BDLib** supports AE2 Stuff. Its installed filename is `bdlib-1.7.10-1.9.8-GTNH.jar`, not a guessed latest upstream library. Replace the configuration, GUI, machine and network support consumed by AE2 Stuff. Keep the actual AE2 Stuff devices. **p455w0rd's Library** similarly supplies support for the Wireless Crafting Terminal; preserve terminal behavior while replacing common Java utilities.

**CoFH Core** is not safely classified as only plumbing: retain configured world generation, shared materials/features and energy conventions that become visible through the installed Thermal/MFR integrations. Replace the Java infrastructure with explicit worldgen, resource and energy contracts. **AOBD** also generates content and recipes dynamically; it needs a generated-material ledger rather than being discarded as a compatibility helper.

**Numina Patched and Player API** supply powersuit configuration, rendering/player hooks and support behavior. Preserve the patched movement/animation outcomes and powersuit modules; replace the general Java player-hook mechanism. Record **OptiFine Fixer** as a targeted compatibility patch, not as evidence that OptiFine itself is installed. No OptiFine JAR was observed in the scanned mods tree.

**OpenModsLib** supports OpenBlocks and its integrations. Replace relevant events, inventories, fluids, GUI, geometry and persistence APIs; retain every active OpenBlocks object. **VoltzEngine** includes reusable content as well as support functions: determine which materials and systems it conditionally registers for ICBM and other consumers before trimming it.

**Physica Core, Forcefield and Nuclear Physics** are separate physical artifacts, but the core metadata lists multiple Physica components. Do not count metadata declarations as proof every submodule is active. Preserve their actual electrical, forcefield and nuclear outputs; verify runtime ownership before allocating implementation packages.

**MicdoodleCore** supports Galacticraft's loading and behavior. Its core transformation machinery is reference only; the world, player-equipment, dimension-travel and compatibility effects must be explicit in the web engine. The launcher labels RN Volts Galacticraft Reup and Space Explore!!!! map to installed Galacticraft artifacts, not unrelated new content catalogs.

**CraftTweaker and ModTweaker** provide recipe/configuration extension capability, including nonstandard machine handlers. No loose script files were observed under this instance's scripts directory. Preserve the selected effective recipes and an extensible declarative recipe/patch API; do not require a full ZenScript implementation for these exact installed profiles unless scripts or supported user-script compatibility become an explicit reference requirement.

**OpenComputers native Lua libraries** cannot execute in a browser as Windows/Linux/macOS binaries. Retain the selected Lua language and virtual-machine behavior through a compatible browser runtime or authoritative server service. Validate integer/number semantics, coroutines, instruction quotas, component calls, timers, file systems and save/resume. Lua 5.2 versus 5.3 is a behavior decision, not a cosmetic choice. The archive includes both native families.

## Create profile dependency reconnaissance

**Create includes Flywheel and Registrate.** Create 0.5.1.h bundles Flywheel 0.6.11-22; Effortless Building also bundles Flywheel 0.6.10-20. Freeze the actual selected reference version and inspect JarJar constraints. Replace Flywheel's efficient rendering capability with batched/instanced rendering in the web renderer. Registrate's Java registration/build helpers are reference only; compiled IDs and data remain content requirements. Installing another standalone Flywheel because a modern guide mentions it would risk a different reference. [Create project](https://www.curseforge.com/minecraft/mc-mods/create), [Flywheel source](https://github.com/Engine-Room/Flywheel).

**Big Cannons includes Ritchie's Projectile Library.** The installed JAR bundles `ritchiesprojectilelib-2.0.0-dev+mc.1.19.2-forge-build.181.jar`. Keep ballistic integration, collision, penetration, damage, projectile persistence and event semantics through an authoritative projectile service. Do not declare this dependency missing just because there is no standalone file in the mods directory. Inspect its pinned code/config before assigning exact numbers or assuming modern Big Cannons projectile behavior.

**Artifacts includes ExpandAbility 7.0.0 and requires Curios.** Keep equipment slots, slot rules, equipped rendering, synchronized attributes, movement/fluid abilities and equip/unequip cleanup. ExpandAbility is a capability dependency, not extra loot content; the Artifacts items remain their own content. Curios' GUI is visible behavior and must also be covered. [ExpandAbility source](https://github.com/florensie/ExpandAbility), [Curios project](https://www.curseforge.com/minecraft/mc-mods/curios).

**Citadel and GeckoLib** provide entity model/animation capabilities. Retain the used model formats, rigs, animation transitions, interpolation and effects; support Java-generated geometry too. Replace unused Java integrations. Determine which installed consumers actually use each capability instead of shipping both complete animation engines by default. Alex's Mobs behavior remains server-side work; an animated model does not supply AI. [Citadel](https://www.curseforge.com/minecraft/mc-mods/citadel), [GeckoLib](https://www.curseforge.com/minecraft/mc-mods/geckolib).

**Sophisticated Core** supports both Backpacks and Storage, including inventories, upgrades and experience fluid. Keep a single shared transactional inventory/upgrade service with mod-specific capacities, filters, color rules and storage IDs. Keep the Valkyrien compatibility module's transformed-position, synchronization and persistence fixes when storage is on ships; do not make it a no-op just because a common inventory service exists.

**TerraBlender** supplies biome integration for Biomes O' Plenty. Keep biome placement and blending semantics through the profile world generator. It is unnecessary as a Java library but necessary as observable terrain behavior. **YUNG's API** supplies shared structure generation helpers used by all seven installed overhauls. Consolidate shared template/jigsaw/placement services without dropping any of the overhauls' structure pieces, loot, progression or generation rules.

**AutoRegLib** supports this Quark 1.19.2 generation; current Quark's Zeta dependency is not part of this reference. Preserve enabled Quark modules and any generated interactions. **Moonlight** similarly supports Supplementaries' model, GUI, recipe, inventory and integration behavior; Supplementaries is a large content module, not a library-only row.

**Framework** supports MrCrayfish's gun/furniture systems, including network/data/model capabilities. Preserve the model extensions and authoritative interaction rules actually used. **Architectury, CreativeCore, Cloth Config, Puzzles Lib, SuperMartijn642 Core Lib and Config Lib** are shared platform/configuration/UI/data support libraries. Reuse host services where possible while retaining defaults, ranges, synchronization, widgets and behavior their content consumers expose. They should not each duplicate settings infrastructure or event buses in the browser.

**Fusion** provides extended model and connected-texture behavior. Keep supported material/rendering semantics and the participating blocks' connection rules. It is not safe to drop it merely because the library itself has few textures. **Create Dragon Lib** is bundled by Central Kitchen at 1.4.3 and Enchantment Industry at 1.4.4; reconcile selection and shared recipe/fluid utilities before implementing those consumers. **SpectreLib** is bundled by Comforts and needs only the consumed configuration/support contract.

**MixinExtras** appears in multiple nested versions, often with another nested JAR inside its Forge wrapper. These are occurrences, not dozens of different gameplay systems. Its bytecode-injection implementation is reference only. Preserve final patched behavior in explicit engine services and ordering; do not port a mixin mechanism merely to reproduce its packaging.

**Kotlin for Forge**, Kotlin standard libraries/reflection/coroutines/serialization, Jackson/CBOR modules, Dagger/javax.inject, Classmate, Commons Collections/Math, JOML, JSON-schema tools, zjsonpatch, and other shaded Java utilities are generally reference-only implementations. Keep the data representations, algorithms, validated schema behavior, numerical assumptions and serialization compatibility needed by consumers. Use existing browser math, serialization, dependency composition and asynchronous execution services where they meet the measured contracts. Do not bundle a JVM standard library just because the original mod is written in Kotlin.

**Immersive Aircraft's mXparser** is an embedded expression engine. Inspect the actual expressions, functions, precision, error cases and license before deciding whether an expression parser is needed. If the reference only consumes a bounded expression grammar, implement or choose that tested grammar; arbitrary Java parser compatibility is not automatically a game requirement.

**Valkyrien Skies includes Krunch JNI native binaries** for Windows, Linux, macOS and ARM Linux. Those native files are not browser-loadable WebAssembly. Physics is therefore a major capability replacement, not a drop-in Java dependency. Evaluate a browser/WASM or server-side physics backend against collision, buoyancy, constraints, inertia, moving-block transforms and repeatability fixtures. A different engine is not presumed numerically equivalent. Keep this feasibility gate ahead of mass vehicle content authoring.

## Optional dependencies that should stay absent

Resolve optional metadata edges against the selected profile rather than recursively installing every named mod. Big Cannons names Copycats and FramedBlocks as optional targets; they were not observed as standalone or nested mod IDs in this inventory. Central Kitchen names Environmental and Upgrade Aquatic as optional targets; they were not observed either. Their integrations require a reference activation check, not automatic expansion of the pack.

Legacy NEI Addons and MFR metadata also list integrations with many uninstalled mods. Build an active integration ledger from actual registry and runtime initialization results. Preserve inactive integration declarations for future extension, but omit their runtime code and content download from the exact installed profiles.

Configs for ComputerCraft, Flan's Mod, dynamic_lights_reforged and other names can survive after mods are removed. A config filename alone is insufficient proof of an installed feature. Better Questing's 699-node candidate database references many absent content namespaces. These references are unresolved content conditions, not authorization to add all those mods.

## Optimization mods and browser replacements

**Rubidium** optimizes Java chunk rendering; replace its results with measured chunk batching, efficient mesh construction, culling and draw-call reduction. **Canary** optimizes Java server behavior; reproduce correct simulation with efficient scheduling and data structures. **Lightspeed** reduces Java launch work; deliver a fast web boot and lazy modules. None of their Java patch implementations is necessary for a web-native engine, and none grants permission to change game rules to improve benchmarks. [Rubidium](https://www.curseforge.com/minecraft/mc-mods/rubidium), [Canary](https://www.curseforge.com/minecraft/mc-mods/canary), [Lightspeed](https://www.curseforge.com/minecraft/mc-mods/lightspeedmod).

**Oculus** is installed but disabled. Retain its shader-compatibility role as an optional profile requirement. Implement web shader/render-pass support rather than the Forge loader itself. Keep visual parity testing separate from performance settings that reduce shadows, effects or draw distance.

## External services and native integrations

**Simple Voice Chat** depends on peer/network behavior and includes native codec binaries. Its original transport is not automatically compatible with the target's LiveKit implementation. Specify local/LAN proximity/group behavior, codec expectations, mute/deafen, devices, permissions, reconnect and browser microphone handling. Internet-disconnected LAN voice and world joining are required applicable network paths; a public hosted voice/signaling service cannot be mandatory. A single device without peers still runs local gameplay. Original-service protocol interoperability has a separate result. [Simple Voice Chat](https://www.curseforge.com/minecraft/mc-mods/simple-voice-chat).

**Essential** bundles loader stages, Kotlin, network/native transport, clipboard/screenshot and desktop IPC helpers. Fourteen cached bootstrap binaries were hash-matched to already indexed embedded resources. Keep attainable world hosting/invites, friends/social functions, screenshots, avatar/cosmetic behavior and applicable controls in scope. Replace desktop clipboard, LWJGL/OpenGL and QUIC/Netty plumbing with browser capabilities or explicit services. Remote account, messaging, entitlement and cosmetic APIs are separate integration requirements; do not assume public permission or invent missing catalogs. No social/account files were read for this research. [Essential](https://www.curseforge.com/minecraft/mc-mods/essential-mod).

**CraftPresence** uses desktop Discord/native IPC support. Preserve a presence/share integration where a supported browser or companion service permits it; keep original Discord desktop IPC compatibility separately unresolved. It is optional baseline network work and should have no running loop when disabled.

**ReAuth and Better Invalid Session** address legacy Java authentication flows. Preserve clear session expiry, reconnect and reauthentication behavior through the web client's supported identity path. Do not port old credential-entry implementations or require their libraries. **VCM** additionally seeds defaults without overwriting user settings; preserve that migration behavior.

## Performance targets

The following are proposed acceptance budgets, not measured results. Pin actual CPU/GPU models, RAM, OS/browser builds, viewport, pixel ratio, view distance, active effects and network shaping before implementation. Record separate strict-visual and reduced-cost presets. Desktop planning envelope: an 8 GB machine with a modern integrated GPU and WebGL2 at 1080p. Mobile envelope: an actual named mid-range Android device and an actual supported iPhone/iPad model chosen in the feasibility phase. Do not generalize results from one desktop to all devices.

- Desktop normal play: target 60 FPS; p95 frame interval at most 20 ms and p99 at most 33.3 ms over a ten-minute warmed scenario. Mobile normal play: target 30 FPS, p95 at most 40 ms and p99 at most 66.7 ms.
- Authoritative simulation: preserve a 20 Hz game tick where the source uses it. Target p95 below 40 ms and p99 below 50 ms per tick under each declared capacity scenario. Physics may use fixed substeps; their cost belongs inside the total simulation budget.
- Interaction: target p95 input-to-local-feedback below 100 ms; measure remote confirmation separately under 80 ms round-trip network shaping. Record correction frequency and magnitude for movement/vehicles.
- Initial shell: provisional maximum 8 MiB compressed. First playable local working set: provisional 32 MiB of bundle reads, with a target of 30 seconds for cold launch from a complete local installation and 5 seconds warm. Track local I/O, decompression, shader compilation and memory separately. Every required feature package remains installed locally even when not resident. Distribution/download throughput is a separate optional measurement, not evidence that offline launch works.
- Desktop steady-state JavaScript heap: provisional 512 MiB; tracked GPU resources: 384 MiB. Mobile planning budgets: 256 MiB heap and 192 MiB tracked GPU resources. Also measure worker/WASM/audio/native-browser allocations; heap alone is not total memory.
- Module unloading: zero owned active listeners, timers, pending jobs, voices, UI roots and network subscriptions after quiesce. GPU resource counters return to the pre-module baseline. After twenty load/unload cycles, no positive retained-memory slope beyond a documented bounded shared cache; target no more than 5% settled heap drift relative to the warmed baseline.
- Pack changes: never decompress or compile an entire pack on the main thread. Set a provisional 4 ms budget for incremental main-thread integration work per frame, measured separately from GPU and worker time. Normal play should not contain module-loading long tasks over 50 ms.
- Network: measure bytes/player/second, snapshot size, join/rejoin transfer, message queues and replication CPU. Start with a provisional 256 KiB/s sustained gameplay budget per client at the declared normal workload, excluding explicit world download and voice. Derive final budgets from reference behavior and scene complexity rather than dropping required state.

If exact parity cannot meet a budget on a device, expose the supported capacity and performance preset. Do not silently remove recipes, shorten projectile lifetimes, reduce radiation/forcefield range, stop far-away required machines, alter probabilities or truncate inventories to achieve a passing score.

## Observed source asset pressure

Static inspection identifies concrete priorities before runtime benchmarks. Vic's Modern Warfare is an 82.7 MiB JAR. Its PNG headers imply about 277.4 MiB of base RGBA pixel storage if all those PNGs were expanded to four bytes per pixel at once, before mipmaps or duplicate CPU/GPU storage. This estimate includes all inventoried PNGs, including potentially unused artwork; it is not a measured VRAM allocation. Load weapons, scopes, skins and animation resources by demand rather than decoding the whole firearm catalog.

AmbientSounds is an 80.4 MiB JAR with about 81.0 MiB of archived audio member bytes after ZIP decompression; the audio formats can still be compressed internally. Decode only currently needed context layers and evict stopped buffers. Alex's Mobs and modern Biomes O' Plenty each contain about 19.2 MiB of audio member bytes, so environmental and creature audio also need explicit cache ownership.

Steam 'n' Rails contains 5,507 model/material-path entries, versus 2,534 in Refurbished Furniture, 2,488 in Quark and 2,460 in Create. These counts include variants and shared parents, not that many simultaneously unique meshes. Bake common parents/materials once, create variant metadata cheaply and build search/render assets lazily.

The Essential installer JAR is 51.0 MiB and includes its runtime/support libraries. A web-native implementation should not ship this Java payload merely to provide invites or cosmetics. Galacticraft Core, Mekanism and ExtraPlanets also have substantial PNG expansion estimates, reinforcing dimension/device-based streaming. See `evidence/static-performance-inputs.json` for per-container byte counts and the exact estimate limitations. Archive sizes, member bytes and decoded-pixel estimates describe different quantities and must not be summed as one download or memory total.

## Runtime design for performance

**Assets.** Ship shared geometry/material dictionaries, content-addressed deduplication, lazy pack and dimension chunks, demand-loaded skins/audio, and bounded caches. Keep pixel art lossless in strict modes; lossy texture/audio conversion needs a separate quality decision. Avoid loading the 108,043 source resource entries as individual browser requests. Compile coherent bundles with dependency graphs and incremental availability.

**Rendering.** Batch static voxel geometry by chunk/material; instance repetitive dynamic machine parts; cull by camera/occlusion where valid; update only dirty mesh sections; pool particles and transient objects; bound concurrent positional audio; and dispose explicit GPU resources. Draw ship blocks in ship-local meshes with a body transform rather than moving thousands of independent block meshes per frame. Connected textures and transparency require correctness-preserving material grouping. Three.js provides InstancedMesh specifically to reduce draw calls for repeated geometry. [Three.js InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html).

**Workers.** Put mesh building, compression/decompression, heavy world generation, search/index building and eligible simulation work behind bounded worker queues. Use transfer ownership and compact typed data to avoid repeated large structured clones. SharedArrayBuffer/multithreaded WASM need verified isolation and browser support; provide a transfer-based fallback and test cross-origin resource/auth interactions. OffscreenCanvas rendering is a candidate, not a prerequisite for every supported browser. [OffscreenCanvas](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas), [WebGL performance guidance](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices).

**Networks.** Cache topology for power, gases, fluids, storage and kinetics; recompute affected components on edits; avoid scanning every network globally each tick. Batch transfers while preserving ordering, conservation and overflow behavior. Visual rotation can derive from network speed plus simulation time rather than a per-shaft network packet. Sleep inactive components only when wake-up rules preserve every observable source effect.

**Ships.** Prefer rigid bodies per assembled structure with chunked/compound colliders; update colliders when topology changes. Maintain broadphase queries, local/world coordinate conversion, sleeping/wake rules and contact caches. Avoid one rigid body per voxel. Account separately for passengers, raycasts, fluid interaction, constraints and storage synchronization on each body.

**Explosions and projectiles.** Use spatial broadphase, deterministic event IDs, pooled projectiles, compact authoritative deltas and bounded dirty-chunk queues. Large destructive events can process across controlled jobs only if authoritative ordering and final effects remain faithful; never let visuals imply damage already committed when it has not. Burst overload needs visible backpressure and a declared supported envelope. Compare both latency to completion and final state.

**AI and world generation.** Use bounded navigation requests, spatial indexes, incremental goal evaluation and generation queues. Random schedules and chunk activation must preserve required distributions. Generated chunks carry their profile/worldgen version. Moving to a faster terrain generator changes parity unless it reproduces required outputs.

**UI and search.** Build item/recipe indexes off the render thread, virtualize long inventories/JEI lists, precompute display metadata, and avoid React updates for every simulation object each tick. Render nearby changes and selected panels through subscribed projections rather than copying whole inventories/worlds into UI state.

## Required benchmark scenarios

Benchmark the vanilla web client first, then each added capability with identical scene and settings. Each scene records exact seed, object counts, machine settings, module digests, camera replay and duration. Run three repetitions after warm-up; retain raw frame/tick/network/memory traces.

1. Static catalog: a 256-item visible catalog plus a 10,000-entry virtualized search index, repeated texture/material swaps, and inventory tooltips.
2. Factory: 1,000 active machine blocks in connected networks, then 5,000; continuous item/fluid/energy transfer, topology edits, blocked outputs and chunk transitions.
3. Moving machinery: 2,000 then 10,000 visible rotating/decorative parts with correct stress and processing; compare instanced and fallback paths.
4. Physics: 1, then 5, then 20 moving vessels with 1,000 blocks each; separately test a 10,000-block vessel, seated players, collisions, mounted cannons and onboard storage.
5. Combat: 100 then 500 simultaneous projectiles, turret targeting, forcefields, particle/audio bursts and rapid gun reloads. Exercise both ship and terrain collisions.
6. Destruction: deterministic explosions touching 10,000 then 100,000 voxels; measure authoritative completion, frame/tick stalls, network delta size and save consistency.
7. Ecology: 100 then 500 active modded mobs with navigation and cross-species interactions, farms/villagers, ambient sounds and leaves.
8. Exploration: scripted travel through new biome/structure chunks, a rocket/dimension transition, then ship traversal across unloaded regions. Measure generation throughput and cache churn.
9. Multiplayer: 2, 8 and 16 clients under latency/jitter/loss shaping with a mixed factory/ship/combat scene. Track state convergence, duplication/loss, bandwidth and join cost.
10. Lifecycle: twenty load/unload/reactivation cycles, profile switching, full/limited asset cache, offline startup, resource reload, worker failure and WebGL context loss.

These sizes are capacity probes, not a promise that the most extreme case will meet mobile budgets. Publish the supported envelope for each profile and device. The final strict parity decision includes functionality and declared capacity; reduced visuals and approximate simulation remain separately labelled.

## Per dependency appendix

[Every recursive archive node and its disposition](DEPENDENCY_CATALOG.md) records all 233 observed JAR nodes, including repeated embedded versions. Each record points back to the raw declarations. The companion mod dossier covers all top-level content and visual archives, so library consolidation cannot accidentally remove their player-visible behavior.
