<!-- project-order:start -->
> **PROJECT HANDOFF — P1/P2 — Shared foundations and content support**
> Read [PROJECT-ORDER](../PROJECT-ORDER.md) first: prioritize playable P1/P2/P3 progress, use at most two independent project branches, and preserve this document's prerequisites. This is navigation, not implementation authorization.
<!-- project-order:end -->

# Offline Minecraft feature extension design

Status: design choices approved for detailed planning on November 28, 2026. The user returned all eight visual-review decisions as agree. Game implementation remains unauthorized. See [approval record](../../modpack-parity-spec/evidence/design-approval.json).

Builder-check status: the fresh review is complete. The user subsequently agreed to the eight visual-review choices, including existing native web-world support with safe-copy migration. Exact tested version coverage remains a future evidence gate. Other questions were resolved from stated requirements or recorded builder calls.

Date: November 28, 2026. Repository: `minecraft-web-client`. Inspected source baseline: `4f5243c245c96aac44bbe147c61a4ea5612338f9`.

This is the Superpowers brainstorming design built from the completed static research, repository assessment and subsequent user clarifications. It supersedes the earlier draft's separate-product-profile and undecided-offline assumptions. It does not claim runtime parity, successful benchmarks, or an implementation-ready ticket for every unobserved registry entry.

## Intent and confirmed requirements

Extend the current Minecraft web game with the content and mechanics of Voltz Community Modpack and Create Guns and Boats. The result is one expanded game in which both collections can coexist and interact. Players keep the existing local launch and play flow. Everything needed for local gameplay, including assets, simulation and saves, must work without internet.

The user explicitly confirmed:

- This is an extension of the current game, rather than a new launcher or a separate game product.
- Complete local gameplay must be offline-capable.
- Voltz and Create machinery belong together in the same world.
- Game-level checkboxes should enable or disable feature sets.
- The work currently authorized is research, design and planning. Game implementation has not been requested.

The broader request includes all feature content, skins, colors, animation, dependencies and interactions; verification; loading and unloading; performance; and future extensibility. No missing content becomes acceptable merely because its implementation is difficult.

## Design choices accepted for planning

The following recommendations were accepted through the user’s eight agree decisions. Technical feasibility and runtime equivalence are still unproven:

- Enable both content collections by default, with source-collection checkboxes and expandable functional groups where useful. Keep technical support libraries out of the ordinary player checklist.
- Preserve existing content and progress when a feature set is disabled. Make it dormant and reversible rather than deleting it.
- Apply stateful changes at a checkpoint and world reload; support immediate cosmetic changes only where disposal and restoration have been proven.
- Keep game-level preferences while storing the applied feature/version configuration with each save. This lets a world reopen under known compatible rules.
- Support both new expanded worlds and existing native web-game worlds. Where a host/schema change is required, migrate a verified copy and preserve the original world. The user accepted this scope in the visual review; the supported-version matrix must still be proved.
- Build shared services and content modules incrementally around the existing host. Replace an internal component only when a focused feasibility result justifies it.
- Treat original Java-world import and direct original Forge-server compatibility as separate future extension tracks. They were not requested as prerequisites for adding these features to our existing game.

## Goals and limits

The product goal is full coverage of the source mods' applicable content and gameplay in the combined web game. The two original installations remain version-pinned research references. They are not two mandatory standalone release profiles, and the expanded game is not expected to switch its entire vanilla engine between Minecraft 1.7.10 and 1.19.2.

Keep source distinctions where they affect identity, visuals, recipes, progression, parameters or compatibility. Define explicit mappings where the two source versions collide with each other or the existing game's content. Preserve distinguishable original variants rather than discarding one catalog because another has a similar name. Every intended adaptation has a reference and a recorded acceptance decision.

Required local play cannot depend on a remote simulation server, online sign-in, hosted signaling, a CDN, runtime downloads, a hosted Lua interpreter or a separate Java/Forge installation. The current local web host remains part of the existing launch flow. Ordinary game simulation lives inside the application's browser-side runtime and approved workers/WASM modules.

Actual communication with another computer still requires a network. Multiplayer and proximity voice must support an appropriate local-network mode if included, without mandatory public discovery or hosted voice infrastructure. A single disconnected device cannot communicate with absent peers or a remote account service. Local profiles, skins, settings and meaningful local equivalents must remain available. Original online account, entitlement, marketplace or external-web APIs are tracked separately from offline game functionality, not falsely declared reproduced.

