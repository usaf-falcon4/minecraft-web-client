> **Current navigation:** This document contains historical status and baseline statements. See the [project README](README.md) for current workflow, success gates and reevaluation rules; verify claims against current code and evidence.

# Switchable Enhanced Graphics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver truthful version-scoped object/animation comparisons and controllable enhanced game graphics while preserving classic rendering and equal desktop/mobile correctness.

**Architecture:** Extend the existing viewer and explicit game-renderer interfaces. Build one catalog, animation clock, validated settings resolver and evidence runner before adding bounded renderer features; keep the synthetic analytic demonstration, arbitrary-mesh tracing and game backends separate.

**Tech Stack:** TypeScript, React, installed three.js r184, minecraft-renderer, minecraft-data, Node 22+, rsbuild, existing Vitest/Cypress and optional installed sharp; new dependencies require separate approval.

**Spec:** [spec.md](spec.md), including D1–D11, C1–C4 and P1–P4; supporting implementation details are in [extension-blueprint.md](../extension-blueprint.md) and [catalog-and-animation.md](../catalog-and-animation.md).

## Global Constraints

- Status: **proposed production design; authorized isolated demonstration work is in progress**. This plan records future work, not approval to ship it.
- Desktop and mobile receive equal correctness and usability attention; effective resource budgets may differ.
- Current game networking, worlds, controls, meshing and ordinary rendering must remain functional.
- Rendering farther cannot manufacture chunks the server has not delivered; graphics limits do not change server simulation.
- No new framework, CLI, package, encoder, model weight or service is required for the first comparison/settings work.
- Renderer code must never reach into the global Mineflayer bot; preserve explicit world/player/resource interfaces.
- Do not patch installed pnpm files as the workflow or assume the published package includes every build input.
- Preserve the current native checkout and task branch; the user revoked the earlier project-local worktree policy. Assign explicit ownership when work is delegated.
- Modpack source bytes, manifests and job evidence continue to use modpipe and its existing rights/judgment rules.
- Software/SwiftShader captures prove reproducible appearance/correctness only; physical GPU measurements establish that device's behavior.
- Browser APIs do not provide portable exact free VRAM, device temperature or battery-drain telemetry; label estimates/inference honestly.
- Use at least 44px touch targets; preserve keyboard access, visible focus, explanations and no horizontal page overflow.

## Review Focus

- Corrupt/hostile saved, query, import and server values must not allocate invalid targets or erase locked requests; Task 4 pins false/zero/colon/NaN cases.
- Late object/backend loads and failed Apply must not replace the latest selection or last working view; Tasks 1, 5 and 6 test ownership/rollback.
- Skinning, morphs and animated alpha can move shadows after a scrub; Tasks 7 and 9 test the real deformed tracing input, not a duplicate intersection helper.
- Empty/filtered/version-switched inventories must retain unsupported entries and frozen denominators; Task 6 tests actual registry identity sets.
- Hidden/resumed/context-lost phones must retain settings and produce an honest fallback rather than stale timing or pose claims; Tasks 5, 9 and 14 cover these paths.

---

## Baseline, execution and ownership

The current starting point is the dev-only `/asset-viewer.html?graphics-demo=1` synthetic box/floor comparison with toggle/wipe/tour/recording, thirteen staged controls and shared orbit/zoom/reset. Reverify delivered behavior on the current HEAD; unchecked production tasks below are not completed by documentation. The demo is **not** a selectable block/item/entity catalog, mesh tracer, game backend or animation player.

The follow-up's shared schema is `GraphicsDemoSettings` in `src/modpackViewer/graphicsDemoSettings.ts`: `reflectionBounces` integer 0..3, `reflectionStrength` finite 0..1, `shadows:'off'|'hard'|'soft'`, `renderScale:0.5|0.75|1`, `texturePattern:'checker'|'plain'`, `transparentBackground:boolean`, `frameLimit:30|60|false`, plus finite `exposure` 0.25..2, `ambientIntensity` 0..1, `sunIntensity` 0..2, `shadowStrength` 0..1, `roughness` 0..1 and red-only `objectOpacity` 0..1. All thirteen fields use draft → Apply. Exact default snapshot: `{reflectionBounces:3,reflectionStrength:0.45,shadows:'hard',renderScale:1,texturePattern:'checker',transparentBackground:false,frameLimit:false,exposure:1,ambientIntensity:0.08,sunIntensity:1,shadowStrength:1,roughness:0.6,objectOpacity:1}` (Custom).

Low/Balanced/High use bounces/strength/shadows/scale/roughness `0/0/hard/.5/.85`, `2/.35/hard/.75/.65`, and `3/.55/soft/1/.45`, and respectively add `{texturePattern:'plain',transparentBackground:false,frameLimit:30}`, `{texturePattern:'checker',transparentBackground:false,frameLimit:60}`, `{texturePattern:'checker',transparentBackground:false,frameLimit:false}`. All use exposure 1, ambient .08, sun 1, shadow strength 1 and red opacity 1. These are synthetic comparison presets, not calibrated production policies.

Material-correction acceptance: ordinary surfaces use dielectric base reflectance .04 and default opaque geometry. Exposure, ambient/sun brightness, shadow strength, roughness and red opacity affect both paths. Zero ambient/sun/reflections makes objects black while preserving the reference sky. Rough tracing uses four bounded glossy paths; red opacity uses straight-through blending without refraction, with fractional raster shadow casting disabled because its depth map cannot represent partial transmission. The current 26 focused tests and software-browser pixel checks are recorded in [demo verification](../demo.md); physical-device performance remains unmeasured.

