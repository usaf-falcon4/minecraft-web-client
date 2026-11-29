> **Current navigation:** This document contains historical status and baseline statements. See the [project README](README.md) for current workflow, success gates and reevaluation rules; verify claims against current code and evidence.

# Graphics project session handoff

Recorded November 28, 2026. Read [the specification](spec.md), [implementation plan](implementation-plan.md), and [demo verification](../demo.md) before continuing. The research library is linked from [the project index](README.md).

## Confirmed user intent

The user wants richer Minecraft graphics, potentially HD textures, ray tracing and newer browser APIs, with an enhanced appearance that can be turned off. Quality, effects and distances should be adjustable. Desktop and mobile are equal targets.

The user requested deeper research into browser/framework capabilities and exact code extension points, followed by a small roughly ten-second normal-versus-ray-traced demonstration. The requested interaction is a tracing toggle plus a divider dragged right/left. A small scene in the existing object-viewer area is acceptable.

Subsequent requests add quality controls with explicit Apply and explanations, a full standalone project design/plan, and a searchable/selectable inventory of Minecraft objects including entities with animation playback. The catalog/animation request is a required next subproject; it is not fulfilled by displaying the prototype's eleven boxes.

The later material feedback was that the image looked too bright/dark in the wrong places and ordinary blocks appeared glass-like. The authorized correction adds surface exposure, ambient/sun brightness, shadow strength, roughness and red-block opacity, with lower default reflections and fully opaque geometry. Red opacity is a bounded straight-through blending demonstration, not refractive glass.

## Decisions and their authority

| Decision | Authority and reason |
|---|---|
| Desktop and mobile equally | Explicit user answer; equal correctness/usability gates, device-specific effective budgets |
| Keep classic appearance available | User requests switchable enhancements |
| Keep existing client and three.js initially | Engineering recommendation: preserve world interfaces, optimized meshers, instancing and culling |
| Isolated original scene for first demo | Authorized small demo; avoids unresolved mod-asset rights and unvetted dependencies |
| Analytic tracing via existing WebGL/three.js | Engineering choice for bounded primitives; not a full path tracer or hardware RTX |
| Draft settings then Apply | Explicit user request; staged edits leave the applied image/settings intact |
| Complete versioned catalog with support states | Engineering interpretation of every-object request; never hide unsupported inventory or count placeholders as actual geometry |
| Shared animation clock and geometry snapshot | Required to compare the same moving object at the same time |
| No new framework/CLI/dependency installed | Existing tools cover the prototype; proposed future adoption should evaluate exact compatible versions, maintainer activity, licensing and the capability gap |
| Production migration gated on evidence | Engineering recommendation; current measurements cannot prove WebGPU or whole-game performance gains |

Production presets, minimum devices, exact artistic direction, Java-version coverage, PBR format support and gameplay-versus-photo tracing goals remain proposed/open where the specification says so. Do not convert an engineering recommendation into recorded user approval.

## Implementation state

The original comparison/research were integrated into main externally during this session (`b1a3a156` research, `4bbd065e` original demo). The follow-up settings and dossier were developed from `4bbd065e` in:

```text
historical graphics-controls task checkout
codex/task/graphics-controls-integration
feature parent: codex/feature/graphics-controls
```

The current task owns `src/modpackViewer/graphicsDemo.ts`, `graphicsDemoScene.ts`, `graphicsDemoSettings.ts`, associated meaningful tests, viewer HTML styles, and the new research/project documents. It removes the old CPU intersection helper test because rendering used a separate GLSL implementation. Preserve unrelated main changes and existing modpack workflows.

Verified source checkpoint: **`0041afb8` — `feat(viewer): add applied ray quality and camera controls`**. It includes the reviewed settings/camera implementation and seventeen focused regression cases. The later dossier checkpoint adds documentation only. Neither checkpoint merges or publishes production work.

Material-correction branch: `codex/fix-graphics-materials`, starting at **`681be13f`**. The earlier project-local location above is historical; follow current user instructions and actual checkout state when resuming. New schema/scene/UI checks are recorded separately below; the seventeen-test checkpoint and its media do not cover the correction.