Do not silently reduce the requested content to a demonstration, replace gameplay with attractive models, use a video as proof of game behavior, require a second launch procedure, or delete disabled world content. Do not rewrite the UI/renderer wholesale without evidence that a bounded extension cannot meet the requirements.

## Evidence and current foundation

The static research covers 163 physical components, 108,043 non-class resource entries, 233 recursive JAR nodes, 339 dependency declarations and 155 launcher project/file references. Those are inventory counts, not runtime object or completion counts. Source-generated objects, active configs, effective overrides and some behavioral details still need reference capture during authorized execution.

Three independent source audits established reusable UI, plugin, renderer, animation, worker and measurement entry points, along with important limitations. Their evidence is retained in the [current-state assessment](../../modpack-parity-spec/CURRENT_STATE_AND_EXTENSION_PLAN.md) and [source ledger, now including four LAN/voice follow-up anchors](../../modpack-parity-spec/SOURCE_REFERENCES.md). No game, build, implementation test or benchmark was run for those audits.

Useful existing seams are `src/clientMods.ts`, `src/resourcePack.ts`, `src/customChannels.ts`, `src/createLocalServer.ts`, `src/gameUnload.ts`, the browser filesystem/save paths, AppViewer and the installed minecraft-renderer backend. Keep these seams visible to the new services rather than building competing systems alongside them.

The local server is Flying Squid, not Forge. The installed default chest path returns before storage logic; a window hook does not provide persistent inventory authority. Default dimension/provider wiring and save flushing are incomplete for the target. The app excludes 1.7; the inspected legacy serializer does not establish a safe extended-ID, entity/block-entity and unknown-NBT round-trip. Modern modded save behavior needs separate evidence. These are foundation gates before broad content integration.

The renderer already supports eligible parsed glTF clips, OBJ text and Bedrock geometry, player motion, held-item transforms, workers and WASM meshing. Those capabilities do not include every Java/GeckoLib/MCHeli/Blockbench format or a full gameplay animation graph. Section animation is translation-only and does not supply moving-body collision, rotation, block queries or passenger simulation; global geometry buffers also need compatibility work.

## Approaches and recommendation

### Incremental native extension of the existing game

Retain the current browser shell, controls, renderer and local hosting. Add owned content modules and shared simulation/persistence services behind versioned interfaces. Fix foundational gaps with a small integrated slice before mass content conversion. Existing code and tests remain useful, but compatibility work must address real server, registry, save and worker boundaries.

This is the recommended implementation strategy for the user's chosen product direction: all additions to the existing app, launched the same way and usable offline.

### New local simulation core behind the existing browser client

Keep the interface and rendering but replace most local gameplay authority with a new browser simulation. This offers greater control over mod-oriented registries and state, but creates a larger initial vanilla/gameplay reconstruction and regression burden. Keep it as a contingency for a specific failed host capability, not the default way to restart the whole project.

### Original Forge authority or a companion runtime

A Forge server could preserve original server-side rules, but the browser would still need substantial protocol, UI, model and animation support. Requiring a separate process or hosted server changes the current launch/local-runtime contract. It is not the required product architecture. No remote authority is an acceptable fallback for a mechanic promised to work locally.

The user chose extension of the current app as the product approach. The incremental service/module strategy is the builder's recommendation in this design and was accepted for planning in the visual review; no particular backend replacement or deployment has been authorized.

## Runtime architecture

Keep five responsibilities distinct:

1. The existing app shell owns navigation, settings, controls, local identity, loading feedback and game lifecycle.
2. A feature manager resolves the requested feature sets to a compatible module graph, stages owned registrations and records the applied configuration.
3. The local authoritative game host owns inventories, recipes, resources, machines, entities, effects, quests, physics outcomes and durable state. Visual scripts cannot award items or decide damage independently.
4. The renderer consumes validated content and authoritative state through the existing backend boundary, including both single-thread and off-thread paths where supported.
5. Offline content and persistence services provide installed asset bundles, shared caches, stable IDs, checkpoints, migrations, backups and unknown-content retention.

Reference inspection and conversion are authoring tools outside the shipped game loop. Original JARs are pinned research inputs. Browser packages contain approved data/assets and web-native implementations rather than arbitrary Java bytecode.