The bounded texture control changes the authored floor pattern only; transparent background changes canvas background alpha only, not glass/transmission/material opacity. Browser requestAnimationFrame presentation remains display-scheduled: false means no additional application cap, **not VSync disabled**. The static scene renders on demand; its 30/60 cap governs the tour/playback loop rather than pretending a dormant scene continuously produces frames. Orbit/zoom/reset are immediate shared-camera inspection controls, outside staged quality settings; divider dragging belongs to its handle/native range so canvas gestures remain available for orbit and zoom.

All paths below are client-repository-relative unless prefixed `renderer:`. Before editing renderer files, Task 2 must identify a matching owned source checkout; `renderer:src/three/...` means that checkout's path, never `node_modules/minecraft-renderer`. Renderer source ownership/build tooling remains an explicit prerequisite, not a fictitious checked-in `renderer/` directory.

| Owner | Exclusive responsibility; shared changes serialized |
|---|---|
| Integration/evidence worker | `scripts/graphics/`, benchmark repair, dependency/build identity, root package wiring, rsbuild and evidence schemas |
| Controls/lifecycle worker | `src/graphics/`, options ingress/storage/UI/worker mapping, backend transitions and resolution; shared contract changes land first |
| Catalog/animation worker | `src/modpackViewer/catalog*`, `objectAdapters*`, `animationClock*`, selection UI and source adapters; no fabricated Java parity |
| Tracing/effects worker | `src/modpackViewer/meshTracing*` and the explicitly assigned renderer material/pass files, after shared frame contracts freeze |
| Independent verifier | Rebuild, recapture, device checks and review only; cannot edit worker output to obtain a pass |

Do not execute all subprojects at once. Each acceptance gate yields working software; later acceptance cannot waive an earlier failure. Review a unit before its logical commit, then independently review the assembled subproject. No worker approves its own evidence. Keep existing modpack porter/judge separation for actual modpack jobs.

### Commands and evidence conventions

Use `node node_modules/vitest/vitest.mjs run <filter>` for client tests (configured root is `src`); use `node node_modules/typescript/bin/tsc --noEmit` and `node node_modules/eslint/bin/eslint.js "{src,cypress}/**/*.{ts,js,jsx,tsx}"` for integration checks. These direct entry points avoid missing `.bin` wrappers and do not bypass pnpm signatures.

Future script tests use `node node_modules/vitest/vitest.mjs run --config scripts/graphics/vitest.config.ts <filter>`; Task 3 creates that config. CLI examples are **proposed commands**, available only after that task: `node node_modules/tsx/dist/cli.mjs scripts/graphics/cli.ts <verb>`. Task 2 must first verify these modules exist; install/repair through normal authorized dependency setup if they do not.

Browser acceptance assumes a verified dev server. Run `node node_modules/cypress/bin/cypress run --browser chrome --spec cypress/e2e/graphics_comparison.spec.ts --config baseUrl=http://localhost:3000`. Existing rsbuild prep shells out to tsx, so missing local executable wrappers remain a setup blocker even when `node node_modules/@rsbuild/core/bin/rsbuild.js dev --port 3000` exists; repair setup, never disable signature checks.

Once the owned renderer is set up, run from its root: `node node_modules/vitest/vitest.mjs run <test-path>` and `node node_modules/typescript/bin/tsc --noEmit`; build with `node scripts/buildLib.mjs --minify`, `node scripts/buildMesherWorker.mjs`, then `node scripts/buildThreeWorker.mjs`. Task 2 verifies these source files and tool modules; their appearance in published package scripts alone is not proof they are present. Client build is `node node_modules/@rsbuild/core/bin/rsbuild.js build` after normal prep prerequisites pass.

Store bulky runs under ignored `.tmp/graphics-runs/<run-id>/`; keep manifests, raw samples, settings/source hashes, capabilities, summaries, screenshots/video and review together. Add new durable fixtures only when source-owned/synthetic. Modpack captures keep their prescribed lifecycle/locations. Every task's red run must fail for its named requirement, not a broken dependency; its green run must pass that same test plus relevant existing regressions.

## Subproject A — Reproducible renderer/evidence and safe controls

### Task 1: Accept the delivered staged demonstration

**Files:** Modify `src/modpackViewer/graphicsDemo.ts`, `graphicsDemoScene.ts`, `graphicsDemoSettings.ts`, `index.ts`, `index.html` only for demonstrated defects; extend `graphicsDemoSettings.test.ts` and create `cypress/e2e/graphics_comparison.spec.ts`.
**Interfaces:** Preserve `validateGraphicsDemoSettings(value:unknown):GraphicsDemoSettings`, scene `applySettings(settings:GraphicsDemoSettings):void`, `resetView():void`, `setInteractionEnabled(enabled:boolean):void`, and `getViewState():{position:number[];target:number[]}`. Preserve `__graphicsDemo` thirteen-field draft/applied staging, Apply, toggle/wipe, play/record/capture, `resetView():void` and `viewState():{position:number[];target:number[]}`. No production options are implied; use installed `three/examples/jsm/controls/OrbitControls.js`, not another camera library.
- [ ] Write validator/browser regressions: every thirteen-field edit/preset is draft-only; failed Apply preserves prior view/settings; zero bounces/strength removes reflections; scale and floor pattern stay matched; transparent background changes alpha in both halves without making boxes transparent. Assert defaults equal the complete snapshot above and reject invalid pattern/boolean/frame-limit values before mutation.
- [ ] Run the client test filter `modpackViewer/graphicsDemoSettings.test.ts` and browser command above; reproduce a named missing D1–D11 behavior before changing it. If already passing, retain evidence and do not manufacture a redundant fix.
- [ ] Complete only failed behavior: copied complete snapshots, validation before uniforms/allocation, transactional commit/rollback, busy locks, field explanations, preset/Custom and actual dimensions. Add shared OrbitControls camera change rendering, zoom limits/reset, handle-only divider drag and keyboard range; reject failed/disposed interactions and dispose listeners/controls.
- [ ] Extend browser regression: canvas drag changes camera without moving divider; handle/range changes divider without changing camera; wheel/pinch zoom and reset affect both halves identically. Playback/recording locks interaction and retains one applied/view snapshot. Verify frame caps affect playback cadence while duration stays ten seconds; false reports browser-scheduled/unlimited, never VSync-off.
- [ ] Rerun both commands; expect PASS. Capture normal/traced/wipe, orbit/reset, keyboard/touch, alpha PNG/background composition, same sky, no-package startup and encoded ten-second playback with thirteen applied fields plus camera state. A video may composite alpha onto an explicit backdrop; disclose that separately from PNG transparency. Verify canonical asset/texture-animation captures unchanged.
- [ ] Review and commit explicit changed paths with `feat(viewer): stage validated ray settings before apply`; leave unrelated work unstaged.

