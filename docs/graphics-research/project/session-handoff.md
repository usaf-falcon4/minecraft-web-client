# Graphics project session handoff

Recorded November 28, 2026. Read [the specification](spec.md), [implementation plan](implementation-plan.md), and [demo verification](../demo.md) before continuing. The research library is linked from [the project index](README.md).

## Confirmed user intent

The user wants richer Minecraft graphics, potentially HD textures, ray tracing and newer browser APIs, with an enhanced appearance that can be turned off. Quality, effects and distances should be adjustable. Desktop and mobile are equal targets.

The user requested deeper research into browser/framework capabilities and exact code extension points, followed by a small roughly ten-second normal-versus-ray-traced demonstration. The requested interaction is a tracing toggle plus a divider dragged right/left. A small scene in the existing object-viewer area is acceptable.

Subsequent requests add quality controls with explicit Apply and explanations, a full standalone project design/plan, and a searchable/selectable inventory of Minecraft objects including entities with animation playback. The catalog/animation request is a required next subproject; it is not fulfilled by displaying the prototype's eleven boxes.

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
| No new framework/CLI/dependency installed | Existing tools cover the prototype; repository requires vetting/approval before additions |
| Production migration gated on evidence | Engineering recommendation; current measurements cannot prove WebGPU or whole-game performance gains |

Production presets, minimum devices, exact artistic direction, Java-version coverage, PBR format support and gameplay-versus-photo tracing goals remain proposed/open where the specification says so. Do not convert an engineering recommendation into recorded user approval.

## Implementation state

The original comparison/research were integrated into main externally during this session (`b1a3a156` research, `4bbd065e` original demo). The follow-up settings and dossier were developed from `4bbd065e` in:

```text
C:/Users/parke/Documents/github/minecraft-web-client/.worktrees/graphics-controls
codex/task/graphics-controls-integration
feature parent: codex/feature/graphics-controls
```

The current task owns `src/modpackViewer/graphicsDemo.ts`, `graphicsDemoScene.ts`, `graphicsDemoSettings.ts`, associated meaningful tests, viewer HTML styles, and the new research/project documents. It removes the old CPU intersection helper test because rendering used a separate GLSL implementation. Preserve unrelated main changes and existing modpack workflows.