Provide explicit services for content registration, world/dimension access, transactions, recipes, energy/fluid/gas ports, kinetic networks, equipment/effects, transforms/physics queries, animation events, UI, audio, scheduling, storage and local replication. Define the exact TypeScript interfaces in the first subsystem plan after this design is approved; do not expose arbitrary globals as the durable extension API.

Use workers for measured expensive/isolation-sensitive work, reusing current meshing infrastructure. Lua and physics are candidates for offline WASM or isolated worker execution. Do not create a worker per small feature by default. Keep heavy task queues bounded, and retain a supported fallback for browsers without particular shared-memory/off-thread capabilities.

If a required original native library has no compatible browser route, keep the affected capability unresolved and block its parity claim. A local single-device requirement is not satisfied by quietly sending that work to a hosted service.

## Feature sets and dependency behavior

Player-facing checkboxes select useful content sets. The proposed first grouping is Voltz additions and Create Guns and Boats additions, with details for substantial functional groups such as industry, storage, weapons/defense, vehicles/physics, space, world/creatures, food, building, equipment and presentation. Final grouping can follow reference ownership and usability; it is not a requirement to expose every source JAR as a checkbox.

Internally, distinguish:

- Source collections: provenance and convenient selection groups.
- Content modules: actual registrations and behavior owned by a feature.
- Shared capabilities: inventory, physics, animation, configuration or other support used by multiple features.
- Integration modules: explicitly activated relationships between available endpoints.

Resolve required dependencies automatically. Display a plain reason when selecting one feature requires another. Do not unload a shared capability while an enabled feature or retained world state needs it. If a user disables a provider still required by selected dependents, compute a consistent change and show the affected feature sets before applying it; never leave a partial graph running.

Optional source integrations activate only when their real endpoints exist in the combined game. Do not install unrelated mods simply because legacy metadata or a stale quest mentions them. Consolidating a Java support library is permitted only when the consumed behavior is preserved by a named native service.

Where identical crafting inputs have different legitimate source outputs, preserve both acquisition routes using explicit recipe identities and deterministic output selection, consistent with the included recipe-conflict capability. Do not silently replace an output or invent a more expensive progression route. Any adaptation that cannot preserve a source route must remain an explicit design/acceptance difference. Resource bridges require documented compatible semantics; shared ingredient names alone do not authorize a conversion.

No whole feature receives a parity pass from a shared library or core-mod pass. Each registered object, state, animation, acquisition route and active integration needs its own acceptance mapping.

## Content identity and compatibility

Use stable logical IDs with provenance and aliases to the original IDs. Do not equate a texture filename, English label, display name, legacy numeric ID or current vanilla numeric ID with durable content identity. Preserve source aliases and metadata variants in the research/conversion ledger.

When source content overlaps:

- Deduplicate byte-identical resources by content digest while retaining every owner/reference.
- Share a gameplay identity only when its full semantics and intended compatibility are proven equivalent.
- Keep distinct variants/IDs where visuals or behavior differ.
- Resolve ordinary overrides by effective source ordering and conditions; resolve tags according to their merge semantics.
- Define combined-game recipe and resource bridges explicitly, including quantities, units, timing, losses, return containers, permissions and overflow.

For example, Alloyed Guns overrides CGM data under shared paths. Its effective installed weapon data controls that source collection; importing standalone CGM defaults is insufficient. Legacy and modern biome/material catalogs also need deliberate mapping. Cross-system energy and fluid compatibility cannot be inferred from matching names or automatically assumed lossless.

Keep the current game's normal rules and entry points as the host baseline. Where reproducing a source mechanic requires an adaptation, record the source behavior, target behavior, rationale and test. Do not claim exact original-version behavior when the merged host intentionally differs.

## Persistence and feature changes

Every save records its logical content identities, state schema versions, applied module versions/configuration, world-generation version, dimension inventory and progress. Keep game-level feature preferences separate from the applied world snapshot. Reopening a save must not silently remap IDs or rewrite its content under a different set of rules.

The proposed stateful feature-change sequence is:

1. Pause authoritative advancement at a defined boundary and resolve the new dependency closure.
2. Identify affected machines, inventories, equipment, vehicles, players, dimensions, jobs and integrations.
3. Settle or safely cancel pending transactions; stop accepting new work in the affected branch.
4. Create and verify a recoverable checkpoint of all affected state and providers.
5. If players or active objects need a safe relocation, require a valid recorded destination before deactivating that branch. Otherwise defer the change; do not half-remove the system.
6. Close the world and reopen with the compatible selected graph, or use a proven lighter live path for eligible cosmetic modules.
7. Verify restored state/configuration and report which feature sets are active. Roll back to the checkpoint if staging fails.

Disabled content is proposed to remain as dormant, reversible world data. It stops crafting/spawning, automation, effects and other active behavior. Its inventories, variants, ownership, progress and opaque payloads remain intact. A minimal core representation retains safe collision/selection and enough presentation to identify it. Re-enabling restores the same identities and saved state, rather than granting duplicate items or restarting jobs with extra output.

Retaining dormant data and safe collision does not mean the disabled gameplay module continues to tick. Shared resources can remain loaded only with explicit owners and bounded accounting. Distinguish disabling content, removing active module code, retaining save payloads, and evicting unused cached bytes. Main-window JavaScript code cannot be promised fully reclaimed just because module references were removed; worker termination or world/app reload may provide the reliable boundary.

Disabling space/dimension features while a player is there must not strand or erase the player. Disabling vehicles in motion must not create unsafe falling or lost passengers. The design calls for safe checkpoint/relocation or deferred application. The implementation plan must define exact deterministic cases and fixtures before enabling those transitions.

Terrain generation changes apply to new terrain according to recorded generation versions. Existing chunks and disabled dimensions remain retained. Do not retroactively regenerate or erase them as a side effect of a checkbox.

Existing Java-world import is a separate capability. Do not write original modded saves until their profile-specific extended IDs, block entities, entities, unknown tags, inventories and dimensions pass a lossless round-trip. Native web saves need their own complete schemas; raw file export alone is not evidence of compatibility.

### Accepted compatibility scope for existing web-game worlds

New worlds follow the existing Create World flow. Existing native web-game worlds can gain the additions while preserving their builds, items, player state and available persisted dimensions. The normal base-game version choices remain visible; the extension must not silently reinterpret a save as another version.

Freeze the actual supported native-world/version matrix from the current code and reproducible baseline fixtures before implementation estimates are finalized. A version appearing in a chooser is not proof its full save/gameplay path works. The current app's untested or broken cases remain explicit baseline issues, not invisible assumptions or a promise of universal historical-version support.

The current Create World default is explicitly `1.18`, while the dropdown groups installed version data below `1.21.7` and permits custom text. Flying Squid's declared versions end at `1.18.2`; its major-version warning is not a conformance test. Preserve these distinctions in the compatibility inventory instead of calling the UI list supported. Static references: [default](../../../src/defaultLocalServerOptions.js:37), [chooser filtering and dispatch](../../../src/react/CreateWorldProvider.tsx:16), [creatable selector](../../../src/react/Select.tsx:40), [host declaration](../../../node_modules/flying-squid/dist/lib/version.js:4).

For a world whose host/schema already meets the extension contracts, activate features through a validated checkpoint and record its module configuration. Otherwise, propose a compatible target and create a separately identified expanded copy. Read and validate the source before migration; retain its original bytes; transform known data with source-version adapters; preserve unknown payloads; and compare builds, inventories, player data and dimensions before declaring the copy usable. Never migrate merely by changing a version label.

Place the shared compatibility preflight before any save writes: the current [loadSave metadata read](../../../src/loadSave.ts:78) precedes a [player-data write](../../../src/loadSave.ts:106), and [loadInMemorySave](../../../src/react/SingleplayerProvider.tsx:124) opens the same world path rather than cloning it. A gate after host startup is too late. Existing copy helpers may be reused only after adding verification and rollback semantics.

If the migration or compatibility checks fail, preserve the source and report the exact unsupported capability. Do not enter/save a partially converted world, substitute air for unknown content, discard items or label the affected version supported. Required existing-world support stays incomplete until its fixtures pass. Source Java modpack worlds are a separate future import obligation and are not included merely because both use region files.

## Offline distribution and local identity

The complete required content closure must be present locally before the game reports offline-ready. Include code, workers, WASM/Lua runtime, assets, sounds, shaders, fonts, recipes, config and relevant base-game data. Do not assume the current app's CDN or server resource URLs remain reachable.