### Task 2: Establish renderer ownership and matching worker receipt

**Files:** Modify `package.json`, `pnpm-lock.yaml`, `rsbuild.config.ts`; create `scripts/graphics/buildReceipt.ts`, `scripts/graphics/__tests__/buildReceipt.test.ts`; renderer build files only if the owned source actually requires a correction.
**Interfaces:** Produce `collectBuildReceipt(input:{clientRoot:string;rendererRoot:string}):Promise<BuildReceipt>` and `assertMatchingBuild(receipt:BuildReceipt):void`; receipt includes commits/dirty state, package/lockfile hashes and copied mesher/threeWorker/WASM hashes with source/build provenance.
- [ ] Author synthetic-file regression `rejects a copied worker from a different renderer build`; `expect(()=>assertMatchingBuild(mismatchedReceipt)).toThrow(/worker|build/i)`. Include missing artifact and unowned `node_modules` source cases.
- [ ] Before Task 3's config exists, run `node node_modules/vitest/vitest.mjs run --root . scripts/graphics/__tests__/buildReceipt.test.ts`; expect the provenance assertion to fail against the old implicit copy behavior.
- [ ] Obtain/pin a source revision matching the installed renderer; wire an owned built package, rebuild library/mesher/threeWorker using that checkout's declared scripts, and verify required inputs exist. Record unchanged pinned WASM provenance; a WASM change requires its actual reproducible toolchain, not an invented artifact.
- [ ] Rerun the same receipt test; expect PASS. A clean client build must identify matching source/worker artifacts; absent source/build inputs stop this gate with a concrete report. Run renderer `unit-test --run` and `typecheck` using its own verified commands separately from client tsc/build.
- [ ] Review receipt and wiring; commit explicit paths with `build(renderer): pin matching source and worker artifacts`.

### Task 3: One deterministic scenario/evidence CLI and valid timers

**Files:** Create `scripts/graphics/cli.ts`, `scenario.ts`, `compare.ts`, `vitest.config.ts`, `__tests__/scenario.test.ts`, `__tests__/compare.test.ts`; create `src/graphics/evidence.ts`, `gpuTimings.ts`, `gpuTimings.test.ts`, `src/benchmarkAdapter.test.ts`; modify `src/benchmark.ts`, `benchmarkAdapter.ts`, and `cypress/e2e/rendering_performance.spec.ts`.
**Interfaces:** Produce `probe`, `run`, `sweep`, `compare` CLI verbs; `runScenario(spec:ScenarioSpec,outputDir:string):Promise<RunManifest>` and `compareRuns(a:RunManifest,b:RunManifest):ComparisonResult`. ScenarioSpec freezes version/source/scene hash, camera/checkpoints, simulation time, viewport/settings, warmup/sample windows and run order; manifest adds BuildReceipt, actual backend, capabilities and instrumentation validity.
- [ ] Add red assertions for delayed formatted-key retention, read-after-wait order, mismatched scene/build/instrumentation rejection, unsupported timer `value:null`, disjoint sample exclusion and bounded pending-query cleanup. `expect(compareRuns(a,otherScene).comparable).toBe(false)`; never compare missing timing to zero.
- [ ] Run script config tests and client filters `graphics/gpuTimings.test.ts benchmarkAdapter.test.ts`; expect FAIL for those invariants. Run the benchmark spec only after its fixture is immutable and readiness bounded.
- [ ] Implement CLI with existing Node WebSocket/fs/crypto and installed image decoding; reuse browser-driver conventions, not modpipe capture records. Implement one query owner, asynchronous availability, timestamp-support checks and loss cleanup; export CPU submission and delivered-frame intervals separately.
- [ ] Rerun tests; expect PASS. `... cli.ts probe --out .tmp/graphics-runs/probe` must record actual capabilities; `run --scenario <frozen-file> --out <new-dir>` emits raw manifest/samples/summary/captures. `sweep --matrix <frozen-file>` is serial/bounded; `compare --baseline <dir> --candidate <dir> --out <new-dir>` refuses incompatible metadata. No overwrite or hand-edited results.
- [ ] Independently verify repeated same-scene images and paired hardware metrics; approve any new CLI/tool adoption per repository policy before adding it. Commit `feat(graphics): capture comparable scene evidence with valid timings`.

### Task 4: One production request validator across every ingress

