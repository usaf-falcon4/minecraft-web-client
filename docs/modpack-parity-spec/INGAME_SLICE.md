# In-game slice

A closed modpipe package is not in the world until this slice says so. The image drain keeps owning JAR bytes. This path only reads a package that a judge has already accepted, and it runs one object at a time.

The five steps are separate functions in `scripts/ingame/slice.ts`. Each one can be rerun without the others. `scripts/ingame/cli.ts` runs the whole ladder and writes a ledger.

| Step | Function | What it proves |
|---|---|---|
| 1 Bind | `bind` | Every file the object names is in the closed package, by sha256. |
| 2 Register | `register` | The world has one id for that object. Logic with no trace throws `needs-trace` and is not placed. |
| 3 Persist | `persist` | A save snapshot reloads to the same ids. |
| 4 Toggle | `toggle` | Turning the Voltz feature off makes the object inert. Turning it on brings the same id back. |
| 5 Replay | `replay` | A second run from the package, not from the first run's notes, places the same ids and stops on the same missing traces. |

## Ladder

`runLadder` uses a fixture package, not mod art. The hashes are of short strings checked by `scripts/ingame/__tests__/slice.test.ts`.

| Id | Kind | Result |
|---|---|---|
| `voltz:cube/copper-chest` | cube | In the world. Three face hashes, no inventory behavior. |
| `voltz:sound/chest-open` | sound | In the world as an event id. |
| `voltz:skin/wide` | skin | In the world as a player skin slot. |
| `voltz:effect/spark` | effect | In the world as a particle id. |
| `voltz:logic/iron-chest` | logic | Stopped. No trace. |
| `voltz:logic/iron-chest-slots` | logic | Placed from a fixture trace (45 slots, full chest refused). `fromJava` is false. It does not count as the Java chest until `reference-rig` replaces the digest. |

## Logic, after the cube

1. `scenario-authoring` writes the actions: fill the chest, one more item that must be refused, save, reopen.
2. `reference-rig` runs that scenario on the Java Voltz client and stores the trace.
3. Set `trace.fromJava` and the trace digest on the subject.
4. Replay. `trace-compare` scores the web result against the Java trace.

## Viewer

Open the asset viewer with `?playable=1`, or choose **Playable slices** in the object source list. Library mode links there. Cards that need a trace refuse to draw and say why. The cube, sound, skin, effect, and fixture chest draw stand-in meshes. Those meshes are not the mod textures.

## Server adapter

The local server is Flying Squid, started from `src/createLocalServer.ts`. OpenCraft adds itself to Flying Squid's plugin list before `createMCServer`. Package cubes use that same list. `registerHostBlockCheck` is already called there. It only checks names that `queueHostBlocks` was given.

The block table is `minecraft-data` for the world's version. In the browser that table is the restored copy behind `src/shims/minecraftData.ts`. In node tests it is the package's own data module. `queueHostBlocks` writes through whichever one this process loaded.

A chunk saves a numeric state id. The id exists for the bot and the server when the cube is appended before the first `MinecraftData(version)` call in the process. Both sides then share one index. A cube queued after that call is in the raw table and absent from `blocksByName`, and the check throws.

`queueHostBlocks(version, cubes)` assigns the next block id, state id, and item id. The name is the host name (`copper_chest`), lowercase letters, digits, and underscores. The package subject id (`voltz:cube/copper-chest`) and the texture sha256 are stored on the row as `hostSubjectId`, `hostPackageId`, and `hostTextureDigest`. A second call with the same subject returns the same ids. A vanilla name throws. The renderer does not read the texture digest yet. This step is what lets a save keep the id.

Agent order, one accepted cube:

1. Read the closed package. Take one cube whose file hashes `bind` already matched. Leave JAR bytes with modpipe.
2. Call `queueHostBlocks` with the world version and `{ name, displayName, subjectId, packageId, textureDigest }`. Do this before `startLocalServer` and before any other load of that version.
3. Start the local server. `registerHostBlockCheck` throws if the queued name is missing from `serv.mcData.blocksByName` or `itemsByName`.
4. Place and save through the server with that block name. Reload the world and read the same state id back.
5. Point the slice's `persist` at that save once step 4 round-trips. Until then, `scripts/ingame/slice.ts` still rehearses on its in-memory world.

The image-drain porter does not call `queueHostBlocks`. Logic objects stay on `needs-trace` until a Java trace exists. Sound, skin, and effect ids are still the in-memory ladder. Only a cube gets a block row here.

## Commands

```bash
pnpm test-ingame
pnpm exec tsx scripts/ingame/cli.ts .tmp/ingame-ledger.json
```

Rights still block a published package. This ladder is local and uses fixture bytes.
