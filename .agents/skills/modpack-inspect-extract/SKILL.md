---
name: modpack-inspect-extract
description: Choose a bounded batch of static assets from a pinned Java modpack JAR, create a modpipe job that freezes the scope, and extract it with hash verification. Use when starting a modpack porting job, finding vanilla or modded source assets in a Java JAR, picking which textures/models/blockstates/lang to port next, or when inspect reports drift between a JAR and the evidence ledger.
---

# Inspect and extract a modpack batch

All bytes move through `pnpm modpipe`. You choose scope and read results; you never copy files from a JAR yourself. Source installs are read-only.

## Source inventory by subject

For a read-only search of a vanilla client or other local JAR, run `pnpm modpipe source-inventory --jar "<path-to-jar>" --subject wolf`. It prints candidate entry paths, entry hashes and the archive hash as JSON; it extracts nothing. The subject is a simple case-insensitive name (letters, digits, `_`, `-`). Filename matches are not a complete dependency list: shared and obfuscated files, Java-generated geometry and animation, states and events remain unknown. Never infer parity from this inventory. For pinned modpack assets, continue through the frozen, hash-verified job workflow below; do not manually extract files.

Nested `.jar` and `.zip` entries are not searched. They are listed under `unsearchedNestedArchives`; while that list has entries, zero matches does not show that the subject is absent. Report any `anomalies` (duplicate, colliding, rewritten or mismatched names, directory records carrying data) with the result. A `Corrupted` error (CRC32, size, decompression or record count) means the archive cannot be trusted: stop and report it.

## 1. Find a container

```bash
pnpm modpipe inspect voltz                      # every container with resource counts and namespaces
pnpm modpipe inspect create-guns-boats --json   # same, machine-readable
pnpm modpipe inspect voltz --container "mods/1.7.10/ForgeMultipart-1.7.10-1.2.0.345-universal.jar"
```

The single-container form re-hashes the JAR and compares it with the evidence ledger. It must print `MATCH` and `drift missing 0, sha mismatch 0, extra 0`. Any drift means the install changed since the ledger was captured: stop and report it instead of porting from it.

Look the container up in `docs/modpack-parity-spec/MOD_COVERAGE.md` for its requirement ID (for example `V-003`) and treatment.

## 2. Choose the batch

- One container, one coherent slice: about 10 to 25 assets of related kinds, for example "all trapdoor blockstates, models and textures" or "all item textures".
- Kinds: `textures` (includes `.mcmeta` sidecars), `models` (json, obj, mtl, mqo, tcn, `.cgmmeta`), `blockstates`, `sounds`, `lang`, `recipes`, `loot`, `tags`, `animations` (GeckoLib animation and geo), `particles`, `definitions` (MCHeli vehicle, weapon and HUD `.txt`), `ponder`, `shaders`.
- Animated or behavior assets get an animation dossier (see `modpack-validate-build`). Keep each such batch small enough to describe, because every asset needs a recorded entry or a reason.
- Include the closure. A blockstate needs its models; models need their parents and textures. Missing pieces fail `model-references` and `blockstate-models` with "not in this batch; widen the selection".
- `--include` takes comma- or space-separated globs or prefixes, for example `assets/alloyed/blockstates/steel_trapdoor,assets/alloyed/models/block/steel_trapdoor`.
- Prefer static, `visual-static` content. Containers with Java classes always carry unknown-tier items (`java-generated-content`: one per model, renderer or animation class, plus one for registrations and behavior); that is expected and is not a reason to stop.
- Loose folders (`--container loose-files`, for example `--include mods/mcheli/assets/mcheli/`) are supported. Files are rebased from `mods/<x>/assets/...`; resource-pack and datapack folders (`resourcepacks/<name>/...`, `packs/<name>/...`) get a `layer-<kind>-<name>` segment in their canonical ID so they never collide with the base files. A loose job's package id is its `--slug`.
- Not sure what is in a container or pack? `pnpm modpipe coverage <pack> [--container <path>] [--top N]` lists what the pipeline classifies, what is ignorable packaging metadata, and the unclassified buckets it cannot see yet (advancements, structures, shader-pack sources and worldgen today). Report a bucket as a tooling gap rather than hand-copying it.

## 3. Create and extract

```bash
pnpm modpipe job new --pack <voltz|create-guns-boats> --container "<path>" \
  --kinds "textures,models,blockstates" --include "<globs>" --slug <short-name> \
  --req <REQUIREMENT-ID> --title "<what this batch is>"
pnpm modpipe extract --job <YYYYMMDD-slug>
```

`job new` freezes the selected entries (path, sha256, bytes), the denominator and the acceptance checks into `docs/modpack-parity-spec/jobs/<id>/job.json`. `extract` re-verifies the container hash and every entry hash before writing to `.modpack-work/extract/`.

## Stop conditions

Stop and report rather than improvise when:

- `inspect` shows drift or a container hash mismatch.
- `extract` reports a hash mismatch or a case-insensitive path collision (two paths that differ only by case overwrite each other on Windows and macOS; split them into separate jobs).
- The batch needs more than about 25 assets to be self-contained. Split it.
- Getting a pass would require editing the frozen scope or acceptance checks. That is a recorded scope change with a reason, never a quiet edit.

Next: the `modpack-validate-build` skill.