The existing router's `/asset-viewer.html?graphics-demo=1` branch loads the demonstration before package discovery; ordinary asset-library/object routes remain distinct. `window.__graphicsDemo` is separate from `window.__modpackViewer` and never writes modpack capture evidence. No modpack asset bytes were copied or modified.

## Demo controls and contracts

`GraphicsDemoSettings` is defined in `src/modpackViewer/graphicsDemoSettings.ts`:

```ts
interface GraphicsDemoSettings {
  reflectionBounces: number // integer 0..3
  reflectionStrength: number // finite 0..1
  shadows: 'off' | 'hard' | 'soft'
  renderScale: 0.5 | 0.75 | 1
  texturePattern: 'checker' | 'plain'
  transparentBackground: boolean
  frameLimit: 30 | 60 | false
  exposure: number // finite 0.25..2
  ambientIntensity: number // finite 0..1
  sunIntensity: number // finite 0..2
  shadowStrength: number // finite 0..1
  roughness: number // finite 0..1
  objectOpacity: number // finite 0..1; red block only
}
```

Default: `{reflectionBounces:3, reflectionStrength:0.45, shadows:'hard', renderScale:1, texturePattern:'checker', transparentBackground:false, frameLimit:false, exposure:1, ambientIntensity:0.08, sunIntensity:1, shadowStrength:1, roughness:0.6, objectOpacity:1}`. It is Custom, not High. Low/Balanced/High now use bounces/strength/shadows/scale `0/0/hard/.5`, `2/.35/hard/.75`, and `3/.55/soft/1`, with roughness `.85/.65/.45`; pattern/background/frame values remain `plain/false/30`, `checker/false/60`, and `checker/false/false`. All presets share exposure 1, ambient .08, sun 1, shadow strength 1 and red opacity 1. These replace the earlier seven-setting defaults; old captures preserve the old appearance only.

All thirteen fields are staged. Apply validates and changes the renderer; Reset draft stages the new defaults. Draft and applied preset identities are shown separately. Tracing off preserves selected values and divider position. Numeric ranges are part of the shared validator, not UI-only slider hints.

The scene API is `GraphicsDemoScene(canvas, width?, height?)`, `render(split,tracedEnabled)`, `applySettings(settings)`, `resize(width,height)`, `dispose()`. `split=1` means all raster; `split=0` means all traced. Reflection bounces/strength and shadow mode affect the traced branch; exposure, ambient/sun brightness, shadow strength, roughness, red opacity and resolution update both branches. Soft shadows use four deterministic sun directions; rough reflections use a bounded four-direction approximation. They remain deliberately different from raster PBR, not a calibrated reference integrator.

Ordinary surfaces now use low 0.04 base reflectance instead of mirror-like authored factors, plus default roughness .6 and reflection strength .45; only the gold surface retains intentional metallic reflectivity. Ambient fill is explicit instead of hard-coded. Ambient/sun/reflection strength all zero must make non-emissive objects black without changing the primary sky. Exposure cannot restore light from an all-zero surface contribution.

`objectOpacity` changes the red block only: 1 is solid, 0 removes it in primary/reflected/shadow visibility, intermediate values blend surface light with a straight-through ray. There is no bent ray, IOR, thickness absorption or general glass implementation. Fractional opacity disables that raster shadow caster because its depth map cannot represent partial transmission; traced shadow rays attenuate according to opacity. Background transparency remains an independent alpha/export control.

The scene also exposes `resetView()`, `setInteractionEnabled(boolean)` and `getViewState()` copied position/target arrays. OrbitControls owns a shared perspective camera; only the divider handle captures wipe gestures. Procedural floor pattern and background alpha affect both views; alpha is not glass. Frame targets apply to playback through a remainder-preserving clock and cannot disable browser VSync. Static views render on changes rather than an idle animation loop.

## Feedback and review ledger

