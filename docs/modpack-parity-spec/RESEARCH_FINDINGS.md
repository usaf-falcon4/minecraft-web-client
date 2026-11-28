# Minecraft modpack research findings and evidence guide

## Reference identity

The two repeated Voltz links identify one pack, and the two repeated moocow links identify one other pack. They are Forge modpacks containing many mods and support libraries, rather than two standalone server plugins.

The installed files are the primary version anchors. Voltz's manifest names version 1.5.8 on Minecraft 1.7.10 and Forge 10.13.4.1614. Create's manifest names Create Guns & Boats 3.0 on Minecraft 1.19.2 and Forge 43.4.0; its separate version field is blank. The public project pages confirm the pack identities and broad themes, but current individual mod pages can describe much newer content. [Voltz](https://www.curseforge.com/minecraft/modpacks/voltz-community-modpack), [Create Guns and Boats](https://www.curseforge.com/minecraft/modpacks/moocow).

Source roots inspected read-only:

- `C:\Users\parke\curseforge\minecraft\Instances\Voltz (Volts) Community Modpack (WITH OFFICIAL SERVER) (1)`
- `C:\Users\parke\curseforge\minecraft\Instances\Create Guns and Boats`

The target is `C:\Users\parke\Documents\github\minecraft-web-client` at the reviewed baseline commit `4f5243c245c96aac44bbe147c61a4ea5612338f9`, now explicitly confirmed by the user. Research and planning reside in its `docs/modpack-parity-spec` directory. The game source was unchanged during the read-only review; document additions are separate from implementation.

The subsequent [current-state assessment](CURRENT_STATE_AND_EXTENSION_PLAN.md) adds source-based extension and readiness findings. The [repository source ledger](SOURCE_REFERENCES.md) records 88 anchors across 58 source/dependency files. The [reference catalog](REFERENCE_CATALOG.md) records 155 launcher project/file identities. These references supplement the earlier modpack inventories and do not convert static findings into tested runtime behavior.

## Installation reconciliation

Voltz has 58 manifest projects and 61 launcher add-on entries. All manifest project IDs appear in the launcher with the same file IDs. The three launcher additions are ctm dma, RN Volts Galacticraft Reup and Space Explore!!!!. Their labels map to installed archives, so the artifact paths and internal declarations are more reliable implementation anchors than interpreting the launcher names literally.

All 61 launcher entries match physical JARs. Five additional JARs have no launcher project mapping: CodeChickenLib, CodingLib, ForgeMultipart, MrTJPCore and the GTNH-labelled BDLib. There are 66 JARs in total, plus a Carpenter's Blocks generated-resource ZIP and the unpacked MCHeli tree. MCHeli's mcmod.info identifies MC Helicopter 1.0.3. Its 1,697 loose files include Java classes and data/assets; 1,156 non-class mod resources are catalogued.

Create has 94 manifest projects and 94 launcher add-on entries, with matching project/file IDs. They map to 89 active JAR filenames, one disabled Oculus JAR and four shader ZIPs. Quark Programmer Art is an additional resource pack. There are no unmatched launcher entries. The optional Oculus manifest entry is physically named `.jar.disabled`; this is a static disabled state, not proof of any successful prior shader run.

The plan covers **163 physical components**: 67 Voltz archives, unpacked MCHeli, and 95 Create archives. It does not call that 163 independent gameplay mods. Metadata can declare several logical components inside one archive, and libraries/caches/visual packs have different roles.

## Static inventory totals

The source-file ledger has 2,660 rows: 1,975 for Voltz and 685 for Create. Create includes 360 selected-path saved-world serverconfig files and 14 bootstrap binaries in that total. No world region/player data, logs, launcher credentials, authentication caches, social messages or private service contents were copied.

The resource ledger has 108,043 non-class records: 15,692 Voltz and 92,351 Create. It includes 25,869 image-file entries, 32,856 model/material-file entries, 1,696 audio-file entries, and 18,216 recipe-path entries. These are source entries, including unused resources, overrides, duplicates and nested dependencies. They are not distinct textures, runtime objects or usable recipes after conditions and loading are applied.

The candidate-content ledger has 52,312 records: 7,217 Voltz and 45,095 Create. Its recipe, blockstate, structure, animation and English label records are deliberately marked as candidates. A tooltip key can resemble an item key; multiple localization keys can describe one object; dynamic registration can create objects with no standalone data file. Runtime reconciliation is mandatory.

There are 420 config-tree files, three menu images, four schematic files and 360 world-serverconfig files in nonpackage artifact coverage, for 787 rows. Backup/stale/generated configs remain visible for classification. Empty directories for scripts, datapacks or defaultconfigs are not treated as additional content or proof that compiled content is absent.

## Important behavioral observations

### Gun overrides

The CGM JAR and Alloyed Guns JAR both contain `data/cgm/guns/pistol.json`. The CGM source data declares maxAmmo 16, rate 4, reloadAmount 4 and spread 1.0. Alloyed Guns declares maxAmmo 6, rate 6, reloadAmount 1 and spread 2.0, plus other differences. These are observed source values; their units and selected precedence require reference capture. Recreating CGM alone would not specify the installed combined gun profile correctly.

The raw resource-overlap report contains 579 shared asset/data paths in Create and eight in Voltz. Some repeated paths are compatible/intentional, especially tags; others select different data or appearances. Resolve each by actual reference loading rather than treating all duplicates as errors or arbitrarily picking one archive.

### Quest candidates

Voltz's `config/betterquesting/DefaultQuests.json` contains 699 quest records and 21 quest lines. The resources subdirectory has an identical-sized duplicate candidate database. `DefaultQuests2.json` contains two records and two lines. Active database selection, server overrides, reachability and runtime compatibility remain unverified.

The large database references namespaces including rftools, thaumcraft, botania, draconicevolution, advancedrocketry and other unobserved mods; some IDs also follow naming/version conventions unlike this legacy profile. This does not justify silently adding all those mods. The plan requires distinguishing active working quests, unreachable/broken reference entries, unused bundled data and any separately requested repairs.

### MCHeli content

The unpacked definitions include 33 helicopters, 51 plane-folder entries, 12 tank-folder entries, 16 vehicle-folder entries and 229 weapons, plus HUD and throwable data. Some plane-folder files describe boats or utility vehicles. Use definition IDs and actual behavior for classification, not just folder labels. The feature scope includes fuel, collision, seats, controls, HUD, damage, repair, targeting, payloads, skins and sounds. [MCHeli project](https://www.curseforge.com/minecraft/mc-mods/mcheli-minecraft-helicopter-mod).

### Artifacts content

Artifacts 5.0.6 contains 38 English item-label candidates: 37 named accessories/foods and one mimic spawn egg. The component dossier lists every candidate and the installed tooltip's intended effect family. Exact slot, effect magnitude, cooldown, probability, stacking and behavior require matching implementation/reference traces.

The observed common config sets artifact_rarity to 1.0; campsite mimic_chance to 0.3; generation count to four attempts; rarity to 1; min_y to -60 and max_y to 40; scan_range to 8; and max_ceiling_height to 6. These are config-file values, not a measured encounter rate. Terrain suitability and loaded effective settings affect actual generation.

### Patched and historical versions

Voltz includes patched Mekanism, OpenComputers, Numina, OMT and ExtraCells variants. Some filenames and internal version strings differ: the OpenComputers filename contains 1.7.5.1356 while metadata reports 1.7.5.1290; the Wireless Crafting Terminal filename and internal version also differ. Pin both declarations and the archive digest instead of normalizing away the mismatch. The published pack explicitly notes client/server modifications, but their full server implementation is not supplied. [Voltz project](https://www.curseforge.com/minecraft/modpacks/voltz-community-modpack), [OC Patched](https://www.curseforge.com/minecraft/mc-mods/oc-patched).

Create uses Create 0.5.1.h, Clockwork 0.1.13 and historical Central Kitchen/Garnished releases. Today's Clockwork Melting Point and Central Kitchen 2.0 descriptions have different content/dependencies. The installed-file evidence controls scope. [Installed Clockwork release](https://www.curseforge.com/minecraft/mc-mods/create-clockwork/files/5171528), [Central Kitchen](https://www.curseforge.com/minecraft/mc-mods/create-central-kitchen), [Garnished](https://www.curseforge.com/minecraft/mc-mods/garnished).

## Dependency findings

The recursive dependency ledger has 233 JAR nodes: 156 top-level JARs and 77 embedded occurrences. It records 339 declarations and 136 native-library paths. Repeated embedded MixinExtras versions and Kotlin support JARs explain part of this count; it is not 233 required browser packages.

Create bundles Flywheel and Registrate; Effortless Building bundles another Flywheel version. Big Cannons bundles Ritchie's Projectile Library. Artifacts bundles ExpandAbility and requires Curios. Central Kitchen and Enchantment Industry bundle different Create Dragon Lib versions. Comforts bundles SpectreLib. Essential bundles runtime/loader stages and many support libraries. Valkyrien Skies bundles Java support plus native Krunch physics binaries.

Fourteen Essential cached binaries match the hashes of inventoried embedded files, including its main runtime and native support. They are aliases of already catalogued bytes. No account/social content was inspected. A future update can change these hashes and requires a fresh reference lock.

No mandatory target ID is missing among the parsed modern declarations after static matching, including nested candidates. This does not validate version compatibility or legacy/dynamic dependencies. Modern required/optional declarations, load order and side are preserved. Version selection, legacy annotations, coremods, reflection and bootstrapping are future reconciliation tasks.

OpenComputers includes 267 Lua files and 17 native-library paths. Valkyrien includes Krunch JNI binaries for desktop/server operating systems. Simple Voice Chat, Essential and CraftPresence also include native integrations. These findings drive the explicit browser/server capability decisions and feasibility gates in the dependency/performance plan.

## Published source review

The source-status file records attempts to retrieve all 154 unique project URLs present in the two launcher lists. Of these, 148 retrieved and six did not: Mekanism Patched, OpenBlocks, Big Reactors, MineFactory Reloaded, AE2 Stuff and YUNG's Better Dungeons. A successful page fetch establishes contextual source access, not verification of every historical feature. Some old pages are sparse or now redirect to broader/newer descriptions.

Additional primary source references were inspected for the difficult systems and unavailable pages:

- [Create historical source branch](https://github.com/Creators-of-Create/Create/tree/mc1.19/0.5.1)
- [Valkyrien Skies source](https://github.com/ValkyrienSkies/Valkyrien-Skies-2)
- [Clockwork source](https://github.com/ValkyrienSkies/Clockwork)
- [Big Cannons source](https://github.com/rbasamoyai/CreateBigCannons)
- [Artifacts historical branch](https://github.com/ochotonida/artifacts/tree/1.19.2)
- [OpenBlocks source](https://github.com/OpenMods/OpenBlocks)
- [Big Reactors changelog with 0.4.3A section](https://github.com/ZeroNoRyouki/BigReactors/blob/master/Changelog.md)
- [MineFactory Reloaded source](https://github.com/skyboy/MineFactoryReloaded)
- [AE2 Stuff source](https://github.com/bdew-minecraft/ae2stuff)
- [YUNG's Better Dungeons source](https://github.com/YUNG-GANG/YUNGs-Better-Dungeons)
- [ExpandAbility source](https://github.com/florensie/ExpandAbility)
- [Flywheel source](https://github.com/Engine-Room/Flywheel)
- [Forge mod metadata documentation](https://docs.minecraftforge.net/en/1.19.x/gettingstarted/modfiles/)
- [Three.js instancing](https://threejs.org/docs/pages/InstancedMesh.html)
- [WebGL performance practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)
- [OffscreenCanvas](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas)

Current repositories are pointers for matching tags/commits, not confirmation that their default branches equal the installed binaries. A guessed kmecpp/Mekanism source URL did not retrieve; the exact patched source remains unresolved. Browser recommendations and library choices must be rechecked against the target version at implementation time.

## Evidence files and interpretation

**inventory.json** records pack identity, manifest pins, sanitized launcher metadata, exact archive paths/digests/sizes, declared mods/versions/licenses, raw metadata declarations, namespaces, counts and config paths. Primary Forge and alternative metadata are retained separately where both exist. License strings and placeholders are observations, not a completed rights audit.

**source-files.jsonl** has one row per inspected source file, including configs, loose mods/resources, schematics, world serverconfigs and selected Essential binaries. Each row contains pack, path, category, byte count and SHA-256. Source root plus path locates the original. It excludes unrelated personal/world content.

**archive-resources.jsonl** records every inspected non-class archive member and loose content resource by pack/container/path/kind/size/SHA-256. Nested containers use `!/`. PNG archive entries also include header dimensions/bit depth/color type. Whole-JAR digests cover class bytes; class-generated content is not falsely counted as enumerated model assets. This is metadata, not redistributed source asset bytes.

**content-candidates.jsonl** records candidate recipes/blockstates/loot/structures/animations/advancements and English content labels. It includes candidate status to prevent equating files/labels with actual registered objects.

**overlapping-resource-paths.json** records paths owned by more than one container within a profile. Resolve replacement/merge rules, conditions and actual ordering before choosing effective data.

**behavioral-inputs.json** records candidate quest IDs/edges/task/reward/reference IDs, per-quest source-object digests, MCHeli definition IDs, Artifacts item labels/tooltips and source gun parameters. It does not claim those quests, definitions or tooltip keys are all active runtime objects.

**dependency-recon.json** records every recursive JAR node, raw dependency/JarJar metadata, requiredness/ranges/order/side, static target matching, native paths and Essential bootstrap aliases. An empty legacy dependency list is not proof of no dependencies.

**dependency-coverage.json** and **coverage-ledger.json** connect package/node IDs to planned outcomes and future acceptance dimensions. All implementation/test states are explicitly incomplete. Nonpackage artifacts remain separately traceable.

**component-requirements.json** contains the editorial prefix rules used to assign every observed artifact its planning requirements. It is planning data, not executable game code.

**published-source-status.json** records project URL retrieval status and temporal limitations. The mod dossiers link all mapped project/file identities.

**static-performance-inputs.json** records per-container resource bytes, image/model counts, archived audio bytes and approximate base RGBA pixel storage for PNG headers. These are source-pressure indicators, not measured transfer, heap or GPU allocations.

**verification-report.json** records the final independent file/hash/count/link checks performed on this research deliverable. These checks validate the documents/inventory, not the game.

## Inventory issues resolved during research

Two MCHeli PNGs contained bytes that a permissive ZIP detection routine misidentified as archives. They were corrected to loose image-resource entries; their original source-file hashes remained intact. Garnished's English locale is not strict JSON. A read-only derived parse removed comments and trailing commas to recover candidate labels while retaining the source resource hash. No installed file was repaired or changed.

## Open reference questions

- Which default quest graph and per-world configs are authoritative for the desired Voltz experience?
- Which generated objects, recipes, renderer outputs and optional integrations activate after each exact pack initializes?
- Which embedded versions are selected, and what do legacy annotations/coremods/bootstrap code add beyond static metadata?
- What client/server patch differences and private official-server plugins are absent from the local client files?
- Which player skins, remote cosmetics and service features are obtainable and authorized for the target product?
- Which original asset/component permissions apply to the pinned files, particularly mixed-license or changed-license distributions?
- Is direct original Forge-server or original Java-save interoperability required, in addition to recreated gameplay in native web profiles?
- Can a chosen physics/Lua/service architecture satisfy the strict reference behavior and declared device capacities?

Each question has a Stage 0 or Stage 1 closure task. The plan covers these unknowns explicitly rather than representing static research as a complete measured behavioral reverse engineering.