Provide an offline-readiness manifest/check that verifies all required bundle digests and identifies missing content before entering a world. Existing local hosting serves the complete package. Any browser-cache/PWA route must be independently tested for eviction, quota and reload behavior; a cache that might disappear is not the only durable copy of world saves.

Separate distribution completeness from residency. Lazy-load installed local bundles into memory by feature, object, dimension or nearby use; this remains offline. Enabling a new feature set cannot silently require internet. It either has a complete local package or reports the missing package and retains the previously valid world configuration.

Local player identity, selected/imported skins, owned local cosmetics/settings and saves cannot require remote sign-in. Optional existing online connections can remain part of the base app, but their failure cannot block local play. External account/entitlement data must not be invented or treated as an obtained asset catalog.

For network-related source features, record the local behavior, local-network implementation where meaningful, original-service interoperability and remaining gaps separately. Public signaling or hosted LiveKit cannot be a hidden dependency for promised offline/LAN play. Reference behavior that intrinsically calls a remote service needs an explicit local counterpart or an unresolved interoperability status, not a false offline-parity pass.

Internet-disconnected LAN world joining and proximity voice are required acceptance paths for the applicable installed multiplayer features, not optional omissions. Local gameplay also works on a single disconnected machine without peers. Reuse or extend the current local hosting/transport where feasible, with local signaling or pairing and local media transport. Verify browser secure-context/microphone and local-network restrictions on actual devices; no public relay or online identity may be required. Exact local pairing implementation is left to the builder within the same launch flow.

The primary delivery target is this repository's local build. The proposed authoring route assembles the offline package from the pinned locally available source inputs where their use is permitted. Original asset rights remain per-file gates. Do not add a runtime JAR-import or extra launch requirement merely to simplify authoring. Public redistribution, or a distributable importer for assets that cannot be bundled, is a separate delivery decision; unresolved rights cannot count as complete visual parity. This is an authoring proposal, not a claim that asset admission or distribution is already authorized or finished.

## Assets and animation

Create one provenance record for each source/derived asset and each code-generated visual. Cover geometry, UVs, colors/tints, alpha, connected textures, emissive/glint behavior, particles, sounds, first/third-person transforms, armor, skins, accessories, vehicles and GUIs. Preserve editable authoring sources and conversion settings.

Reuse eligible renderer loaders and playback. Add adapters for source formats and Java-generated geometry where needed. Blockbench is useful for inspecting/repairing pivots, UVs, rigs and clips; an editor preview is not runtime acceptance.

Authoritative actions and render animation use separate responsibilities. Simulation decides firing, reload completion, damage, consumption and processing. Rendering samples that state to smooth motion. Replicated/event IDs prevent repeated sounds or particles on packet replay and reconnect. Rejoining reconstructs the current pose and state without replaying old one-shot rewards or effects.

Support procedural machinery/rotor phase, skeletal clips, state transitions, interruption and attachment composition. Evaluate common repeated motion efficiently. Do not rebuild an entity model every frame or use one React state update per shaft. Invisible objects must not stop required gameplay events; visibility return restores the correct pose.

Test gun actions, mob blends, machine cycles, rotors/turrets and seated passengers in both source-appropriate views and moving/world coordinate spaces. Test skins, armor/accessories, slim/classic body types, save/rejoin and module deactivation.

Game asset production, visual debugging and bounded performance skills apply when their concrete workflows are used. Impeccable applies to later settings/tester UI design. Remotion and the infographic/caption/presentation/chart skills are optional authoring tools for explanations or real capture presentation. Keep them outside the game bundle; media output cannot satisfy a gameplay-animation requirement.

## Gameplay coverage and integration

The [component catalog](../../modpack-parity-spec/MOD_COVERAGE.md), [dependency catalog](../../modpack-parity-spec/DEPENDENCY_CATALOG.md), [reference catalog](../../modpack-parity-spec/REFERENCE_CATALOG.md) and [behavioral input inventory](../../modpack-parity-spec/evidence/behavioral-inputs.json) remain the content scope inputs. Cover all active/generated content after runtime reconciliation, not just the headline mods.

