# Handoff: 20261128-forgemultipart-static

Worker: modpack-porter (Claude Opus, Cursor agent session)
Requirement IDs: V-003
Source: `mods/1.7.10/ForgeMultipart-1.7.10-1.2.0.345-universal.jar` (voltz), container sha256 `6ff759efc10f9ea0deabb4aed7c1f61408d9bb9bce278949544c0a613f7ae4c8`
Selection: 22 entries, kinds textures, models, lang, include (all)

## Changed files
- Job folder: `job.json`, `waivers.json` (empty), `report.json`, `handoff.md`, `captures/capture.json` (+ 6 gitignored capture PNGs).
- Package: `.modpack-work/packages/voltz.forgemultipart-1-7-10-1-2-0-345-universal@0.1.0/` (22 assets at their source paths, `manifest.json`, `build.json`).

## Covered IDs
See `manifest.json`, 22 assets: 5 textures under `voltz:microblock/texture/items/` (`saw`, `sawDiamond`, `sawIron`, `sawStone`, `stoneRod`), 1 OBJ model `voltz:microblock/model-obj/saw`, and 16 lang files under `voltz:multipart/lang/`.

## Decisions and assumptions
- Scope is the whole static resource set of this container for the selected kinds (22 of the 25 ledger rows; the other 3 are `other-resource` rows outside these kinds). Observed with `inspect`, not inferred.
- No overlaps or precedence decisions apply (overlap-precedence 0/0). No waivers requested.
- Inferred, not verified: `microblock/textures/items/saw.png` (64×64) is the texture sheet for the `saw.obj` model rather than an inventory icon, based on its size and layout in the viewer. There is no MTL file to confirm the binding.

## Checks run
- `pnpm modpipe inspect voltz --container ...`: container sha256 MATCH, drift 0 of 25 ledger entries.
- `pnpm modpipe validate --job 20261128-forgemultipart-static`: PASS. Exact checks: acceptance-integrity 24/24, import-digest 22/22, counts 3/3, asset-metadata 5/5, identity 46/46, provenance 24/24, determinism 2/2, layout 22/22. Unknown tier: java-generated-content 0/1 (listed, not counted).
- `pnpm modpipe build` twice: identical `buildDigest 5dd67fc9f1ac7aff800b3754900ab58812be2dcb6e4d33fae97715ef2c7ef1f6` and byte-identical `build.json`.

## Evidence
- `report.json` (worker validation).
- `pnpm modpipe capture --package voltz.forgemultipart-1-7-10-1-2-0-345-universal@0.1.0 --all --repeat 2 --verify`: 6 captures, every one byte-identical across 2 repeats. Texel parity 5/5 sprites (saw 4096/4096, sawDiamond 256/256, sawIron 256/256, sawStone 256/256, stoneRod 1024/1024; max channel delta 1). Hashes in `captures/capture.json`.
- Viewer, inspected by eye: library mode for the package (22 cards, all `pass`), and object mode for `voltz:microblock/texture/items/sawDiamond` (flat sprite, UV panel, manifest record) and `voltz:microblock/model-obj/saw`.

## Known gaps
- **Vacuous passes:** `model-references` 0/0, `blockstate-models` 0/0 and `overlap-precedence` 0/0. This 1.7.10 container has no JSON models or blockstates, and the OBJ has no `mtllib`, so these checks had nothing to verify.
- **OBJ appearance is unverified:** the viewer renders `saw.obj` geometry with normal shading only. Its texture binding (presumably `saw.png`) lives in Java renderer code, so there is no visual parity evidence for the textured model.
- **Unknown tier:** the container has Java classes; code-generated content (microblock shapes, the saw's in-hand rendering) needs reference capture before it can be counted.
- **Lang** files are byte-verified only. Nothing checks that their keys are consumed by anything yet.

## Proposed next step
Accept as the first static-asset package for V-003. Next job: a Voltz mod with `.png.mcmeta` animations, to exercise animation metadata and playback on real data.
