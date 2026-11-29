# Current Minecraft client and extension assessment

## Assessment on November 28 2026

Subsequent user decisions are now captured in the [offline extension design](../superpowers/specs/2026-11-28-offline-modpack-extension-design.md): same app/launch, complete local offline gameplay, both collections together and game-level feature toggles. The source findings below remain valid; earlier product-mode uncertainty is superseded.

The repository is a useful browser client, renderer and JavaScript extension foundation. It is not yet a complete modded game engine. We should retain its browser shell, controls, UI, transport, model/texture infrastructure and mesher, then extend them behind explicit contracts. Persistent local gameplay, mod registries, dimension storage, safe module ownership and the difficult simulations need foundational work before either modpack can be ported broadly.

This assessment supersedes any interpretation of the earlier plan that treats a mod toggle, custom model channel, inventory window or import button as evidence of complete gameplay support. The earlier installed-file inventory remains useful and unchanged; the repository audit changes implementation readiness and priorities.

Baseline: `4f5243c245c96aac44bbe147c61a4ea5612338f9` (reviewed on the then-default branch `next`, now `main`), at `C:\Users\parke\Documents\github\minecraft-web-client`. Three independent explorers reviewed client extensions, authority/saves and rendering/performance. Their work was read-only. No game, tests, builds or benchmarks were run. [Source ledger](SOURCE_REFERENCES.md) records 88 checked line anchors across 58 files with file digests; dependency files have their installed package/version anchors.

## What exists and should be retained

**Browser client and UI.** React UI, settings, key/controller/touch controls, Mineflayer connection flow, custom channels, IndexedDB and BrowserFS are existing integration surfaces. Client Mods already stores JavaScript/CSS/server-plugin payloads, settings and repository metadata. UI wrappers can augment menus, chat, settings and the root view. Retain these entry points rather than building another launcher or replacing the entire client. See CODE-001, CODE-003, CODE-007, CODE-008 and CODE-021 through CODE-024.

**JavaScript gameplay extension entry.** World creation can copy selected server-plugin scripts into a world. Installed Flying Squid loads JavaScript modules with server/player/entity hooks. This is a route for deliberately implemented native gameplay modules. It is not a Forge/JVM loader. See CODE-024, CODE-039 through CODE-041.

**Renderer and asset resolution.** The active dependency is `minecraft-renderer@0.1.99`; the app imports its source and constructs AppViewer. The checkout contains a prismarine-viewer directory, but the audited integration uses minecraft-renderer. Resource packs populate model/blockstate/texture data. Custom blocks can receive per-position visual overrides. Keep this infrastructure for static shells, inventory appearances and eligible extracted assets. See CODE-009 through CODE-013, CODE-017 and CODE-058 through CODE-061.

**Existing animation hooks.** Custom entity parts support parsed glTF content with clips, OBJ text and Bedrock geometry. Player movement and held-item swing/equip plumbing exist. The renderer exposes named clip playback and model replacement; application wiring for those custom hooks still needs work. Reuse these facilities for eligible formats rather than creating a second generic playback engine. Bedrock geometry support does not prove Bedrock animation/Molang, GeckoLib, .bbmodel, Java renderer or mod JAR support. See CODE-064 through CODE-074.

**Worker meshing and metrics.** Single-thread and off-thread renderer backends, a worker proxy, WASM meshing, dirty-section scheduling, global mesh buffers and several timing/cache metrics already exist. Extend their ownership and measurements; do not propose off-thread meshing as though nothing exists. Current source defaults are not proof of the user's active runtime settings or performance. See CODE-060, CODE-063 and CODE-076 through CODE-083.

**Reference fixtures and test starting points.** Movement animation tests, smoke fixtures, a sound-pack mock test and dependency renderer tests provide useful patterns. Their existence is evidence of available fixtures, not passing results for this task or modpack acceptance. No tests were run. See CODE-084 through CODE-088 and the source review notes.

## Changes needed in existing systems

### Client module lifecycle

ClientMod leaves dependencies/checksums as a TODO. Activation imports scripts and calls cooperative hooks; disabling calls deactivate and removes references. Uninstall removes stored/module entries and asks for reload. There is no centrally owned transaction covering UI wrappers, styles, timers, channels, renderer resources, workers and persisted game content. The game-unload queue is session-level, not per-module ownership.