**Files:** Create `src/graphics/settings.ts`, `settings.test.ts`; modify `src/optionsStorage.ts`, `appConfig.ts`, `core/importExport.ts`, `customChannels.ts`, `react/AllSettingsEditor.tsx`, `defaultOptions.ts`, `optionsGuiScheme.tsx`, `rendererOptionsSync.ts`.
**Interfaces:** Produce `parseGraphicsRequest(value:unknown):GraphicsRequest`, `resolveGraphics(request:GraphicsRequest,policy:GraphicsPolicy,caps:GraphicsCapabilities):EffectiveGraphics`. GraphicsRequest keeps existing flat settings plus implemented enhanced enable/preset/sparse overrides; EffectiveGraphics contains backend, values, reasons and pending changes and is never persisted as requested preferences.
- [ ] Add table tests per ingress for false/zero, malformed JSON, `value:with:colons`, NaN/infinity, fractional counts, unknown keys/enums, locks and session-only values. Assert saved requests remain equal after capability restriction/recovery; explicit reset respects forced policy.
- [ ] Run client filter `graphics/settings.test.ts`; expect FAIL at existing unguarded/truthiness paths. Tests must call the actual parsers/import/server entry adapters, not only a standalone validator.
- [ ] Parse query at the first colon with guarded JSON, test presence rather than truthiness, route all ingress through validation/locks, preserve stated precedence and idempotent migration. Deny server-driven expensive backend/effect activation. Expose only functioning settings through existing storage/export/reset/UI; label frame cap independently from VSync, canvas alpha independently from material transparency, and floor pattern independently from texture packs.
- [ ] Rerun filter; expect PASS. Confirm preset defaults/overrides, explicit Use preset values, requested/effective labels and persistence freeze through the served UI; invalid input leaves current rendering usable.
- [ ] Review trust boundaries and serialization; commit `feat(graphics): validate requests across settings ingress`.

### Task 5: Serialize application, resolution and backend recovery

**Files:** Create `src/graphics/lifecycle.ts`, `lifecycle.test.ts`; modify `src/appViewerLoad.ts`, `optionsGuiScheme.tsx`, `rendererOptionsSync.ts`, `react/OptionsItems.tsx`; renderer:`src/graphicsBackend/types.ts`, `appViewer.ts`, `src/three/documentRenderer.ts`, `graphicsBackendOffThread.ts`; create renderer:`src/graphicsBackend/graphicsLifecycle.test.ts`.
**Interfaces:** Produce `applyGraphics(request:GraphicsRequest,signal:AbortSignal):Promise<EffectiveGraphics>`; one generation owns setup/resources. `computeRenderSize(css:{width:number;height:number},dpr:number,limits:{maxDpr:number;scale:number;maxPixels:number;maxDimension:number}):{width:number;height:number}` is pure and shared by main/worker application.
- [ ] Add red cases for disabled/unknown backend, menu without world, A→B→A late resolution, failed target allocation, worker background-limit delivery and context recovery. Assert one live owner, stale initialization disposed once, saved request unchanged; DPR-3 390×844 under cap 1.5 yields 585×1266 before pixel-budget reduction.
- [ ] Run client filter `graphics/lifecycle.test.ts` and renderer filter `src/graphicsBackend/graphicsLifecycle.test.ts`; expect FAIL for reproduced switching/resize gaps, not a synthetic mock-only acceptance.
- [ ] Fix shared causes: separate enhanced-off/rendering-off/backend choice, live/remesh/rebuild/restart actions, latest-generation cancellation, worker config messages, bounded dimensions/targets, explicit loss/recovery/fallback. Reuse worker/chunk reload; do not reconnect the bot for ordinary visual changes.
- [ ] Rerun tests; expect PASS. Browser-run menu/world toggles, tiny/orientation resize, repeated enable/disable and forced loss with restored scene. Verify any actual supported tearing/presentation control via capability, never browser-name or frame-limit inference; unsupported VSync changes receive an honest explanation. World/network/HUD remain correct; Android-warning worker path is never auto-selected from API presence alone.
- [ ] Review frame/worker ownership and cleanup; commit `fix(graphics): serialize application and preserve fallback requests`.

**A acceptance:** D1–D11 and P1 pass on assembled HEAD; trustworthy baseline/build receipt exists. P3/P4 remain unaccepted until physical-device runs. This is a useful safe-controls/evidence release even before new effects.

## Subproject B — Complete selectable catalog and synchronized animation

### Shared contracts for Tasks 6–9

Define these exports in `src/modpackViewer/catalogTypes.ts` during Task 6; later tasks extend only by reviewed additive changes:

```ts
type ObjectKind = 'block' | 'item' | 'entity'
type Capability = { status:'supported'|'partial'|'unsupported'|'missing'|'failed'|'unknown'; reason:string }
type ObjectKey = { version:string; sourceId:string; kind:ObjectKind; namespace:string; registryId:string }
type Selection = { key:ObjectKey; state:Readonly<Record<string,string>>; variantId:string }
type CatalogEntry = { key:ObjectKey; displayName:string; raster:Capability; tracing:Capability; animation:Capability }
type CoverageScope = { fixtureHash:string; states:number; variants:number; clips:number }
type Catalog = { identityHash:string; entries:readonly CatalogEntry[]; denominator:Record<ObjectKind,number>; coverageScope:Readonly<CoverageScope> }
type CoverageCounts = { inventory:number; raster:number; tracing:number; animated:number; unsupported:number; unknown:number }
type CoverageReport = { catalogHash:string; byKind:Record<ObjectKind,CoverageCounts>; states:number; variants:number; clips:number }
type Clip = { id:string; kind:'authored'|'procedural'|'static'; durationSeconds:number; capability:Capability }
type AnimationState = { clipId:string; timeSeconds:number; playing:boolean; loop:boolean; speed:number }
type FrameStamp = { selectionHash:string; sceneRevision:number; clipId:string; timeSeconds:number; inputHash:string }
```

Task 6 implements `getCoverage(catalog:Catalog):CoverageReport`; its states/variants/clips fields come from `catalog.coverageScope`, frozen with an identified fixture hash before collection, never inferred from loaded entries. Validate nonnegative integer scope counts and include that scope in the catalog identity hash. Keep geometry representation, material readiness and animation capability separately inspectable even when a headline mode is partial.

