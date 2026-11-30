# Reference tooling roadmap: design

Status: approved by user instruction to implement the attached plan (2026-11-29). Implementation authorized on `codex/feature/p1-foundations`.
Owner: parity / reference tooling. Entry: this document. Priority context: [PROJECT-ORDER.md](../PROJECT-ORDER.md) P1 R2–R5, P2 behavior batches, P3 E0.2, P4 P0-A, ENV-A/B. Prior art: [2026-11-29-geckolib-capture-tool.md](./2026-11-29-geckolib-capture-tool.md).

## 1. Intent and why

The GeckoLib capture spike proved that a queue JSON, an in-game probe mod, JSONL traces and a Node comparator can record Java runtime behavior without screenshot clicking. The superpowers plans block on the same shape for sounds, motion, ships, Create kinetics, damage/HP, worldgen and fixed screenshots. This design generalizes that pattern into a reusable reference rig so agents get scripted evidence and computer control becomes a fallback.

## 2. Goals, non-goals, anti-goals

Goals:

- One shared `scenario.json` drives Java reference capture and the web-side twin.
- `mcref` owns prepare / deploy-probe / run / stop / collect with JSON exit codes.
- Probe mod keeps the existing GeckoLib recorder and adds world auto-create plus plug-in recorders (motion, sound, block/BE digests, fixed screenshots).
- Headless oracles (Forge GameTest / dedicated server, vanilla 1.21.4 data-gen + region read) for work that needs no window.
- `traceDiff` with tolerances frozen at scenario creation and held-out scoring.
- Workbench CLI, progress cards, promoted LESSONS.md items, skills and worker/judge agents.

Non-goals: changing CurseForge instance folders; committing restricted captures; soft-passing exact checks; replacing modpipe for static JAR bytes; full Agent Society M1 host.

Anti-goals: evidence that depends on guessed screen coordinates; relaxing frozen tolerances to pass; agents that both capture and judge.

## 3. Constraints

- Source installs stay read-only; `mcref prepare` copies into `%TEMP%`.
- Traces, PNGs and run folders stay under gitignored `.data/` or `.modpack-work/`.
- Tolerances and denominators freeze when a scenario is created.
- New dependencies need a vetting note; prefer Node builtins and existing prismarine packages.
- Work stays in project-local `.worktrees/`.

## 4. Approaches considered

1. **Screenshot-only automation** (extend `minecraft-desktop-control`). Rejected as primary path: fragile coordinates, no tick-aligned numeric traces, high agent cost.
2. **Separate one-off tools per domain** (one for GeckoLib, one for sounds, …). Rejected: duplicated lifecycle and no shared scenario contract with the web twin.
3. **Generalized queue + probe + comparator (chosen).** Reuses the proven GeckoLib FSM, shares `scenario.json` with Playwright parity, and keeps desktop control as fallback for first-time UI only.

## 5. Design

### 5.1 Shared scenario

`scenario.json` (schema under `scripts/geckolib-capture/scenario.schema.json`) has:

