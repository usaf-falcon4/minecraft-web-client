# GeckoLib capture tool: spec and plan

Status: approved by the user on 2026-11-29 (all decisions: approve the spike; entity: an animal, bat first; captures stay local under .tmp/ or .data/). Implementation may start.
Owner: parity authority, with the modpipe judge for acceptance. Entry: this document. Priority context: docs/superpowers/PROJECT-ORDER.md, P1 reference work (R2, F6) and the GeckoLib animation batch.

## 1. Problem

The GeckoLib animation batch can record static facts from the JSON files, but runtime behavior is unknown-tier. Bat and bike clip lengths cannot be derived from files (they have constant vectors and Molang, no keyframe times). Acceptance for animated assets needs a reference capture of what the running game actually plays. No existing tool captures GeckoLib keyframes from a running Forge 1.19.2 client (checked GitHub, Modrinth, Forge and GeckoLib forums; see the chat log).

## 2. Goal

A repeatable tool that, on the pinned Create 1.19.2 client, records per-tick bone transforms for a GeckoLib entity and writes them as reference data (JSON) that modpipe and the judge can check. Output is evidence, not a model.

Non-goals: rendering, editing animations, changing game behavior, anything that alters gameplay or writes to the CurseForge instance.

## 3. Feasibility (checked)

GeckoLib 3.1.40 (in the pack) exposes at runtime:
- `software.bernie.geckolib3.geo.render.built.GeoBone`: `getRotationX/Y/Z`, `getPositionX/Y/Z`, `getScaleX`, name.
- `software.bernie.geckolib3.model.AnimatedGeoModel`: `setLivingAnimations`, `setCustomAnimations`, `codeAnimations`, `getAnimationProcessor`, `getCurrentTick`.

So a client-side hook after animation processing can read every bone without reflection. Risks: the mod must load in the 97-mod pack (testable in the spike); the Java build needs ForgeGradle for 1.19.2 (not yet set up).

## 4. Tool choice per step

Use the best tool for each step, not one tool for everything.

| Step | Tool | Why |
|---|---|---|
| Build the mod jar | CLI: ForgeGradle (Gradle wrapper), JDK 17 (installed) | Only way to produce a Forge jar. |
| Confirm API names and signatures | CLI: `javap` on the pinned GeckoLib jar | Ground truth for the pinned version. |
| Find prior art | Web: GitHub search, Forge/GeckoLib forums | Done once; re-check per version. |
| Reference code to borrow | GitHub: GeckoLib (MIT-style, check license), Json Entity Animation (Gaming32), MobRig (NeoForge, ideas only) | Borrow patterns, not whole files; record license and source commit. |
| Launch and play the client | Desktop: PowerShell helpers in minecraft-desktop-control, launch args | Already verified; computer-use tools are not attached here. |
| Check the output | CLI: modpipe dossier/validate, bbmodel_validate_animations via MCP | Existing gates. |
| Look at a model or clip | MCP: bbmodel tools (headless, stdio) | Verified working after restart. |
| Blockbench playback (optional) | Desktop Blockbench plus GeckoLib Animation Utils plugin | Only if headless render is not enough. |

Rule: prefer CLI for anything that must be repeated or checked; MCP for model inspection; web/GitHub for research; desktop only when no CLI or MCP path exists.

## 5. Design

### 5.1 Components
1. **Spike mod** (`geckolib-capture`, Forge 1.19.2, client-side): one hook that logs bone rotations and positions per tick for one entity type, to a JSON-lines file in the game directory. Options (keep the entity selectable by a config key).
2. **Recorder format** (`capture-v1`): one JSON object per tick: `{tick, entityId, entityType, bones: {name: [rx, ry, rz, px, py, pz, sx]}, clip: <name or null>}`. Units recorded as in GeckoLib (degrees for rotation, model units for position). A header line names the GeckoLib version and the pack's sha256.
3. **Converter** (CLI, Node or TypeScript under scripts/modpipe): reads capture-v1, groups ticks by clip, and emits keyframe JSON in GeckoLib's format so the judge can compare with the source animation file.
4. **Comparator** (modpipe check): compares captured keyframes with the source animation file's values at the same times, within a stated tolerance, and records the result in the dossier evidence.

### 5.2 Where it hooks
- Client side, after `AnimatedGeoModel.codeAnimations`/animation processing for the target entity, read `GeoBone` values. Exact hook point is confirmed in the spike (Forge event or the model render path).
- No change to gameplay state; read-only.

### 5.3 Data handling
- Captures contain game state only, no accounts or personal data. Stored under a gitignored location (for example `docs/modpack-parity-spec/reference-capture/**`, which is ignored for PNGs; add JSON captures to the same ignored tree or `.modpack-work/captures/`).
- Commit only the derived dossier evidence (hashes and counts), never raw captures, per the rights rules.

## 6. Plan (milestones, each with a test and a stop condition)

**M0. Approval and vetting** (no code). Approver: user. Record: name, maintainer (this repo), dependencies (Forge 43.4, GeckoLib 3.1.40, ForgeGradle), why no existing tool fits (section 1). Stop: no approval.

**M1. Spike (one entity, log only).**
- Build the mod with ForgeGradle; load it in the pack; spawn or find one GeckoLib entity (bat or bike); log bone rotations for 5 seconds.
- Test: log has at least 80 ticks, each with the same bone names as `javap` shows; one bone's rotation changes over time when the entity animates.
- Stop: mod does not load in the pack, or GeoBone values are constant. Then re-plan (for example a different hook).