Task 7 defines `PoseSnapshot={stamp:FrameStamp;parts:readonly MeshPart[];materials:readonly MaterialRecord[];sourceHash:string;materialHash:string}`. `MeshPart` owns positions/normals/UVs as Float32Arrays, Uint16/32 indices, Float32Array world/instance matrices, stable part/material IDs and texture phase. `MaterialRecord` records ID, linear base color, opacity/alpha policy, roughness/metalness/emission and referenced texture hashes. Unsupported fields are recorded, not guessed. Avoid GPU objects in worker messages.

`ObjectPreviewAdapter` exposes `load(selection:Selection,signal:AbortSignal):Promise<void>`, `listClips():readonly Clip[]`, `evaluate(state:AnimationState,inputs:Readonly<Record<string,number|boolean|string>>):Promise<PoseSnapshot>`, `dispose():void`. Adapter disposal releases owned resources only; shared cached textures need explicit ownership. Registry/model/texture versions and mapped-model identity stay separate in capture metadata.

### Task 6: Inventory every version-scoped block, item and entity

**Files:** Create `src/modpackViewer/catalogTypes.ts`, `catalog.ts`, `catalog.test.ts`, `objectAdapters.ts`; modify `src/modpackViewer/index.ts`, `index.html`; reuse `modelResolver.ts`, client supported-version/minecraft-data sources and existing entity/item adapters.
**Interfaces:** Produce `loadCatalog(version:string,sourceId:string,signal:AbortSignal):Promise<Catalog>` and `filterCatalog(catalog:Catalog,query:{text:string;kind?:ObjectKind;support?:Capability['status']}):readonly CatalogEntry[]`; sourceId identifies pinned vanilla registry/data or a separately counted modpack package/job.
- [ ] Write registry-set equality tests: block/item/entity keys match **all** entries of the pinned version, including missing models; empty/filter results leave denominator unchanged. Include legacy-name normalization without losing IDs, namespaced collisions, version absence versus unsupported rendering, and separate mapped-model versus exact geometry status.
- [ ] Run client filter `modpackViewer/catalog.test.ts`; expect FAIL because a package gallery/synthetic list is not a complete registry inventory.
- [ ] Freeze first version/source revision and inventory hashes; reuse optimized browser minecraft-data restoration rather than bundling every raw version initially. Build list/search/category/support/source selection, state/model/equipment variants and visible capability/count reports. Retain shared orbit/zoom/reset for real selected objects, with declared camera framing/bounds. Declare finite NBT/procedural fixtures separately; never count filters or fallback cubes as completeness. Cancel stale loads and clear old content on missing selection.
- [ ] Rerun test; expect PASS. Select every row even when unsupported; test version/source switches, item sprites, non-cube blocks, entities, invalid IDs and failed loads through real adapters. Keep modpack denominators/rights separate and canonical captures unchanged.
- [ ] Review inventory completeness and unsupported report; commit `feat(viewer): inventory versioned blocks items and entities`.

### Task 7: One animation clock and real raster pose evaluation

**Files:** Create `src/modpackViewer/animationClock.ts`, `animationClock.test.ts`, `objectAdapters.test.ts`; extend `catalogTypes.ts`, `objectAdapters.ts`, `index.ts`, `index.html`; renderer entity-animation adapters only through explicit source-owned interfaces.
**Interfaces:** Produce `advanceAnimation(state:AnimationState,deltaSeconds:number,clip:Clip):AnimationState` and `sampleComparison(adapter:ObjectPreviewAdapter,state:AnimationState,inputs:Readonly<Record<string,number|boolean|string>>):Promise<PoseSnapshot>`. Both views consume exactly the returned FrameStamp and pose; presentation wipe time is separate.
- [ ] Add real two-keyframe clip tests: paused/static state never advances; seek 0.5 evaluates midpoint; loop at duration returns time 0; nonloop clamps; speed 2 doubles elapsed animation time. Assert `rasterStamp` equals `tracingStamp`, two render passes cannot advance the clock twice, missing clips/procedural drivers remain unsupported, and late pose loads cannot replace a newer selection.
- [ ] Run client filters `modpackViewer/animationClock.test.ts` and `modpackViewer/objectAdapters.test.ts`; expect FAIL before playable adapters exist.
- [ ] Add clip/state selection, play/pause, scrub, loop, finite positive speed and visible time; default speed 1. Own one absolute-time mixer/controller; adapt the current per-child `onBeforeRender` timer rather than advancing it once per view. Durationless procedural previews use an explicitly bounded fixture interval and reset/replay or absolute-time driver. Evaluate skeleton/morph/instance/texture poses before either branch renders.
- [ ] Rerun filters; expect PASS. Browser-capture equal-time start/mid/end poses and paused scrub, texture-frame/loop seam, procedural reset and selection changes. Static-only objects display static support; they are never marked animated because a play button exists.
- [ ] Review actual pose data and clip/source identity; commit `feat(viewer): compare selected animations on one clock`.

**B acceptance:** C1–C4 inventory/selection/clock obligations are met for the frozen release scope; every missing representation remains selectable and counted unsupported. Animated tracing is explicitly unavailable until Task 9; this gate must not claim all objects render or animate.

## Subproject C — Actual object mesh tracing and deformation updates

### Task 8: Convert real selected geometry/materials into a bounded tracer