References below to the earlier final browser run or its passing tests mean the seven-setting revision, unless a row explicitly describes the current material-correction source. They do not verify the new lighting/opacity implementation.

| Finding | Resolution or required future action | Evidence boundary |
|---|---|---|
| Ordinary blocks appeared glass-like without actual transparency | Reduce ordinary dielectric base reflectance to .04, lower global default to .45, add shared roughness with opaque default; keep gold intentionally metallic | Current default still uses .45/hard/.6/opacity1; traced roughness changes pixels; independent read-only review found no material issues |
| Surface brightness/shadow darkness could not be tuned independently | Replace hard-coded ambient/direct terms with explicit bounded exposure, ambient, sun and shadow-strength controls through staged Apply | Current browser check: zero ambient/sun/reflections produces surface mean0 in both views; exposure and shadow controls change both; 26 focused tests pass |
| User wanted material transparency distinct from background alpha | Add red-block-only opacity with straight-through blending; 0 removes geometry/shadow; disclose raster partial-shadow limitation and no refraction | Current browser check: red-classified pixels 7146→0 raster/7125→0 traced at opacity1→0; partial opacity differs; does not establish glass/material-parity support |
| Primary sky differed across wipe because clear color bypassed ACES | Primary miss now uses matching output conversion; reflected sky still participates in radiance | Final browser check compared actual canvas sky RGBA exactly |
| Drag after failed initialization could call an absent scene | Guard drag by ready/disposed state; reject unavailable renderer interactions | Code reviewed; forced-loss/device coverage remains future work |
| CPU intersection helper tests mirrored but did not exercise GLSL | Removed helper and three reference-only tests | Keep timeline/validation tests and actual shader/browser checks |
| Draft controls might update the image prematurely | Separate validated draft/applied snapshots; explicit Apply | Browser compared actual captured pixels before/after staging and Apply |
| Unsupported quality values could change targets/uniforms | Shared validator rejects invalid enums, non-finite values, fractional/out-of-range counts | Nine boundary tests plus browser rejection check |
| Public settings objects could bypass Apply through mutation | Private authoritative state; getters return independent snapshots | Final browser mutates returned snapshots and checks state remains unchanged |
| Error-state automation and non-boolean tracing values | Readiness guards on public operations; tracing type check | Final browser checks blocked error-state operations and invalid boolean |
| Playback re-enabled unchanged Apply | Recompute form/action state when playback clears busy | Final browser checks Apply remains disabled after recording |
| Builder review found state/variant/clip denominators absent from plan input | Added hash-identified frozen CoverageScope to Catalog contract | Plan self-review; runtime collection remains future work |
| Draft preset identity was not shown | Show draft matching preset/Custom separately from applied summary | Source review and final browser preset-label check |
| Frame target discarded timing remainder, causing a lower cadence | Used tested `advanceFrameClock` in actual playback | Three regression cases with controlled 16ms callbacks and uncapped mode |
| Recorder setup/error could leave streams alive or reject late | Wrapped setup/recording in cleanup, observed encoder rejection promptly and canceled playback on error | Browser injected constructor/encoder failures and checked ended tracks |
| Static cube atlas gate versus live HD atlas | Preserve as compatibility risk; run stated atlas matrix before claims | Source audit, not a reproduced rendering defect |
| Backend switching reload race and worker config synchronization | Required production lifecycle work | Source-derived risks, not fixed by the isolated demo |
| Benchmark delayed-key filtering and Cypress ordering | Repair before performance comparisons | Existing diagnostic benchmark is not trustworthy A/B evidence yet |
| GLTF mixers advance in render callbacks; generic update is no-op | Add explicit animation adapter and shared absolute-time clock | Required catalog/animation subproject |
| Registry/model name intersections can look like coverage | Keep inventory, geometry, materials and animation denominators separate | Counts are candidates, not successful preview percentages |

## Verification history and limits

### Current material correction — November 28, 2026

