# Voltz Community Modpack 1.5.8 runtime reference

On 2026-11-28 the installed Minecraft 1.7.10 client ran with Forge 10.13.4.1614 and the legacy Java runtime. In a fresh uninstrumented copy, Forge reported 104 loaded entries. With the reference observer installed, it reported 105. FML's active mod list is a different collection. Its exported map contains 91 distinct IDs after removal of the observer.

## Reproduce on the reference Windows installation

From the repository root, run the following in one host user context. Preparation creates a unique OS temporary directory. The scratch pointer is under the local repository .tmp directory. Each prepare call selects a fresh directory. A desktop launch uses the normal GUI permission flow. The exact local Forge, vanilla client, libraries and asset index must already be installed.

```powershell
$capture = 'docs/modpack-parity-spec/reference-capture/voltz'
python "$capture/capture.py" prepare
python "$capture/capture.py" observe
python "$capture/capture.py" run
node "$capture/check-save.cjs"
python "$capture/export.py"
```

Repeat exports are written to `reviewed-exports` in that run's temporary directory. Compare those files with the packaged evidence.

For the baseline, omit the observer and close the disposable client at its main menu. The launcher uses a synthetic offline player and the installed Forge launch wrapper. It copies and checks the 1,971 selected pack inputs against the repository's SHA-256 inventory. It omits the friends list, patron, Rich Presence and session configuration. Original account files, saves, servers, options and caches are outside the copy list. The 1.7.10 asset index had zero missing entries and the launch classpath contained 45 archives. Some original mods attempted update and presence lookups. This capture does not establish operation with every network request blocked.

## Data and scope

The observer reads registered items and blocks by their string keys and generated numeric IDs. The dimension map in `registries.json` is from client initialization. The observer enters an ordinary integrated world using seed 20261128, default world type, structures enabled, Survival and hardcore disabled. Spawn in the captured world was (-121, 64, -62). This is the world spawn, distinct from the player's randomized arrival position.

The world-stage crafting list in `crafting.json` retains registry iteration order. Each slot index addresses `slotValues` in the same file. A null value represents an empty ingredient slot. A stack is [registered item name, damage, count] and an array of stacks represents ore alternatives. Vanilla shaped recipes include width and height. Forge ore-shaped dimensions, matching predicates, item NBT, machine-specific recipes and transaction behavior require further capture. A recipe with no exported slots or an exception is incomplete. A null or absent output can represent a dynamic result. Do not infer recipe equality from this representation. Client and world recipe digests in `summary.json` hash the uncompressed JSON arrays with sorted object keys and compact separators.

The saved BetterQuesting database supplies `quest-graph.json`. It lists quest IDs, prerequisites, task types and reward types. The semantic section hashes and candidate comparisons in `summary.json` distinguish the live 699-quest database from the two-quest alternate. They preserve the finding that saved quest objects differ from their defaults even when IDs and line definitions agree. The graph omits task parameters, reward commands, narrative and completion state.

This is partial independent reference evidence. It does not establish end-to-end quest completion, cross-mod machine chains, UI parity, animations, all dimensions visited, reproducible frame timing, or parity with a browser implementation. The filtering and instrumented launch are part of the capture conditions.

The save checker decodes the disposable world's `level.dat` with the repository's installed `prismarine-nbt` package. Forge persisted one numeric mapping per registered item or block in `FML.ItemData`. Those persisted numbers supply `registries.json`. The checker compares observed and saved names, and records numeric agreement in `save-check.json`. It also extracts the actual loader messages for distinct dimensions. The 30 world-stage registrations include overworld, Nether, End and mod dimensions. Registration or chunk loading does not imply player visitation.

The world-stage ore dictionary has 2,352 names and the vanilla furnace map has 426 entries in `world-registries.json`. Ore alternatives and furnace input/output stacks use the same [name, damage, count] representation as the crafting capture. The observer targets the block directly under the synthetic player through the client controller. The server-side inventory after the attempted harvest and the final block at the target position are in `summary.json`. The save checker separately decodes the persisted inventory. The location can vary within the world spawn area between runs.

In the exported run, the player started with one OpenBlocks info book. At tick 360 the targeted grass block remained and the inventory still held only that book. The server saved the world and the client subsequently raised a renderer exception during shutdown. Both registry key sets match the save. An ambiguous overload in the earlier observer returned -1 for numeric IDs in this run, so the export uses the actual saved numbers. The supplied observer corrects that overload, uses held mining input after initial contact, and restores the title screen during shutdown. Its follow-up run reached an integrated world, then paused on focus loss before the sampling tick. Successful harvesting, clean client exit and reload remain unverified.