The combined game needs industrial processing/storage/power, nuclear systems, firearms/artillery/defense, vehicles and moving ships, space/environmental systems, programmable computers/robots, food/farming/XP, biomes/structures/creatures, building/furniture, equipment/artifacts and presentation utilities. Each family's mechanics, assets and configurations are mandatory targets.

Use a generated active-integration ledger with endpoint IDs, conditions and tests. Required scenarios include ship-mounted machinery and storage, cannon recoil and hit queries on moving bodies, forcefields against projectiles, computer-controlled machines/reactors, shared material/energy/food/XP recipes, equipment/skin/movement combinations and generation/loot/progression compatibility. Both collections enabled together is the primary product test, not an optional hybrid test.

Runtime reference capture must settle generated registrations, effective config and code-defined formulas before their acceptance values are frozen. The 699-record quest candidate database includes absent references; classify active/reachable, inactive and broken reference data before deciding target quest behavior. Do not secretly add entire unrequested modpacks to make stale references work.

### Ammo mode

Add **Ammo mode** to game settings for supported ammo-firing items. Store the applied mode with the world so local and LAN players see the same presentation. Use `normal` as the proposed default for new worlds and existing saves that lack this setting.

| Value | What players see |
|---|---|
| `none` | The shot is invisible. Suppress its firing visuals, projectile, trail and impact animation. The hit still takes effect, so players can see the resulting change to the target or world. |
| `normal` | Show the original ammunition and its associated firing, travel and impact visuals and animations for that item. Use the pinned modpack as the reference. |
| `paintball` | Show a colored paintball in flight. On a confirmed hit, splat that color at the contact point and leave a visible stain on the struck block, player or mob. A stain on a moving target follows that target. |

In **Player settings → Paintball color**, default to **Multicolor**. Each successive paintball from that player gets a different color from the previous one. Selecting a fixed color uses it for every subsequent paintball until the player changes the preference. Save this preference locally. Choose the color once per shot so the projectile, splat and stain agree for the shooter and all observers.

The proposed rule is that all three modes preserve the original ammo cost, firing cadence, hit detection and gameplay effect. Apply the effect once per confirmed hit. A miss produces no target stain. Paint marks are cosmetic overlays. Their lifetime is an open presentation detail.

**Acceptance.** Replay the same hit and miss in each mode. Compare ammo consumed and target state, inspect the visuals in first and third person, and confirm that a LAN guest sees the same paint color and stain location. Fire successive multicolor shots, then select a fixed color and verify it again after reopening offline. Check a moving target and a save created before the setting existed.

## Performance and correctness

Performance is part of the design from the first local slice. Reuse and improve the existing workers, mesher, buffers and metrics. Extend them with reliable frame/tick percentiles, queue depths, animation costs, CPU/worker/GPU ownership, local transfer/decode time and multiplayer convergence. Proposed budgets in the [performance plan](../../modpack-parity-spec/DEPENDENCIES_AND_PERFORMANCE.md) are targets to validate, not results.

Keep repeated machinery in shared/instanced geometry where appropriate; use ship-local meshes and rigid transforms rather than remeshing terrain every frame. Cache network topology and update affected components rather than scan every network. Sleep only when wake/catch-up semantics preserve source behavior. Bound audio/particles, asset caches and background queues.

Do not meet budgets by silently dropping recipes, changing probabilities, losing items, stopping required distant machines, altering physics outcomes or reducing weapon/defense behavior. Publish tested device/workload envelopes and clearly labelled cosmetic quality settings. Full strict visuals on every device are not assumed.

The existing source asset estimates show why streaming matters: the firearm PNG catalog alone has a large potential decoded footprint, while ambience has substantial audio data and railway/decor catalogs have many model variants. All can be installed locally without being decoded or rendered simultaneously.

Required checks include resource conservation, deterministic action ordering, graph splits/merges, blocked buffers, save/reload, chunk/dimension transitions, death/recovery, twenty feature lifecycle cycles, background/context/worker failures and sustained mixed workloads. Separate integer/quantity and state correctness from visual similarity. Keep original test inputs and raw traces.

## Delivery sequence and gates

### Foundation and first slice

