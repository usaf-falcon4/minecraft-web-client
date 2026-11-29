# Create Guns & Boats 3.0 reference

## Fresh Survival checkpoint

The installed Minecraft 1.19.2 / Forge 43.4.0 client opened a new singleplayer world using seed `20261128`, Normal difficulty, Survival, default world type, structures on, bonus chest off, and cheats off. The title menu reported 97 loaded mods. The isolated profile used a synthetic offline identity and Java 17.0.15. No previous save or launcher credential was used.

After spawning, the client took the in-game F2 screenshot and saved via **Save and Quit to Title**. The world spawn was (0, 71, 0). The player stood at (-7.5, 70, 8.5), at full health and hunger, with one Alex's Mobs Animal Dictionary in slot 0. A diagnostic copy was opened from the same disposable profile. A second, instrumented profile reached the title screen with a copy of the checkpoint available to load.

| Evidence | Contents |
| --- | --- |
| [world.json](world.json) | SHA-256 of the closed level.dat, seed, settings, spawn, selected player fields, 97 loaded mod/version pairs, 100 enabled datapacks in saved order, and 14 Forge registry counts |
| [registry-ids.jsonl](registry-ids.jsonl) | All 21,199 name / numeric ID pairs serialized by Forge in the baseline world's registry snapshots, including 8,299 blocks and 9,966 items |
| [registry-metadata.json](registry-metadata.json) | Remaining Forge snapshot fields such as aliases, overrides and blocked IDs |
| [survival-spawn.png](survival-spawn.png) | In-game F2 capture at spawn with starter book, minimap, hunger and health. Local only (gitignored, not packaged) because it renders mod assets. SHA-256 `cfb816128fc4443ccd146c889200de25d26978592e2aa63edc50e29156af2d37` |
| [diagnostic-recipe-book.txt](diagnostic-recipe-book.txt) | 10,134 recipe IDs in the diagnostic copy's saved player recipe book after the command below |

The level snapshot covers the 14 registries Forge actually persisted. Worldgen objects, runtime-only registries, creative tabs, recipe serializers and item behavior require additional evidence. The screenshot and spawn establish a new-world checkpoint. They do not establish machinery progression.

## Reproduce

From the repository root, use Python 3.11+ and the repository's installed Node dependencies. Supply the local pack and CurseForge Install directories. The prep tool reads the installed version manifests and the repository's source inventory and writes its files beneath a new OS temporary directory. It verifies digest-bearing source payloads and launcher artifacts while copying. The raw OS temporary directory contains the game and generated logs. Retain only the reviewed extracts.

```powershell
$pack = Join-Path $HOME 'curseforge/minecraft/Instances/Create Guns and Boats'
$install = Join-Path $HOME 'curseforge/minecraft/Install'
$tools = 'docs/modpack-parity-spec/reference-capture/create'
$run = python "$tools/prepare.py" $pack $install --capture-baseline
$java = "$install/runtime/java-runtime-gamma/windows-x64/java-runtime-gamma/bin/java.exe"
Push-Location "$run/game"
& $java "@$run/client.args"
Pop-Location
$extract = New-Item -ItemType Directory -Path "$run/reviewed-exports" -Force
node "$tools/read-world.cjs" "$run/game/saves/New World/level.dat" $extract.FullName
```

Use Singleplayer, Create New World, More World Options, type the seed, and confirm the experimental worldgen prompt. Save and quit before extracting NBT. The baseline copied 89 enabled mod jars, one disabled jar, inventoried Essential bootstrap binaries, and inventory-listed active config files subject to the exclusions below. Both runs used fresh client options, local caches, identities, server lists and generated world configurations. The initial run also omitted the four authored Create schematics, one resource pack, four shader packs and the voicechat configuration subdirectory. Their associated presentation, voice and schematic behavior remains outside this baseline. Two client processes briefly loaded the initial disposable profile during boot. The duplicate was closed before world creation. Its logs are excluded from world evidence.

The preparation tool's default includes all nine indexed asset payloads and the voice-chat server properties and translations, while retaining the privacy exclusions. Its exact first-run behavior is selected by `--capture-baseline`. Both modes skip previous worlds, world-specific JEI bookmarks, voice-chat identity and volume files, client voice-device settings, config backups, existing personal options, server lists and private application caches. The baseline's pack contained no top-level datapack files or defaultconfigs files. Existing player-world serverconfigs were never copied.

## Diagnostic clone

After Save and Quit, run `node "$tools/diagnostic-copy.cjs" "$run/game/saves/New World"`. It creates a sibling named Reference Diagnostics and changes only the copied level name and allowCommands field. Open that entry and run `/recipe give @s *`. The game reported 12,302 recipes unlocked. After saving, the player's recipe book serialized 10,134 IDs. The diagnostic level.dat SHA-256 was `9dd6dba46eebb36f86a97594dfdeaa3caa285c2a025d93a0bf1d9af1b497921e`. The text extract is the sorted list at `Data.Player.recipeBook.recipes`. These observations measure different things and neither supplies the authoritative RecipeManager catalog.

On this client, `/debug report` displayed an invalid argument at `report`. F3+L produced an integrated client/server profiling ZIP under the scratch game's `debug/profiling` directory. Raw profiling and session logs contain machine-specific data and stay in the disposable directory. Several mods made their usual optional network requests. This run does not certify disconnected startup.
