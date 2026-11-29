# Minecraft extension handoff

Both pinned modpacks reached fresh, local, fixed-seed Survival worlds on November 28, 2026. The captured data can now support registry mapping, quest analysis and recipe reconciliation. The reference gate remains open for player progression, mod-specific machine behavior, presentation and the full Create server export. No web gameplay implementation was started.

## Start here

Use the [agent acceptance guide](AGENT_ACCEPTANCE_GUIDE.md) to determine the evidence and review needed for each phase and the final candidate.

The requested web extension includes [Ammo mode](../superpowers/specs/2026-11-28-offline-modpack-extension-design.md#ammo-mode). P5 owns the game setting and per-player paint color, S4 owns hit outcomes, A3/A4 own shot visuals and target stains, and V3 verifies agreement between LAN clients. Use `normal` for original-pack visual comparisons. Test `none` and `paintball` against the web extension spec.

| | Voltz Community Modpack 1.5.8 | Create Guns & Boats 3.0 |
|---|---|---|
| Reference | Minecraft 1.7.10, Forge 10.13.4.1614, seed 20261128 | Minecraft 1.19.2, Forge 43.4.0, seed 20261128 |
| Observed | 3,123 item IDs, 1,238 block IDs, 30 world-stage dimension registrations, 2,352 ore-dictionary names, 426 smelting entries | Saved Forge tables contain 21,199 name/number pairs across 14 registries, including 9,966 items and 8,299 blocks. The save records 97 mods and 100 enabled datapacks. |
| Recipes and progression | The crafting manager contained 6,949 entries at the client and 6,979 in-world. Inputs were decoded for 4,068 world entries. BetterQuesting saved 699 quests in 21 lines. | The diagnostic copy saved 10,134 recipe-book IDs. Both competing carrot-crate IDs appear. Create's iron-press recipe illustrates a machine recipe present in the asset index and absent from this book. |
| First useful files | [Reproduction and findings](reference-capture/voltz/README.md), [crafting entries](reference-capture/voltz/crafting.json), [quest graph](reference-capture/voltz/quest-graph.json), [save check](reference-capture/voltz/save-check.json) | [Reproduction and findings](reference-capture/create/README.md), [world checkpoint](reference-capture/create/world.json), [registry IDs](reference-capture/create/registry-ids.jsonl), [spawn screenshot](reference-capture/create/survival-spawn.png) (local only) |

The fresh profiles used synthetic local identities, fresh player options, and selected installed configuration files. Each pack's capture notes list its exclusions. The initial Create run omitted its optional visual packs, authored schematics and voice-chat settings. The instrumented profile includes the indexed optional assets. Desktop control stopped at its title screen, before it entered the copied world. The [resume instructions](reference-capture/create-observer/README.md) name the prepared profile, export command and checks.

## Evidence boundaries

- **Player actions.** Follow the [13 Survival checkpoints](reference-capture/SURVIVAL.md). They identify concrete recipes, items and prerequisites to test. The saved starting inventories establish the entry point. Voltz's [action trace](reference-capture/voltz/summary.json) shows the targeted grass remained in place and the inventory still contained one OpenBlocks info book. The server saved, then the client hit a renderer exception during shutdown. Create's starting inventory contained one Animal Dictionary. A successful gather, craft, consume and reopen sequence remains open for both packs.
- **World state and settings.** The [Voltz](reference-capture/voltz-config-comparison.json) and [Create](reference-capture/create-config-comparison.json) comparisons cover all 208 and 212 indexed global configuration files respectively. Each row records matched, changed or absent file bytes. The Create output also includes per-file hashes of the fresh world's server settings. File identity alone leaves runtime precedence open.
- **Controls and history.** The [installed controls](reference-capture/installed-inputs.json) contain 95 Voltz and 190 Create bindings. Ten and 24 assigned input values, respectively, have multiple actions. Verify them in the appropriate screens, seats and menus. The [historical log extract](reference-capture/historical-markers.json) corroborates earlier local launches and identifies 32 JEI plugin IDs appearing in registration messages. Its digest and line numbers distinguish it from this session.
- **Performance and offline operation.** The [native F3+L extract](reference-capture/create-observer/debug-profile.json) records 37 gamerules and dimension/entity samples in a diagnostic copy. Network access was available during reference startup. The web client's disconnected production launch, long soak and supported device capacities each require their own test.

## First assignments for new agents

### How to qualify a behavior for implementation

A reproducible file extraction establishes the identity of those bytes. To hand off an entity, machine or moving body, give the next agent a testable account of what the installed game does. The current asset validator explicitly leaves Java-generated behavior unknown. Its manifest supports static visual and data packages. [Validator](../../scripts/modpipe/validate/checks/javaGenerated.ts) · [Package schema](../../scripts/modpipe/schema/manifest.ts)

| Pilot | Evidence in hand | Observations required before accepting behavior |
|---|---|---|
| Alex's Mobs raccoon | The saved registry contains `alexsmobs:raccoon`. The diagnostic Overworld sample contains 22 raccoons. The installed JAR includes `ModelRaccoon`, `RaccoonAIBeg` and `RaccoonAIWash` classes. | Associate the model, layers and sounds with observed states. From a controlled initial state, vary an item or water access, record AI transitions, timing, inventory, pose and sound, then save and reopen. Record random outcomes across trials. A class name supplies a lead for the test. |
| Create Mechanical Press | The saved registry includes the press. The installed JAR contains its block entity, renderer and iron-pressing recipe. The saved diagnostic recipe book omits that recipe. | Identify the active recipe and handling code, then record a valid ingot and a rejected item. Capture input and output stacks, speed, server ticks and progress through a power interruption and reload. Exercise depot and belt operation independently. |
| Valkyrien Skies ship | The pinned package and ship interfaces are identified. The physics comparison is specified in S3. | Use a known hull, load and starting pose. Repeat a float, turn, contact and passenger interaction. Capture server tick or solver substep when observable, local and world transforms, linear and angular velocity, contacts and saved state. Establish repeatability and measurement uncertainty before choosing comparison tolerances. |

For each pilot, record the pack and JAR hashes, loader/mapping version, effective settings, dependencies or patches, authoritative side, initial world state, timed input sequence, expected output and known gaps. Link the matching source revision when available. Where only compiled classes exist, record the class and method or signature inspected, mapping confidence and observed effect. Keep code and asset reuse permissions attached to the source record. Native, generated or inaccessible paths retain an explicit unknown until a controlled experiment establishes their observable behavior.

Have a second agent reproduce the original-game result from those instructions. Include a negative case that changes the expected outcome. For the web implementation, replay the same inputs offline and compare discrete outcomes exactly and measured motion within the agreed tolerance. Check persistence, module disable/restore and guest synchronization wherever the subject uses them. Record each passed or open axis separately. All three pilots still need this end-to-end comparison. [Simulation acceptance plan](../superpowers/plans/2026-11-28-shared-simulation-gates.md)

### Dispatch order

| Order and owner | Inputs | Bounded deliverable and acceptance |
|---|---|---|
| 1A · Create server reference, R2 | [Observer and prepared run](reference-capture/create-observer/README.md), uninstrumented save | On resumed desktop access, enter the copied world, collect the completed server export, compare registry keys to the baseline, then inspect both carrot crates and the effective workbench resource. Report per-recipe failures and any differences introduced by the observer. |
| 1B · Voltz recipe specialist, R2/R4 | [Captured crafting rows](reference-capture/voltz/crafting.json), [class counts](reference-capture/voltz/summary.json) | Start with one partially decoded recipe class. Capture dimensions, alternatives, metadata and a matching/rejected input. Produce one reproducible fixture that a second agent can independently check. Preserve the other missing recipe details in the ledger. |
| 1C · Quest specialist, R2/R4 | [Saved quest graph](reference-capture/voltz/quest-graph.json), [static quest candidates](evidence/behavioral-inputs.json) | Compare prerequisite IDs and referenced items to the active registries. Select one attainable chain and one unresolved reference. Record which are reachable in a fresh playthrough before closing any gameplay claim. |
| 2 · Player verification, R2/C1 | [Survival route](reference-capture/SURVIVAL.md), [16 acceptance scenarios](../superpowers/plans/2026-11-28-functional-review.md) | Record the first legitimate gather → craft → use → save/reopen loop in each pack, then work forward. For Create's crate collision capture both the normal crafting table and automation. A diagnostic grant or seeded inventory has its own evidence label. |
| 3 · Integrator, R3/R4/C1 | Results from the preceding packets, [program acceptance map](../superpowers/plans/2026-11-28-program-task-map.json), [component dispatch map](../superpowers/plans/2026-11-28-component-dispatch-index.json) | Link observed IDs, evidence and unresolved cases to the original work packages. Approve a bounded implementation ticket when its source behavior, dependencies and test are defined. Keep skin, animation, audio, lifecycle, LAN and cross-pack claims open until their own fixtures pass. |

The first three assignments can run independently with separate output directories. Give one operator at a time control of the desktop. The [full phased plan](../superpowers/plans/2026-11-28-modpack-extension-program.md) owns later engineering work and the [confidence assessment](CONFIDENCE_AND_GATES.md) identifies the simulations most likely to change the schedule.

## Verify a received handoff

Before packaging, the two exporters were rerun against the retained disposable runs. All nine regenerated files matched the supplied files byte for byte. This checks the extraction process independently of a second gameplay run.

Run from the repository root using Python 3.11 or newer. The first command checks that the [manifest](evidence/deliverable-manifest.json) lists every file under `docs/modpack-parity-spec` apart from itself, `__pycache__` folders and the local render PNGs. The manifest must also list the `docs/superpowers` documents pinned in the verifier. Any other file under `docs/superpowers` belongs to the package only when the manifest lists it, so unrelated documents there are ignored. Every listed file must match its recorded size and SHA-256, and the ZIP must hold exactly the listed files and the manifest with identical bytes. The second also verifies the two installed packs and regenerates the historical and control observations in memory. A subsequent real launch can change `logs/latest.log` or `options.txt`, which the second check reports as a changed source.

```powershell
python docs/modpack-parity-spec/reference-capture/verify_handoff.py --archive .zip/modpack-parity-spec.zip
python docs/modpack-parity-spec/reference-capture/verify_handoff.py --sources
```

The ZIP contains the source-linked plan, observation tools and reviewed extracts. The disposable game directories, original mod binaries, raw session logs and personal worlds stay outside the package. So do job capture PNGs and reference screenshots, which are renders of mod assets. Upstream project and version links are in the [reference catalog](REFERENCE_CATALOG.md).