**Files:** Create `src/modpackViewer/meshTracingScene.ts`, `meshTracingScene.test.ts`; extend `objectAdapters.ts`, `catalogTypes.ts`, `index.ts`; keep `graphicsDemoScene.ts` synthetic and unchanged as reference.
**Interfaces:** Produce `prepareTraceScene(pose:PoseSnapshot,signal:AbortSignal):Promise<TraceScene>`; TraceScene exposes `stamp:FrameStamp`, `capability:Capability`, `render(camera:ComparisonCamera):void`, `dispose():void`. ComparisonCamera records the same projection/world transform and viewport used by raster.
- [ ] Add converted-fixture tests for indexed/rotated geometry, UV/color/material mapping, alpha cutout, double-sided/negative transforms and unsupported material classes. Assert a selected non-box silhouette has matching raster/trace hit masks; never test an unused CPU copy of GLSL.
- [ ] Run client filter `modpackViewer/meshTracingScene.test.ts` and real browser checkpoint; expect FAIL where only analytic boxes or stale selection currently appear.
- [ ] Implement the minimum supported triangle/occupancy representation with bounded memory/distance; unsupported features preserve raster and show reasons. Reuse existing data contracts; adopt BVH/path-tracing packages only after compatible exact versions/peers/license/activity/gap approval. Do not write a generic engine around one fixture.
- [ ] Rerun tests/checkpoint; expect PASS for supported scope, explicit unsupported elsewhere. Validate items/entities/OBJ/MQO/block models individually, transformed normals, large origin and disposal; same-time capture awaits trace readiness and records model/material hashes.
- [ ] Independent image/coverage review, then commit `feat(viewer): trace selected mesh fixtures with explicit support`.

### Task 9: Keep acceleration and animated geometry at the sampled pose

**Files:** Extend `meshTracingScene.ts`, `meshTracingScene.test.ts`, `objectAdapters.test.ts`, catalog capability output and comparison capture barrier.
**Interfaces:** Add `TraceScene.update(pose:PoseSnapshot,signal:AbortSignal):Promise<void>`; render/capture require its completed `stamp` to equal sampled raster FrameStamp. Topology-preserving updates may refit; topology changes rebuild or declare unsupported; never publish a stale revision.
- [ ] Add real skinned-limb, morph, instance and animated-alpha fixtures: scrub changes occlusion/shadow at the expected time; interrupted update retains truthful pending/fallback state. Assert every capture has equal stamps, old BVH bounds do not hit a previous pose, and superseded update resources are disposed.
- [ ] Run client filters `modpackViewer/meshTracingScene.test.ts` and `modpackViewer/objectAdapters.test.ts`; expect FAIL against a static converted structure.
- [ ] Implement deformation/refit/rebuild updates, texture-phase propagation, bounded capacities and history invalidation. If device/update budget fails, preserve selection/requested clock and label effective raster/static fallback; never portray a frozen traced pose as synchronized animation.
- [ ] Rerun tests; expect PASS. Record play/pause/scrub/loop/speed at matching times on physical mobile and desktop, including unsupported clip, device loss mid-update and selection cancellation. Record acceleration-update cost separately from ray traversal.
- [ ] Independent animation and capability review; commit `feat(viewer): synchronize animated tracing geometry and captures`.

**C acceptance:** supported converted fixtures show actual matching geometry/poses; unsupported registry entries remain in C1 denominator. General completeness is earned per adapter/material/animation class, not inferred from one passing mesh.

## Subproject D — Optional WebGPU parity without an engine rewrite

### Task 10: Compare existing WebGL and both new-renderer backend paths

**Files:** renderer:`src/graphicsBackend/types.ts`, new `src/three/graphicsBackendWebGPU.ts`, `src/three/graphicsBackendWebGPU.test.ts`, `src/three/shaders/cubeBlockNodeMaterial.ts`, `legacyBlockNodeMaterial.ts`; client `src/appViewerLoad.ts`, `scripts/graphics/scenarios/backend-parity.json`.
**Interfaces:** Register the existing backend-loader contract, consuming GraphicsRequest/EffectiveGraphics and explicit world/player/resources. Preserve three distinct backend IDs and report actual chosen backend; WebGPU adapter/device/features/limits failure yields an explained compatible fallback.
- [ ] Add parity scenario assertions for packed/legacy/cutout/blend/entity/hand, edits and atlas replacement; forced-WebGL path must exercise node materials, not the old renderer accidentally. Assert unsupported compute effect stays unavailable rather than silently pretending to run.
- [ ] Run renderer filter `src/three/graphicsBackendWebGPU.test.ts` and Task 3 `run`/`compare` for all three modes; expect FAIL before the candidate can represent required paths.
- [ ] Port one bounded slice to r184 TSL/node materials and the new pass stack; adapt raw buffers/draw calls explicitly. Keep engine/version upgrade separate; if needed, first review its migration and rebuild receipt. Do not auto-promote the candidate backend.
- [ ] Rerun; expect parity or documented blockers, never a soft pass. Verify initialization/loss/recovery and sustained physical-device behavior; adopt only with measured benefit or a named required capability and retained WebGL fallback.
- [ ] Independent go/no-go review; commit accepted slice as `feat(renderer): add opt-in WebGPU parity backend`, or commit only evidence of a rejected spike with no exposed broken backend.

**D acceptance:** choose migration depth explicitly from parity/device evidence. Babylon evaluation remains a separately authorized response to a specific unmet requirement, not the default next task.

## Subproject E — Material/frame contracts, then independently accepted effects

### Task 11: Make atlases, albedo/depth/normals and composition coherent