Extend the existing loader with versioned manifests, a dependency/profile lock, scoped handles, awaited activation/deactivation, guarded cleanup, rollback and restart-required states. Track UI unregistering and remount/reactivity explicitly. A module toggle may initially support only cosmetic live removal; stateful modules need proven checkpoint or restart boundaries. See CODE-002, CODE-004 through CODE-006 and CODE-020 through CODE-023.

### Layered assets and sound namespaces

The current path selects one local resource pack or a server pack with precedence. It is not a deterministic stack for dozens of modules. JSON model discovery and item-property handling implement subsets. The separate item-definition helper was not found wired into application call sites. Resource-pack sound lookup is tied to Minecraft's namespace.

Add ordered resource layers, complete version-aware resource discovery, collision/override diagnostics, mod namespaces for audio, supported format adapters and content-addressed/refcounted ownership. Keep current atlas/renderer updates as consumers of compiled data. Static models and textures must not be mistaken for authoritative object registration. See CODE-010 through CODE-014, CODE-087 and CODE-088.

### Registry and protocol plumbing

Flying Squid and Mineflayer construct game data and block/item/entity types from vanilla protocol versions. Custom visual blocks and JEI categories do not register new authoritative content. JEI entries resolve through known item data. The current custom channel helper is loosely typed and does not return owner/disposal handles.

Provide a profile-qualified gameplay registry, stable logical IDs, versioned payload schemas, capability negotiation, entity/container metadata and synchronized config/ruleset digests. Keep vanilla aliases where useful, but do not rely on rendering overrides to supply collision, drops, machine behavior or item persistence. See CODE-015 through CODE-019, CODE-039, CODE-042 and CODE-055 through CODE-057.

### Local containers and machine authority

The installed default chest handler warns and returns before its storage logic; its container-content gathering also contains unfinished work. player.openCustomWindow is a useful hook but uses known window definitions. The client has known-type/fallback handling, not a complete persistent machine subsystem.

Before mod machinery, prove one working authoritative persistent container with atomic slot transactions, owner/permission behavior, two-client access and save/reload. Then add typed machine state, recipes, energy/fluid/gas ports, tick scheduling and automation. This is prerequisite gameplay work, not only UI skinning. See CODE-036, CODE-046 and CODE-047.

### Dimensions and persistence

Application saveServer flushes the overworld plus level/player data. Default Flying Squid initialization attaches Anvil to the overworld region, generates a Nether without that storage provider and leaves End initialization commented out. Mod dimension directories are not handled by that default initialization. This needs explicit world/dimension discovery, providers, lifecycle and coordinated flushing.

Original modded-world writable round-trip is not established:

- The application filters out Minecraft 1.7, and the installed Anvil provider has no 1.7 implementation. A save lacking version data defaults to 1.8.8. Do not route Voltz 1.7.10 through that fallback.
- The provider routes 1.12 through its 1.8 serializer. The inspected legacy writer reconstructs selected chunk fields, omits arbitrary entity/block-entity/Forge chunk metadata, and does not write the extended Add block-ID data it can read. This is a specific legacy writer limitation, not proof of identical behavior in every modern serializer.
- The inspected player path drops unknown inventory IDs; its pre-1.13 serialization does not preserve arbitrary mod item NBT. The level writer can preserve original Data through an optional input, but the audited call site does not supply it.
- Modern 1.19.2 modded saves need their own independent codec/registry/dimension validation. Neither vanilla ZIP import nor the legacy findings prove that modern mod data round-trips.

Keep original worlds read-only in future experiments until lossless fixtures pass. Define a native web save format separately from Java-world import/export. Preserve unknown opaque data, schemas and original backups; test state and metadata retention before changing any imported world. See CODE-031 through CODE-035 and CODE-043 through CODE-054.

### Renderer ownership and moving geometry

The renderer has its own enable/disable/dispose/render module hooks, but current client backend scripts are imported into the main window. The off-thread bridge was not found transporting those loaded module definitions. Specify how extensions register across both backends rather than granting main-thread scene access as the stable API.

The section-animation channel is translation-only. It changes section object positions; it provides no rotation, collision, body-local block addressing or passenger simulation. Some active geometry paths are stored in global buffers instead of those objects. Even visual movement needs compatibility checks across buffer modes.