**26 focused tests passed:** 22 settings-boundary cases plus four tour/frame-clock cases. Scoped TypeScript and scoped source lint passed. A fresh temporary preview of the actual source completed browser capture with no JavaScript/shader errors; independent read-only review reported no material findings. This is scoped acceptance, not a claim that the full repository suites/build are green.

Current `.tmp/graphics-demo/verification.json` records all material checks and the previous browser regression checks as true. With ambient/sun/reflection strength zero the sampled surface-region mean was 0 in both branches. Exposure .25→2 changed that mean 89.74→214.59 in raster and 88.45→213.59 in tracing. Red opacity1→0 changed red-classified pixel counts 7146→0 and 7125→0 respectively. Partial opacity changed the image; shadow strength affected both paths; traced roughness affected pixels. These decoded image statistics concern the fixed synthetic region, not physical luminance or performance.

The fresh default still is `.tmp/graphics-demo/solid-materials-comparison.png`, captured at strength **.45**, **hard** shadows, roughness **.6**, red opacity **1**. The new `.tmp/graphics-demo/normal-vs-ray-traced.webm` deliberately uses strength **1**, **soft** shadows, roughness **.6**, opacity **1**; its applied settings and view are in `verification.json`. VP9 encoding/decoding succeeded at **960×604**, **10,708.8ms**, **125,996 bytes**. SHA-256 independently read from the current file: `1ff0833d1d4db79389eeee3e96533c7a630371d8364a1298294e2b34bfc2578d`. Do not describe the stronger-reflection video as the default appearance.

New media currently resides only in this native worktree's ignored `.tmp/graphics-demo/`. No new primary-project media copy is recorded. Preserve these artifacts and their source identity before cleanup; do not confuse them with the earlier copied recording. Physical desktop/mobile GPU performance, sustained heat/power behavior, full-game materials and full-app build recovery remain unverified.

### Earlier checkpoints

The following counts/media are historical November 28, 2026 results from before the expanded material schema; they do not replace the current scoped checks above.

The first demo passed four focused tests, client TypeScript and production rsbuild build, and browser pointer/toggle/keyboard/layout checks. A wall-clock recording was approximately 10,018ms and decoded at 960×604. Those captures were in the earlier worktree, which was later removed during external integration; they are historical evidence, not the final settings evidence.

The earlier seven-setting follow-up passed seventeen focused tests (one tour timeline, three frame-clock cases, thirteen settings-boundary cases), scoped TypeScript and scoped lint. A full client TypeScript check passed after generating ignored resource/alias files, before later shared-dependency changes blocked broad rechecks. Its browser verification covered draft isolation, actual pixel/resolution changes, rejection, sky parity, snapshots/state guards, pointer/keyboard/toggle, orbit/zoom/reset, texture/background alpha, frame-target application, recorder failure cleanup, responsive layout, video decoding and no page/shader errors.

Historical seven-setting media: VP9 WebM, **960×604**, **10,145.3ms** wall-clock recording, **324,002 bytes**. SHA-256: `455c8a6afc5b413c980aacdabbf8968a6769c2ded862b0356a6b8240813cf5ba`. The primary project's `.tmp/graphics-demo-controls/` copy was hash-checked against the task-worktree original. Its `verification.json` records then-applied settings, camera position/target, software-rendering mode and successful checks. This is original-geometry interaction evidence for that earlier revision, not the corrected material appearance or a hardware benchmark.

The full original unit run had 221 passing tests but failed the existing `militaryVehicles.test.ts` suite because it uses a different test API and Vitest sees no suite. The same failure was independently reproduced on unchanged main. Full lint also reports unrelated military/generated-shim issues. Do not claim the entire repository test/lint suite is green, and do not weaken its rules to pass this task.

## Environment changes and recovery

While this task was active, another integration updated main and removed the first linked worktree. The native worktree tool also reported a new default checkout that disappeared before relocation. A compliant project-local checkout was then created and registered; no development continued on main.