Verified source checkpoint: **`0041afb8` — `feat(viewer): add applied ray quality and camera controls`**. It includes the reviewed settings/camera implementation and seventeen focused regression cases. The later dossier checkpoint adds documentation only. Neither checkpoint merges or publishes production work.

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
}
```

Default: `{reflectionBounces:3, reflectionStrength:1, shadows:'hard', renderScale:1, texturePattern:'checker', transparentBackground:false, frameLimit:false}`. It is Custom, not High. The original four Low/Balanced/High values are `0/.25/hard/.5`, `2/.75/hard/.75`, and `3/1/soft/1`. Their added values respectively are `plain/false/30`, `checker/false/60`, and `checker/false/false`. Preset buttons stage values. Apply validates and changes the renderer; Reset draft stages defaults. Draft and applied preset identities are shown separately. Tracing off preserves selected values and divider position.

The scene API is `GraphicsDemoScene(canvas, width?, height?)`, `render(split,tracedEnabled)`, `applySettings(settings)`, `resize(width,height)`, `dispose()`. `split=1` means all raster; `split=0` means all traced. Resolution applies to both branches; shadows/reflections affect the traced branch. Soft shadows use four deterministic sun directions. Reflection shading is deliberately simplified and differs from raster PBR.

The scene also exposes `resetView()`, `setInteractionEnabled(boolean)` and `getViewState()` copied position/target arrays. OrbitControls owns a shared perspective camera; only the divider handle captures wipe gestures. Procedural floor pattern and background alpha affect both views; alpha is not glass. Frame targets apply to playback through a remainder-preserving clock and cannot disable browser VSync. Static views render on changes rather than an idle animation loop.

## Feedback and review ledger

| Finding | Resolution or required future action | Evidence boundary |
|---|---|---|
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

The first demo passed four focused tests, client TypeScript and production rsbuild build, and browser pointer/toggle/keyboard/layout checks. A wall-clock recording was approximately 10,018ms and decoded at 960×604. Those captures were in the earlier worktree, which was later removed during external integration; they are historical evidence, not the final settings evidence.

The settings follow-up passes seventeen focused tests (one tour timeline, three frame-clock cases, thirteen settings-boundary cases), scoped TypeScript and scoped lint. A full client TypeScript check passed after generating ignored resource/alias files, before later shared-dependency changes blocked broad rechecks. Final browser verification covers draft isolation, actual pixel/resolution changes, rejection, sky parity, snapshots/state guards, pointer/keyboard/toggle, orbit/zoom/reset, texture/background alpha, frame-target application, recorder failure cleanup, responsive layout, video decoding and no page/shader errors.

Final captured media: VP9 WebM, **960×604**, **10,145.3ms** wall-clock recording, **324,002 bytes**. SHA-256: `455c8a6afc5b413c980aacdabbf8968a6769c2ded862b0356a6b8240813cf5ba`. The primary project's `.tmp/graphics-demo-controls/` copy was hash-checked against the task-worktree original. `verification.json` also records applied settings, camera position/target, software-rendering mode and each successful browser check. This is original-geometry visual/interaction evidence, not a hardware benchmark.

The full original unit run had 221 passing tests but failed the existing `militaryVehicles.test.ts` suite because it uses a different test API and Vitest sees no suite. The same failure was independently reproduced on unchanged main. Full lint also reports unrelated military/generated-shim issues. Do not claim the entire repository test/lint suite is green, and do not weaken its rules to pass this task.

## Environment changes and recovery

While this task was active, another integration updated main and removed the first linked worktree. The native worktree tool also reported a new default checkout that disappeared before relocation. A compliant project-local checkout was then created and registered; no development continued on main.

The installed dependency environment changed: `.bin` launchers were absent and full rsbuild startup subsequently failed to resolve existing Workbox dependency `@apideck/better-ajv-errors`. An offline pnpm attempt could not resolve the pinned package-manager executable in the sandbox cache; signature verification was not bypassed. Existing package binaries remain usable directly. No dependency versions were changed or new package installed by this follow-up.

During a later upstream-sync task, module resolution began pointing into `.worktrees/sync-upstream-next/node_modules`. Final broad rechecks then encountered missing Vitest command paths, ESLint's `zardoy` config, and the `ua-parser-js` type library. These are installation/integration blockers, not reported passing checks. Preserve earlier successful focused/browser evidence, then re-establish a stable dependency identity before relying on whole-project checks or comparing runs.

To keep the demonstration reviewable, its final browser run uses a temporary esbuild wrapper of the **actual checked-in demo modules** and existing viewer HTML/styles, served locally with Node on port 3004. This is not proof that the complete app currently builds in the changed installation. The original production build passed before that environment change. Repair the pinned install separately before a release integration.

Temporary setup/recording scripts, bundles, screenshots and video belong in ignored `.tmp/graphics-demo/`. The worktree uses a junction to the primary installed dependencies. If removing that junction, unlink the junction itself; never recursively traverse it and delete the primary dependencies. Preserve media and source commits before archiving a worktree. These files are original geometry renders, not mod art; modpipe's separate rights rules remain intact.

## Resume checklist

1. Read current main/task branch state; do not assume this session's paths, HEAD, or running server still exist.
2. Load `AGENTS.md` and canonical `project-workflow`; work only in project-local `.worktrees/` on feature/task branches.
3. Read the spec, plan, catalog/animation audit and demo notes. Confirm which design decisions remain open before production work.
4. Restore/verify the existing pinned dependency installation without bypassing package-manager verification. Rebuild renderer workers only from an owned renderer source checkout.
5. Run meaningful scoped checks, regenerate ignored resource declarations as needed, and distinguish baseline suite failures from new regressions.
6. Preserve a classic baseline and implement the plan's evidence/control foundations. Begin the catalog/animation subproject with complete inventory and one real player animation adapter, rather than extending hard-coded primitive boxes to impersonate all entities.
7. Keep raster/tracing scene snapshots and animation time synchronized. Prove actual geometry/material/animation support per entry and version; keep unsupported entries visible with reasons.
8. Require independent review and physical-device evidence before production integration. Do not infer approval to install a new framework, ship the full design, or merge/release from the existence of this dossier.
