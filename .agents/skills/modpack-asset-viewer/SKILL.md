---
name: modpack-asset-viewer
description: Open built modpack packages in the dev-only web asset viewer (library mode for a whole package, object mode for one asset), take deterministic headless screenshots with modpipe capture, and verify item sprites texel-for-texel against their source PNGs. Use when inspecting ported textures, models or blockstates visually, collecting visual evidence for a handoff or review, or screenshotting objects.
---

# Modpack asset viewer and captures

The viewer renders through the game's own code path (`minecraft-renderer`'s `renderBlockThree`), so what it shows is what the web client would draw. It exists only in the dev server and reads built packages from `.modpack-work/packages/`.

## Start it

```bash
pnpm start          # or pnpm dev-rsbuild; the viewer is at http://localhost:3000/asset-viewer.html?library=1
pnpm modpipe view --package <id@ver> [--object <canonicalId>] [--open]   # prints (and opens) the URL
```

Keep `?library=1` (or `?package=…`) in the address: with neither, the page opens the graphics comparison demo.

Without a dev server, the page offers "Open package folder…" (File System Access API). That mode is read-only, can't resolve `minecraft:` vanilla references and can't save captures.

## Library mode

`?package=<id@ver>`: every asset as a card with a thumbnail and its validation badge (`pass`, `fail`, `waived`, `unvalidated`), filterable by id or path, role and status. Use it to spot missing thumbnails, wrong-looking textures and failed objects at a glance.

## Object mode

`?package=<id@ver>&object=<canonicalId>`. What to check, by role:

| Role | Look at |
|---|---|
| blockstate | Every variant in the picker: rotations (x/y), multipart parts, cutouts. The issues list must be empty; vanilla parents resolve through the dev server. |
| model | Geometry, face UVs (the Textures and UVs panel outlines each face's UV rectangle), missing textures (magenta/black). |
| texture | Block textures appear on a unit cube, item textures (`item/`, `items/`) as a flat front-facing sprite. Frame 0 comes from the texture's own `.mcmeta` (never guessed from the image shape). |
| texture-mcmeta | Animation sidecars play at 50 ms per tick with a scrub slider; `interpolate` blends towards the next frame. Behaviour sidecars (`fusion`, `glowsections`, `colors`, `liminals`, `void_worm`) show raw JSON, and say they need runtime code. |
| model-mqo | Normal-shaded meshes with a parts table. The part names are what MCHeli definitions animate. Textures are not applied. |
| ponder, model-tcn | Binary; the viewer shows a note. Evidence is the `format-wellformed` result and the dossier. |
| model-obj | Geometry with normal shading only; MTL textures are not applied (say so in evidence). Wait for `__modpackViewer.state === 'ready'` (or use `modpipe capture`) before judging a missing render — a still-loading canvas is not evidence of failure. OBJ library cards now use the same reset-camera / save-capture path as block views when the viewer exposes parts. |
| sound, lang, other | Playback, key/value table, raw JSON. |

**Ready state:** never conclude a render is missing while `window.__modpackViewer.state` is `loading`. Wait for `ready`, or run `pnpm modpipe capture` which already waits. A fully transparent capture or a model with zero faces fails the capture CLI.

The Validation panel lists report failures attributed to the object; the Manifest record panel shows ids, hashes, image info and rights.

## Deterministic captures (screenshots)

```bash
pnpm modpipe capture --package <id@ver> --all --repeat 2 --verify
pnpm modpipe capture --package <id@ver> --object "<id>,<id>" --views all
```

- Requires the dev server. Drives the installed Chrome/Edge headless over the DevTools protocol (set `MODPIPE_BROWSER` to override), using SwiftShader software rendering so results don't depend on the GPU.
- Each capture uses a fixed 512×512 canvas and a frozen orthographic pose (`iso` for 3D, `front` for flat sprites) at frame 0. It is saved through the viewer's own capture path to `docs/modpack-parity-spec/jobs/<job>/captures/`, and `capture.json` records the sha256, pose, settings and the package `buildDigest`.
- `--views all` captures every blockstate variant; the default captures the first.
- `--repeat N` re-captures N times and fails if any PNG hash differs. Use 2 for evidence.
- `--animations` captures every animated texture frame by frame: one capture at the start tick of each playback-sequence entry, plus the loop seam (tick `totalTicks` must be identical to tick 0). Frames are rendered 1 texel per pixel and, with `--verify`, each is compared with the matching crop of the source PNG (same tolerance as sprites, frame sizes follow the 1.7.10 or 1.19.2 rule for the pack). A seam or frame mismatch fails the run.
- `--verify` compares every flat item sprite with its source PNG at each texel centre (frame 0, max channel delta 1, alpha cutoff 26). Any mismatch fails the run. 3D views are not texel-verified; inspect them.
- The capture PNGs are gitignored (they render mod art with unresolved rights). `capture.json` is committed, and anyone can regenerate the PNGs and compare hashes.

The "save capture to job" button in object mode writes through the same endpoint.

## Reporting

In the handoff or review, cite the capture files and hashes from `capture.json`, the texel-parity result, the variants you inspected and anything that looked wrong. A wrong-looking render with all exact checks green is a `visual` finding.