1. Reconcile the static inventories against exact reference versions and effective configs; audit the full offline dependency closure.
2. Define and prove a persistent authoritative vanilla container, complete native state/unknown-data retention and dimension/provider ownership.
3. Add one reference-confirmed processor using item/resource transfer, actual UI, authoritative animation events, save/reload, two local clients where applicable, and disable/reactivate.
4. In bounded independent experiments, evaluate local physics, compatible Lua and representative source-animation formats. Keep original fixtures and tolerances.
5. Freeze shared package/registry/save/animation/authority interfaces after the slice and difficult capability gates pass.

The first slice is a feasibility and architecture gate, not a reduction of the full target. Failure blocks its dependent branch and produces an actionable design revision before bulk authoring.

### Complete content and cross-system closure

Deliver content families through the existing sixteen-stage [program backlog](../../modpack-parity-spec/EXECUTION_BACKLOG.md), updated to a single offline combined game. Each component follows reference, dependency/rights, spec, assets, behavior, motion, state/network, lifecycle and independent acceptance steps. Expand real object/config/animation/integration leaf tasks after reference discovery.

Run integration fixtures as endpoints become available; do not postpone all combined-world testing to the end. Complete all enabled collections together, every allowed partial configuration, persistence transitions and offline-readiness checks. Perform performance and resilience work continuously, then full release/upgrade/rollback and new-extension conformance.

### Completion claims

Static inventory coverage, implemented gameplay, appearance/animation, distribution rights, original integrations and supported capacity have separate statuses. Unknown and untested entries never count as passing. A feature family is not complete because a sample machine or model works. Do not claim all assets or all functionality when a source/service/physics gap remains unresolved.

The program plan is not a calibrated completion estimate. Exact task counts and dates follow confirmed registries, measured conversion throughput and capability results. Full source equivalence in the combined host remains a verification target, not a promise inferred from this document.

## Short-lived specialists and extension support

One integrator retains responsibility for the objective, common contracts, state identities, migrations and final acceptance. Use up to three concurrent specialists within the current four-slot capacity. Assign exact immutable inputs and exclusive file/asset ownership. Specialists must preserve other contributors' changes and return compact evidence-based handoffs.

Good assignments are one dependency consumer closure, one config family, one animation/state family, a homogeneous asset batch, one isolated adapter, one regression fixture or one measured optimization. Split large systems into bounded outputs. Do not assign an entire mod before its contracts exist, and do not parallelize conflicting edits to shared schemas/protocol/registry code.

Critical migration, conservation, physics and multiplayer results receive independent review. Agent completion means ready for acceptance, not automatic acceptance. Keep a durable task/decision ledger so a power interruption or context loss does not restart completed work.

Future additions use the same manifest, registry, service, provenance, config, save, animation, lifecycle and conformance contracts. A new extension must add content through public APIs and disable safely without modifying the base game loop.

## What is left to the builder

The proposed scope includes new worlds and existing native web-game worlds with safe-copy migration where necessary. The user accepted that scope for detailed planning. The builder freezes the evidenced host/version matrix, designs explicit adapters and keeps unsupported baseline cases visible; neither silently limiting features to new worlds nor claiming every listed version already works is permitted.

After approval, the builder chooses focused file boundaries, exact interfaces, worker topology, cache implementation and bounded test mechanics consistent with this design and the inspected source. Exact imported parameters come from reference evidence. Shared service changes require one owner and versioned contracts.

The builder may not choose a hosted gameplay dependency, require a separate launch/runtime, split the two collections into mandatory separate products, delete disabled content, or declare unknown behavior a pass. Material changes to those constraints require a revised design.

## Review and next step

This document receives a fresh builder check before being handed over. Routine implementation choices are recorded as builder calls; already answered questions are resolved from the conversation/research. Remaining choices that would change the user's product are brought back explicitly.

The user has completed design review, and Superpowers writing-plans is now the active planning step. That plan will name actual files, consumed/produced interfaces, meaningful tests, commands and pass criteria. Approval of a planning document does not authorize game implementation; the user's planning-only instruction remains in force.


<!-- project-order:continue -->
> **CONTINUE — P1/P2 — Shared foundations and content support**
> Return to [PROJECT-ORDER](../PROJECT-ORDER.md#continue-from-here). Record converted/registered/accepted-in-game counts and evidence; take the next dependency-ready task or independent batch. After complete project acceptance, perform its serialized minor-version checkpoint, then continue to the next ready project. Do not push or treat this handoff as permission to implement.
<!-- project-order:continue-end -->