- `world`: name, seed, flat preset or generator, gamerules, cheats.
- `setup`: fill / summon / structure place / time / weather.
- `steps`: each with `id`, optional GeckoLib `entity`/`clip` fields (backward compatible with today's queue), `actions`, `record` list (`geckolib-bones`, `entity-motion`, `sound-events`, `block-digest`, `screenshot`), `recordTicks`, tolerances.
- `compare`: frozen tolerances and held-out policy.

Legacy `queue.example.json` remains valid: a queue with only `steps[].entity/clip/...` is treated as a GeckoLib-only scenario with an implied `capture-world`.

### 5.2 `mcref` CLI (`scripts/mcref/`)

| Command | Behavior |
|---|---|
| `prepare --pack create\|voltz\|vanilla-1.21.4` | Disposable run dir; pin window via `options.txt`; write manifest (Java path, mod digests). |
| `deploy-probe --run-dir <dir>` | Gradle `reobfJar` of the probe mod into `mods/`. |
| `run --scenario <file> --timeout` | Single-instance lock; JVM `-Dgeckolibcapture.queue/out` (and future `-Dmcref.*`); watchdog; tail `latest.log`; wait for `DONE` / `ERROR.txt`. |
| `stop` | Graceful close then force; report incomplete-save risk. Always on exit. |
| `collect --run-dir <dir> --out <dir>` | Copy logs, traces, manifest into gitignored collect dir. |

Exit codes: `0` ok, `1` scenario/runtime failure, `2` crash/timeout, `3` usage. Machine-readable summary on stdout when `--json`.

### 5.3 Probe mod

Keep `CaptureQueue` / `CaptureSession` / `CaptureLog`. Extend:

- World auto-create when the named world is missing (seed, flat, cheats).
- Action steps through game APIs (use / attack / interact / move), not OS input.
- Recorder plugins writing typed JSONL beside existing `capture-v1` bone lines.
- Separate Forge 1.19.2 (Create) and later 1.7.10 (Voltz) builds that emit the same schemas.

### 5.4 Headless oracles (`scripts/worldResearch/`)

- `gameTestRunner.ts`: invoke Forge `runGameTestServer` / document structure-based scenarios.
- Dedicated-server helper: `nogui` + RCON/stdin for long runs.
- `referenceLock.ts` + `vanillaOracle.ts` + `regionRead.ts`: pin 1.21.4 jars, run data-gen reports, read region files for terrain/biome ground truth (ENV-A/B).

### 5.5 `traceDiff` (`scripts/parity/traceDiff.ts`)

Kinds: pose, numeric series, event sequences, block grids, images (library vetted before add). Reuses held-out-half scoring from `compare.mjs`. Output slots into `sealCapture` evidence and judge review. Soft passes forbidden.

### 5.6 Web twin

Same `scenario.json` executed through `playwright.parity.config.ts` against the served host session, writing the same trace kinds. Package scripts: `test:parity`, `test:geckolib-capture`.

### 5.7 Workbench and progress

- `scripts/workbench/` validates `STATE.md` / finding ledger, creates `.worktrees/<project>` by convention, emits dispatch packets.
- `parity card` builds the PROJECT-ORDER progress card from job + trace evidence.
- Promote LESSONS.md items into modpipe (transparent/zero-mesh capture fail, vacuous status, OBJ missing-mtllib unknown-tier check, viewer ready-state skill text).
- `geo2bbmodel` maps geo/animation JSON to Blockbench edit ops for visual review.

### 5.8 Desktop fallback, skills, agents

Harden desktop control: fixed window size, window-relative clicks, optional Windows OCR for labels; call `mcref` for start/stop; version under `.agents/skills/minecraft-desktop-control`.

Skills: `reference-rig`, `scenario-authoring`, `trace-compare`. Agents: `reference-capturer` (Java only), `parity-runner` (web only), `parity-judge` (independent re-run; never edits worker output).

## 6. First slice (this implementation)

1. This design doc.
2. `mcref` prepare/run/stop/collect with tests that do not require a live game.
3. Scenario schema + probe-mod world auto-create and motion/sound recorder hooks (Java sources).
4. World-research oracle stubs with region-read helpers and tests.
5. `traceDiff` generalized from compare held-out scoring.
6. Web twin harness glue + package scripts.
7. Workbench CLI + progress card + LESSONS promotions.
8. Skills/agents + desktop-control skill in `.agents/`.

## 7. Builder calls (recorded)

- Pack path discovery defaults to the inventoried CurseForge layout used by `prepare.py`; override via env `MCREF_PACK_ROOT` / `MCREF_INSTALL_ROOT`.
- Image-diff library is not added yet; image kind records a tooling-gap until vetted.
- Voltz 1.7.10 probe build is scaffolded as a future pack target; Create 1.19.2 remains the only built probe in this slice.