**Files:** renderer:`src/mesher-shared/shared.ts`, `src/wasm-mesher/bridge/shaderCubeBridge.ts`, `src/three/shaders/{cubeBlockShader,legacyBlockShader}.ts`, `src/three/chunkMeshManager.ts`, `src/three/worldRendererThree.ts`; create renderer:`src/three/graphicsFrame.ts`, `graphicsFrame.test.ts`; client resource/state wiring only where required.
**Interfaces:** Produce renderer-owned `GraphicsFrame` containing actual size, projection/inverse/origin, depth encoding, normal space, linear color/material/coverage semantics, scene revision and exposure. Allocate only enabled attachments; world effects compose before the separate hand and crisp React HUD.
- [ ] Add real shader/atlas fixtures: 16px/repacked/32/64/128/mixed sizes, animated tiles, rotated/non-cube, cutouts/liquids and large origin; assert packed/legacy color-depth-normal coverage agrees and lighting is not applied twice. Include actual resource-pack replacement, nearest/linear/mip/aniso settings only when supported, and alpha-cutout versus blend classification. Legacy theme changes must remesh or update equivalently.
- [ ] Run renderer filter `src/three/graphicsFrame.test.ts` and Task 3 image comparisons; expect FAIL for a specifically demonstrated contract gap before changing shader/atlas code.
- [ ] Preserve packed compact data and legacy fallback while fixing live tile metadata/resource propagation; define data-map versus color-map treatment, alpha discard and logarithmic-depth reconstruction. Real texture controls select authorized packs/resolution/filtering with live atlas/animation updates; the demo floor pattern proves none of these. Preserve requested pack/filter choices under effective limits; do not replace classic materials with PBR to hide missing inputs.
- [ ] Rerun; expect PASS and unchanged classic reference. A KTX2 trial is separate: verify installed loader/transcoder, pinned encoder approval, mips/padding/animation/fallback and actual device format; no promise that smaller PNG downloads imply less VRAM.
- [ ] Review classic equivalence and attachment identities; commit `feat(renderer): define coherent frame and material inputs`.

### Task 12: Implement one selected enhanced effect per reviewable unit

**Files:** For each selected effect ID `sunShadow`, `contactAO`, `waterReflection`, or `emissionBloom`, create renderer:`src/three/modules/<effect>.ts`, `<effect>.test.ts`, and `scripts/graphics/scenarios/<effect>.json`; modify only its owned shader hooks and client settings metadata/mapper. Each ID is a separate review/commit, not one batch.
**Interfaces:** Consume GraphicsFrame and EffectiveGraphics; expose `createEffect(frame:GraphicsFrame,settings:EffectSettings):OwnedEffect`, where OwnedEffect has `render(frame:GraphicsFrame):void`, `resize(width:number,height:number):void`, `dispose():void`. Define the chosen effect's concrete settings type with capability/bounds before its red test; do not add unused union members for future effects.
- [ ] For each chosen effect, write its specific red regression: shadows use one bounded directional source with packed/legacy/cutout casters; AO avoids double-darkening lightmap AO; water/SSR handles offscreen miss/underwater/blend order; bloom uses explicit emission. Run renderer filter `src/three/modules/<effect>.test.ts` and its frozen scenario; expect the named defect FAIL.
- [ ] Implement **only one** selected effect and supported settings/lifecycle. Start shadows before dependent water/reflection work if shared depth support is missing; do not expose the other controls prematurely. Material alpha/blending, glass/water transmission/refraction and transparent canvas/export background are separate capabilities/settings; transmission needs its own geometry/IOR/thickness/sorting/depth tests before exposure.
- [ ] Rerun the same test/scenario; expect PASS with on/off returning to classic, correct hand/HUD order, no stale history, and resources released after repeated toggles. Measure cost outside screenshot readback.
- [ ] Independently review images/motion and paired desktop/mobile results; reject effects that obscure gameplay or fail capabilities. Repeat this unit separately for each approved AO/water/reflection/emission/bloom/atmosphere effect; each gets its own named test and no shared-write parallelism.
- [ ] Commit the single accepted effect and tests as `feat(renderer): add opt-in <effect>`; update effective reasons/support and evidence before starting the next effect.

**E acceptance:** every exposed effect has functional settings, classic-off equivalence, correctness fixtures and device evidence; missing effects remain absent/unsupported. Art direction/PBR encoding remain explicit decisions, not developer guesses.

## Subproject F — Distance, mobile budgets and sustained correctness

### Task 13: Separate delivered terrain, retained chunks and entity visual distance

**Files:** `src/graphics/settings.ts`, `settings.test.ts`, `src/utils.ts`, `optionsGuiScheme.tsx`, `rendererOptionsSync.ts`, `mineflayer/plugins/packetsPatcher.ts`; renderer:`src/worldView/worldView.ts`, `src/three/worldRendererThree.ts`, `src/three/entities.ts`; create renderer:`src/three/visualDistance.test.ts`.
**Interfaces:** Extend GraphicsRequest/EffectiveGraphics with only implemented distance units; terrain/retention are chunk counts, entity visual distance is blocks. Reuse existing server request/WorldView controls and respect the outbound minimum without claiming simulation changes.
- [ ] Add boundary tests for finite/integer distance, multiplayer minimum/request versus local view, chunk unload/retention and an entity outside visual distance that continues simulation/network updates. Assert FOV and mesher-worker policy remain independent.
- [ ] Run client filter `graphics/settings.test.ts` plus renderer filter `src/three/visualDistance.test.ts`; expect FAIL for the specific conflated/unimplemented distance behavior.
- [ ] Apply expensive distance changes on commit/drag end; release out-of-range resources, retain nearby gameplay targets, report actual loaded/effective range and server limits. No speculative terrain LOD or client simulation slider in this unit.
- [ ] Rerun; expect PASS. Use Task 3 matched scenes to inspect chunk arrival/edits/transparency and compare workloads at frozen distances; same settings on physical phones need effective budget reasons, not erased requests.
- [ ] Independent gameplay/distance review; commit `feat(graphics): separate visual and retained distance budgets`.

### Task 14: Calibrate mobile lifecycle and opt-in bounded adaptation