Add a dedicated dynamic machinery path and ship-local mesh ownership, transforms, bounds, culling and picking. Reuse existing static meshing and atlas/material work where it fits. Ship physics and authoritative contraption behavior are new systems; section offsets are not a shortcut to them. See CODE-018, CODE-062, CODE-063, CODE-075 and CODE-076.

### Animation state and shared asset costs

Existing glTF playback is useful, but it is render-driven and replaces current actions when selecting another clip. It is not an authoritative event graph, advanced layered pose system or general source-mod animation adapter. Model replacement rebuilds an entity, so it should not drive continuous motion. The custom hooks also need application/protocol wiring.

Add typed animation state/event bindings, interruption/late-join rules, attachment composition and authoritative time sampling around the existing playback primitives. Add reusable model templates and bounded texture/model caches. URL texture caching is partial; clearing cache maps is not a universal disposal contract. The reference-counted sign cache is a useful local ownership pattern. See CODE-064 through CODE-072 and CODE-080/CODE-081.

### Performance acceptance

The existing benchmark records useful loading, meshing, render-time, optional heap and device data. A predicted FPS derived from average render duration is not the same as measured frame distribution or GPU throughput. Existing Cypress performance code logs results without numeric budget gates; its delayed-result sampling needs review. Smoke visual comparison is commented out.

Extend current measurement hooks with reliable frame/tick percentiles, queues, animation/entity costs, resource retention, authoritative network convergence and representative mod workloads. Repair measurement fixtures before relying on them. All earlier capacity/FPS/memory targets remain proposed budgets. See CODE-082 through CODE-086.

## New systems still required

- Authoritative mod content identities, schemas, entities, block entities, machine processing, networks, equipment abilities and progression.
- Source-version compatibility adapters and lossless native persistence, with separate original Java-save conversion contracts.
- Complete dimension ownership/storage and safe missing-content preservation.
- Kinetic graphs, contraption assembly, moving voxel bodies, physics constraints, buoyancy, contacts and transformed world queries.
- Executable compatible Lua computers/robots and persistent virtual disks, or an explicitly supported authoritative service.
- Source-mod model/animation/material adapters for formats and Java-generated behavior not covered by existing loaders.
- Forge/FML handshake, registry/channel codecs and per-mod client behavior if original Forge-server interoperability is required. No wired implementation was found in the audited app/client path.
- Explicit service adapters and access/catalog decisions for original social/voice/cosmetic functionality. Existing LiveKit/UI features do not establish original-service compatibility.

These are additions around the retained client, not reasons to replace every existing subsystem. For dependency-level edits, choose a maintained fork, upstream change or explicit versioned patch. Do not plan durable changes by editing node_modules directly.

## Revised implementation order

1. Preserve references and pin the current host/dependency versions. Treat the repository source audit as partial evidence for P00-01, not completion of its runtime checks.
2. Apply the confirmed product mode: one offline local extension with both collections together. Resolve source-to-host mappings, exact assets and meaningful local treatment of network-related source functions. Original server/save interchange is a separate future extension.
3. Define and later prove baseline container persistence, multi-dimension storage, unknown-data preservation and module ownership. These are early gates.
4. Prove one end-to-end reference-confirmed processor: acquisition, item/energy transfer, real UI, animation timing, save/reload, two clients and safe disable/reactivation.
5. In independent bounded lanes, test native physics, Lua and a source-format animation sample. Keep immutable inputs and explicit pass thresholds.
6. Freeze the host service/registry/save/renderer extension contracts only after these experiments. Then create exact file-level implementation plans and expand content batches.
7. Reuse the sixteen-phase roadmap for the full program, with failures blocking their dependent branches and unrelated ready work continuing.

Keep the browser client and extend its local host through explicit contracts, proving the foundation gaps before broad content work. A bounded internal host-component replacement is a contingency if required by evidence. Original-mod-server authority is outside the required offline architecture and cannot substitute for local gameplay.

## Confidence revision

Confidence is high in reusing the browser shell, static asset tooling and existing renderer hooks within their proven input contracts. Confidence remains conditional for a substantial faithful recreation. Confidence in full native local simulation is lower until persistent containers, complete save/dimension handling and registry ownership pass integrated fixtures. Exact moving-body behavior, original-server/save compatibility and mobile strict visuals remain low/undetermined.

No performance, gameplay or runtime parity percentage follows from this code audit. The useful outcome is a clearer first gate and a smaller initial slice, with existing strengths retained and concrete gaps assigned.