The installed dependency environment changed: `.bin` launchers were absent and full rsbuild startup subsequently failed to resolve existing Workbox dependency `@apideck/better-ajv-errors`. An offline pnpm attempt could not resolve the pinned package-manager executable in the sandbox cache; signature verification was not bypassed. Existing package binaries remain usable directly. No dependency versions were changed or new package installed by this follow-up.

During a later upstream-sync task, module resolution began pointing into `.worktrees/sync-upstream-next/node_modules`. Final broad rechecks then encountered missing Vitest command paths, ESLint's `zardoy` config, and the `ua-parser-js` type library. These are installation/integration blockers, not reported passing checks. Preserve earlier successful focused/browser evidence, then re-establish a stable dependency identity before relying on whole-project checks or comparing runs.

Both the earlier demonstration and current correction used a temporary esbuild wrapper of the **actual demo source modules** and existing viewer HTML/styles, served locally with Node on port 3004. The current run regenerated that wrapper from its material revision; it does not prove that the complete app builds in the changed installation. A preview URL requires its process to remain running. Repair the pinned install separately before release integration.

Temporary setup/recording scripts, bundles, screenshots and video belong in ignored `.tmp/graphics-demo/`. The worktree uses a junction to the primary installed dependencies. If removing that junction, unlink the junction itself; never recursively traverse it and delete the primary dependencies. Preserve media and source commits before archiving a worktree. These files are original geometry renders, not mod art; modpipe's separate rights rules remain intact.

## Resume checklist

### Object viewer and tooling follow-up

The dev-only object comparison now includes a Java 1.21.4 registry selector, existing built mod-package previews, supported procedural entity animation, and a bounded mesh ray-tracing experiment. Unsupported models and animations remain explicit; this is not full-game parity or all-mod support. Run `pnpm graphics:preview` for the local comparison and `pnpm graphics:verify` for its browser checks; `--modpack-work <directory>` on the preview command selects an existing local package work directory. See `scripts/graphics/preview.cjs` and `scripts/graphics/verify-objects.cjs` for actual behavior and prerequisites. Existing modpipe commands and skills remain the asset inspection/validation/capture workflow; a dedicated `graphics-evidence` skill and general benchmark CLI remain proposed, not installed.

For the wolf experiment see [wolf HD trial](../wolf-hd-trial.md): Faithful 32x Java provides a credited alternative texture from a pinned revision. The optional `wolf-hd.png` lives in ignored `.tmp/graphics-hd/` only; a fresh checkout will not have it. It must be separately acquired according to the documented attribution/license and verified before the HD option can work. The bundled vanilla texture is unchanged. The current preview has direct illumination and reflections, not full PBR pack support or bounced global illumination.

1. Read current main/task branch state; do not assume this session's paths, HEAD, or running server still exist.
2. Read current user instructions and applicable repository guidance; the user revoked the earlier AGENTS/workflow instructions for this correction. Do not reimpose the historical project-local checkout requirement without checking current authority; preserve the selected native branch and others' work.
3. Read the spec, plan, catalog/animation audit and demo notes. Confirm which design decisions remain open before production work.
4. Restore/verify the existing pinned dependency installation without bypassing package-manager verification. Rebuild renderer workers only from an owned renderer source checkout.
5. Run meaningful scoped checks and corrected-material browser captures: thirteen-field validation/draft/Apply, opaque rough default, zero ambient/sun/reflections → black objects, unchanged primary sky, red opacity zero absent in both branches, partial opacity limitation, orbit/wipe and recording. Regenerate ignored declarations as needed and distinguish baseline failures from new regressions. Record current results rather than replacing history with assumptions.
6. Preserve a classic baseline and implement the plan's evidence/control foundations. Begin the catalog/animation subproject with complete inventory and one real player animation adapter, rather than extending hard-coded primitive boxes to impersonate all entities.
7. Keep raster/tracing scene snapshots and animation time synchronized. Prove actual geometry/material/animation support per entry and version; keep unsupported entries visible with reasons.
8. Require independent review and physical-device evidence before production integration. Do not infer approval to install a new framework, ship the full design, or merge/release from the existence of this dossier.
