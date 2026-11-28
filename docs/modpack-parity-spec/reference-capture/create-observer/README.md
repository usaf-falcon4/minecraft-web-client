# Create server recipe and tag capture

The uninstrumented world and diagnostic recipe book are available in the [baseline capture](../create/README.md). The additional observer compiled with Java 17 against the installed Forge 43.4.0 libraries. The instrumented profile reached its title screen. Desktop control ended before world entry, so there is no server export from this observer in this handoff.

## Resume the prepared run

On the capture machine the disposable profile is `C:\Users\parke\AppData\Local\Temp\create-forge-reference-oomsahus`. Its `game/saves/World` holds the clean fixed-seed checkpoint. When desktop capture resumes, enter that world and wait for `parity-server-reference.json.gz` in the Java working directory. The observer uses the supported Forge server-start event and requires no commands in the world. Quit through the game menu and retain the closed export. Temp folders are machine-local and may expire.

For a new disposable profile, follow the [baseline instructions](../create/README.md), use the default preparation mode to include the optional assets, and prepare a clean seed-20261128 Survival checkpoint. From the repository root in PowerShell, build and install the observer into the stopped disposable profile. Here `$run` and `$install` are the scratch and launcher-install paths from preparation.

```powershell
$observer = 'docs/modpack-parity-spec/reference-capture/create-observer'
python "$observer/build_observer.py" $install $run "$run/parityrecipeobserver.jar"
Copy-Item -LiteralPath "$run/parityrecipeobserver.jar" -Destination "$run/game/mods/parityrecipeobserver.jar"
```

Use the existing launch command from the baseline instructions, with the working directory set to the disposable game's directory. After the world has loaded and the export exists, inspect it.

```powershell
python "$observer/inspect_server_reference.py" "$run/game/parity-server-reference.json.gz" "$run/server-inspection.json"
```

Check the seed, selected pack list, registry keys against the uninstrumented save, tag members against their registry, and any per-recipe encoding errors. Inspect both carrot crates and the effective workbench ingredients. A serialized recipe's preview and expanded ingredient list can omit dynamic behavior. A wire hash identifies the bytes produced on this build. Normal player crafting and Create Mechanical Crafter selection each require a separate witnessed transaction.

## What the existing evidence answers

The [diagnostic book comparison](recipe-book-comparison.json) finds 9,047 IDs in both the saved book and the installed pack recipe assets. Both carrot-crate IDs appear. The iron-pressing resource exists in the pack and its ID is absent from the saved book. This is a concrete reason to capture the server manager and machine-specific systems.

The [F3+L profile extract](debug-profile.json) records 37 gamerules and three dimension reports from the diagnostic clone. The Overworld report had 285 entity rows and 175 block-entity rows, including sleeping-ticker markers. The extract excludes personal and machine fields. This short diagnostic session provides no release performance benchmark. Reproduce it with `python read_debug_profile.py <profile.zip> <output.json>` against a native profile from a disposable run.