**Files:** `src/graphics/lifecycle.ts`, new `adaptiveResolution.ts`, `adaptiveResolution.test.ts`; renderer resize/background messages; source-owned scenarios and durable device-result summaries.
**Interfaces:** Produce `nextAdaptiveScale(state:AdaptiveState,sample:FrameSample,policy:AdaptivePolicy):AdaptiveState`; policy freezes minimum/maximum scale, target, rolling window, hysteresis and cooldown before measurement. It only adjusts effective resolution; requests remain unchanged.
Define AdaptiveState `{scale:number;lastChangeMs:number;samples:readonly number[]}`, FrameSample `{atMs:number;frameMs:number|null;valid:boolean;phase:'loading'|'warmup'|'foreground'|'background'|'lost'}`, AdaptivePolicy `{minScale:number;maxScale:number;targetMs:number;windowSamples:number;hysteresisMs:number;cooldownMs:number}` in `adaptiveResolution.ts`; invalid policy is rejected before use.
- [ ] Write threshold/cooldown tests: ignore load/warmup/hidden/disjoint/lost intervals, never reallocate each frame, never adjust unrelated preferences, and restore valid size on orientation/resume. Assert tiny viewport dimensions >=1 and within actual caps; app frame caps, display cadence and adaptive targets remain distinct, including high-refresh screens.
- [ ] Run client filter `graphics/adaptiveResolution.test.ts` and lifecycle tests; expect FAIL before this optional policy exists.
- [ ] Add adaptation opt-in only after agreeing supported devices and target budgets; use existing resolution contract and foreground timing. Preserve network/weather/entity state, locks, pending requests, touch and HUD clarity; report unsupported thermal/VRAM telemetry as unknown.
- [ ] Rerun tests; expect PASS. Freeze integrated/discrete desktop, physical Android Chrome and iOS Safari matrix, power/charging/brightness/ambient notes and agreed sustained duration (proposed 10–15 minutes). Compare early/late runs and repeated loss/toggle/rotate paths; iOS inspection needs a Mac, browser JSON export remains available.
- [ ] Independent physical-device review before any FPS/preset-safety promise; commit `feat(graphics): bound adaptive resolution on validated devices` only if gate passes.

**F acceptance:** P3/P4 require valid matched physical-device evidence and honest inconclusive/unsupported results. A software/mobile-emulated success never completes this gate; absent hardware is a named remaining requirement.

## Subproject G — Optional full tracing/photo mode, separately authorized

### Task 15: Bound a progressive scene/photo experiment before live-world promises

**Files:** Only after scope approval: renderer:`src/three/photoMode.ts`, `photoMode.test.ts`; `src/graphics/settings.ts`, and `scripts/graphics/scenarios/photo.json`; retain ordinary gameplay backend.
**Interfaces:** Consume PoseSnapshot/GraphicsFrame/source identity and expose requested versus effective tracing settings, progress/sample count, bounded distances/capacities, cancellation and history reset. Choose analytic, voxel or triangle approach explicitly; do not silently substitute cubes for unsupported shapes.
- [ ] Before implementation, freeze scene scope, supported geometry/materials, update budget, device matrix and chosen compatible package versions. If a new BVH/path tracer/encoder/weights is needed, evaluate maintainer activity, license, peer compatibility and the specific gap before adoption; follow the user instructions applicable when that work starts.
- [ ] Add a red real-path test for camera/resize/edit/pose/material/light/loss invalidation and convergence identity; run renderer filter `src/three/photoMode.test.ts` and Task 3 scenario, expecting stale-history/missing-feature failure rather than claiming photo mode already exists.
- [ ] Implement the bounded mode with asynchronous preparation/progress and graceful raster fallback; keep geometry conversion/update and GPU traversal costs separate. A stationary photo result is never advertised as editable large-world mobile tracing.
- [ ] Rerun; expect supported scope PASS, explicit exclusions and correct cancellation/disposal. Record equal-time raster/traced captures, sample/bounce/denoising settings, convergence duration, memory-resource counts and physical-device limitations; perform independent visual/performance review.
- [ ] Commit only accepted scope as `feat(renderer): add bounded progressive photo mode`; a negative result is a documented experiment, not a hidden production dependency.

## Assembled verification and resumable handoff

- [ ] At each subproject boundary, inspect status and staged diff; run affected client tests, client tsc/lint/build, relevant owned renderer tests/typecheck/worker build and modpipe tests when capture contracts are touched. Expected: passing checks or separately documented pre-existing failures, never relaxed checks.
- [ ] Run `node node_modules/tsx/dist/cli.mjs scripts/syncAgentConfigs.ts --check` if canonical skill/agent instructions change; edit `.agents/` only and sync first. Add one `graphics-evidence` skill only after its exact commands exist; no speculative agent framework.
- [ ] Independent verifier rebuilds assembled HEAD, repeats declared scenes, examines animation/interaction recordings and counts every unsupported entry. Rebase/integrate per repository workflow, recheck final HEAD, and preserve unrelated work; publishing/merging is not authorized by this plan alone.
- [ ] Update this dossier's handoff with exact commits, completed task boxes, commands/outcomes, evidence locations/hashes, failed/inconclusive cases, deferred decisions and next bounded task. Do not treat removed `.tmp` runs as durable evidence or mark future catalog/tracing/mobile tasks delivered by the synthetic demo.

Plan self-review: A covers D1–D11/P1, including the thirteen staged controls and immediate shared-camera inspection; B+C cover C1–C4 with separate inventory/render/animation denominators; D+E cover P2 and real texture/material-transparency requirements; A/F cover P3/P4 and honest presentation controls. Hardware/style/version/source-owner choices remain the spec's open decisions. This file is a resumable implementation design, not a production approval or claim that unchecked work has run.