**M2. Capture format and converter.**
- Define capture-v1 schema (JSON schema file next to the converter).
- Test (unit): converter on a synthetic capture reproduces known keyframes; schema rejects missing fields.

**M3. Compare against the source file.**
- For bat and bike: capture the clips, convert, compare against the file's keyframes where they exist, and against the captured values as the new evidence.
- Test: comparator reports match/mismatch per bone per clip; a deliberately altered capture is flagged.

**M4. Feed back into modpipe.**
- Dossier entries for bat and bike get evidence kind `capture` with the capture's hash; lengths come from the capture, not from guessing.
- Test: `modpipe dossier check` accepts the entries only with capture evidence; the job re-runs `validate`, then `review rerun` and a separate judge.

**M5. Repeat.** Capture the other animated entities in the batch (botarium, creeper, extendedrendererentity), then expand the batch.

## 7. Acceptance

- The judge (separate agent) signs off M3 and M4 on a clean re-run.
- Every recorded clip length traces to a capture hash, not to a guess.
- No change to the CurseForge instance; the mod jar is not committed.
- Exact checks stay at 100%; unknown-tier items stay listed.

## 8. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Mod fails to load in the 97-mod pack | Spike on the pinned pack first (M1). |
| GeoBone values are not updated by the hook point | Try the animation processor or render hook; confirm in M1. |
| Capture misses clips the game never plays | Record the triggers that play the clip; mark un-triggered clips as unknown. |
| ForgeGradle setup fails offline | Use the cached Gradle distribution; record the setup in the spec. |
| Licensing of borrowed code | Borrow patterns only, record source and license; no copied files without review. |

## 9. Decisions needed from you

1. Approve the spike (M1) as a new tool.
2. Confirm the entity to capture first: bat (has four clips) or bike.
3. Confirm that capture data may stay local and only derived evidence is committed.

Until 1 is approved, nothing below M0 is started.


## 10. Decisions recorded after approval (2026-11-29)

- Entity order: animal, object, plant, person. First: bat.
- Finding: the GeckoLib jar contains example entities (BikeEntity, TestEntity, ExtendedRendererEntity and others) but no bat entity class, and the pack's registry export has no GeckoLib entity types. So bat.animation and bike.animation are not played by any entity in this pack.
- Ruling: the spike mod registers its own GeckoLib bat entity that plays the pack's bat.animation with its geometry. The captured motion is then the same file played through GeckoLib in-game. Consequence: the capture tests the file-to-motion path, not a shipped in-pack entity; this must be stated in every evidence record.
- Capture location: .tmp/geckolib-capture/ for the spike project; captures under .data/geckolib-captures/ (gitignored).

## 11. M1 result (spike, 2026-11-29)

- Build: ForgeGradle 6.0.53 with Gradle 8.5 and JDK 17. Packaging must use `reobfJar`, not `jar`, or Forge fails at registry time with NoSuchMethodError.
- TLS: this network runs Norton SSL scanning. The build trusts the local Norton root through a private copy of the JDK trust store at `.tmp/geckolib-capture/trust/`. Verification is not disabled.
- Load: mod loads in the 97-mod pack (99 mods loaded). Entity registers as `geckolibcapture:bat_capture`, and `/summon` works in the reference world.
- Capture: `.data/geckolib-captures/animation.bat.fly.jsonl`, 473 per-tick lines, sha256 `f02c03f0f679aac8d65d762dbac4b67e40377c1f70a23cffc8ad6780cf711526`. Bone names come from the pinned GeckoLib bat geometry. Bone values change over time (for example `rightLeg`, `main`, `head`).
- Scope note (from section 10): this is the pack's `bat.animation` played through GeckoLib on a spike entity, not a shipped in-pack entity. Every evidence record must say so.
- M1 criteria met: at least 80 ticks, bone names match, one bone changes over time.
- Open: M2 (converter and schema), M3 (comparison to the source file), M4 (dossier feed).

## 12. M2 and M3 result (bat, 2026-11-29)

- M2: `scripts/geckolib-capture/convert.mjs` parses capture-v1 (schema check, 7-value bone arrays, required tick) and emits GeckoLib-style keyframes in degrees and seconds. Tests: 3 passing.
- M3 comparator: `scripts/geckolib-capture/compare.mjs` evaluates the pack's Molang subset (anim_time, sin/cos in degrees) against the captured bone values. Tests: 4 passing.
- Findings, each checked against the data:
  - Time: `query.anim_time` is seconds. Raw ticks correlate at zero; tick/20 correlates strongly. The GeckoLib wiki states anim_time is seconds (search, 2026-11-29).
  - Offset: a global offset of -1.8 ticks (about -0.09 s) gives mean correlation 0.9999. This is a calibration of the spike's sampling against the animation clock, not a bug in either side.
  - Axis convention: captured X and Y are the negation of the JSON value; Z matches. The comparator applies it as AXIS_SIGN = [-1, -1, 1]. The search did not find this documented in GeckoLib or Bedrock docs, so it is a measured result.
  - Rest pose: the geometry's bone rest rotation is added before the sign is applied (captured = sign * (animation + rest)). Without it, leftArm Z is off by a constant 62.5 degrees and jaw X by 10 degrees.
- Residual on the real capture (475 ticks, 45 channels): 44 channels are within 1 degree of the source. The one outlier (leftArm Z, 18.7 degrees) is at tick 0.6 only, while the clip blends in. Every other tick is within 5 degrees.
- Not yet: bat has no keyframe times, so this comparison tests the Molang expressions, not keyframes. Bike, creeper, botarium and extendedrendererentity need their own captures. M4 (dossier evidence and judge review) is not started.
