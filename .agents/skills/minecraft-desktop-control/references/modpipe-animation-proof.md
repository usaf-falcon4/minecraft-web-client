# Proven: GeckoLib animation job through modpipe (2026-11-29)

Run from the feature worktree (.worktrees/p1-foundations), using node_modules/.bin/tsx scripts/modpipe/cli.ts.

## Where animations live
- Scan read-only with PowerShell: count `animations/*.json` and `*.geo.json` entries per mod JAR.
- In the Create 1.19.2 pack, only `mods/geckolib-forge-1.19-3.1.40.jar` has them (15 animation, 16 geo files).
- Other mod JARs with `kinds=animations` return "selection is empty": cgm-forge and alexsmobs-1.21.1 have none.

## Commands, in order (all passed)
1. `job new --pack create-guns-boats --container "mods/geckolib-forge-1.19-3.1.40.jar" --kinds animations --slug geckolib-anim-proof --limit 5 --title "GeckoLib animation proof"` → 5 entries frozen (31 matched, sorted by path).
2. `extract --job 20261129-geckolib-anim-proof` → 5 hash-verified entries into .modpack-work/extract/.
3. `validate --job ...` → RESULT: PASS (exact checks 100%). Unknown-tier items stay listed (Java-generated model/animation code). The animation-dossier check fails until the dossier is filled.
4. `build --job ...` → 5 assets into .modpack-work/packages/cgb.geckolib-forge-1-19-3-1-40@0.1.0 (buildDigest 4381eb3a…).
5. `dossier new --job ...` → 5 todo entries in docs/modpack-parity-spec/jobs/<job>/animation-dossier.json.
6. `dossier check --job ...` → all 5 still todo: family, motion, parts, clips, states, events and evidence need filling.

## Still open for this job
- Fill the dossier entries (worker judgment, from the animation JSON).
- handoff.md, then `job handoff`; judge runs `review rerun`, spot checks and review.md/review.json via a separate judge (modpack-verifier), never by the worker.
- Reflect, then `job close`.
- Behavior from Java code (GeckoLib model classes) stays in the unknown tier; it is never counted as passing.

## Gap to fix next
- Expanding the batch: use `--limit` and `--include` globs to take a homogeneous set (for example animations of one family), then repeat steps 2–6.
