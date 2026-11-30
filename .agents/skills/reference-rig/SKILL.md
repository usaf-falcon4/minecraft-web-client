---
name: reference-rig
description: Run a Java reference scenario end to end with mcref (prepare, deploy-probe, run, collect, stop). Use when capturing GeckoLib bones, entity motion, sounds, or other probe-mod traces from the Create/Voltz reference client without screenshot clicking.
---

# Reference rig (`mcref`)

## Flow

```bash
pnpm mcref prepare --pack create --width 1280 --height 720 --json
pnpm mcref deploy-probe --run-dir <runDir> --json
# Ensure game/saves/capture-world exists (flat creative) once; see CREATE_WORLD_NEEDED.txt if missing.
pnpm mcref run --run-dir <runDir> --scenario scripts/geckolib-capture/scenario.example.json --out .data/mcref-out --timeout 600 --json
pnpm mcref collect --run-dir <runDir> --out .data/mcref-collect --traces .data/mcref-out --json
pnpm mcref stop --json
```

Exit codes: `0` ok, `1` scenario failure, `2` crash/timeout, `3` usage. Prefer `--json` so agents branch without reading the screen.

## Rules

- CurseForge instances are read-only. `prepare` copies into `%TEMP%`.
- Traces stay under gitignored `.data/` / `.modpack-work/`.
- Prefer GameTest / dedicated-server plans in `scripts/worldResearch/` when the behavior is server-authoritative.
- Desktop control is fallback only (see `minecraft-desktop-control`).
