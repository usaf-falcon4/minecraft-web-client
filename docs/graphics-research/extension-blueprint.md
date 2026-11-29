# Graphics extension blueprint

Implementation map researched November 28, 2026. Desktop and mobile are equal correctness targets. This document distinguishes the isolated synthetic demonstration from changes still needed in the asset viewer and game. It extends the [research findings](README.md), [code evidence](code-evidence.md), [settings/lifecycle proposal](settings-and-lifecycle.md), and [build/evidence requirements](implementation-and-tooling.md). The renderer references below describe the installed `minecraft-renderer@0.1.99` source; they are extension points, not instructions to edit `node_modules`.

## Three different integration problems

| Surface | Existing input and output | What a successful change proves |
|---|---|---|
| Synthetic demonstration | Project-owned analytic primitives, explicit materials and camera; raster and ray branches on a dev-only page | The selected appearance and algorithm work on that small scene |
| Modpack object viewer | Package model/texture data → `ResolvedScene` → ordinary three.js geometry/material → fixed capture | An imported object can use a new material/render path without corrupting its asset-parity reference |
| Whole game | WorldView events → chunk meshers → packed cubes and legacy geometry, entities, hand and block entities → game backend | Dynamic game state, mixed geometry, resource packs, input, lifecycle and device budgets remain correct |

The first is not a shortcut around the other two. An analytic shader intersects the primitives explicitly represented in its shader/scene data. It cannot trace an arbitrary `THREE.Mesh`, OBJ, MQO, `ResolvedScene`, entity, or Minecraft chunk simply because those objects already appear in another renderer. Triangle or voxel tracing requires another scene representation and updates to it.

## Stage 0: own the renderer and its build

The client source imports `minecraft-renderer`, but `rsbuild.config.ts:279` also copies prebuilt WASM and `dist/mesherWasm.js`, `dist/mesher.js`, `dist/threeWorker.js`. Obtain an owned, matching renderer source revision before game-renderer changes. Pin its package/commit and worker/WASM identities; verify the client resolves that build. Do not develop by patching the pnpm package directory or assume source imports rebuild copied workers.

The renderer declares `build:publish`, `build:mesher`, `build:wasm`, `build:threeworker`, `unit-test` and `typecheck` in `node_modules/minecraft-renderer/package.json:118`. The published package omits some referenced build inputs; use its real source checkout. This stage owns dependency wiring, lockfile and build-copy checks, not material design. No new dependency is required for the synthetic prototype or settings foundations. An added CLI/framework/path-tracer dependency needs repository-required approval with maintainer, maintenance activity, compatibility and the missing capability it supplies.

Acceptance: a clean checkout produces the same client, mesher, worker and WASM identities; root and renderer checks run separately; one intentional renderer change reaches both main-thread and worker builds. A successful client typecheck alone does not meet this gate.

## Stage 1: isolate the viewer demonstration

Use `src/modpackViewer/graphicsDemoScene.ts` for synthetic scene data, render paths and cleanup; `src/modpackViewer/graphicsDemo.ts` owns controls, visible limitations and `window.__graphicsDemo`. The entry is `/asset-viewer.html?graphics-demo=1`. Route before `connectDevServer()` and package selection so the demonstration works with no extracted packages. These are the demonstration modules for this extension, not whole-game backend loaders.

The existing router is `src/modpackViewer/index.ts` → `route()`; its package dependency currently begins at `connectDevServer()`. Existing normal routes must retain `renderLibrary()` and `renderObject()` behavior. Before changing routes, dispose the previous scene, cancel render loops/listeners and invalidate pending asynchronous setup; a rapid navigation must not attach an obsolete scene.

Keep the two automation contracts independent:

- `window.__modpackViewer` describes package assets, canonical object views and job captures. Its definition is at `index.ts:10`, existing object capture at `:467`, and route cleanup at `:484` in the pre-demo snapshot.
- `window.__graphicsDemo` describes the synthetic demonstration: ready/error state, selected mode, bounded parameters, actual output size and a demonstration screenshot if supplied. It must not report a successful modpack object or call the modpipe capture endpoint.

The synthetic scene should supply the same camera, object placement, material colors and light placement to both comparison branches. Label differences in rendering technique and any unsupported scene feature. A shadow ray and a bounded reflected ray constitute analytic ray tracing; they do not establish arbitrary-model tracing, diffuse global illumination or a general progressive path tracer. A concept-style material preview must not be labeled as a measured game upgrade.

Preserve these parity contracts:

| Existing source | Frozen behavior to preserve |
|---|---|
| `src/modpackViewer/scene.ts:6`, `:8`, `:54` | `CAPTURE_SIZE=512`, fixed orthographic capture poses, DPR 1, no antialiasing |
| `scene.ts:75`, `:131` | `ObjectScene.show()` and `capture()` retain reference materials/pose and PNG behavior |
| `scripts/modpipe/commands/capture.ts:129`, `:297`, `:311` | Driver waits on `__modpackViewer`, opens package/object URLs, enumerates canonical views |
| `scripts/modpipe/viewerServer.ts:121` | `saveCapture()` writes job evidence with package/build identity |
| `scripts/modpipe/__tests__/viewer.test.ts:27`, `:52` | Exact sprite-texel test and capture/hash/idempotence tests retain their meaning |
| `rsbuild.config.ts:222` | Asset-viewer entry/middleware are included only for the dev action |

A synthetic demo can save its own project-owned screenshots outside modpack jobs. It must never overwrite a canonical capture or relax texel/parity criteria. Do not change `viewerServer.ts`, `capture.ts`, or asset manifests to make a demo appear.

Acceptance: the demo opens with zero packages; desktop and touch controls switch both modes; invalid parameters remain bounded; screenshots disclose actual mode; normal object/animation captures are unchanged; route/unmount cleanup releases resources. A production build must still exclude the dev viewer.

## Stage 2: extend actual object rendering deliberately

The existing mesh viewer is a good material experiment, but a different renderer from the analytic demo:

1. `ModelResolver` in `src/modpackViewer/modelResolver.ts:80` loads package models, falls back to vanilla models, flattens parents (`:115`) and resolves texture references.
2. `loadTexture()` (`:153`) decodes the first playback frame of animated textures. `buildAtlas()` (`:185`) places images in equal-sized cells based on the largest width. `resolveScene()` (`:223`) emits `ResolvedScene.parts`, atlas/slots, per-face texture usage, variants and pose (`:25`). Generated items are deliberately flat layers (`:238`), not extruded game meshes. Multipart presentation is also a preview, not a complete evaluator of every live block state.
3. `ObjectScene.show()` (`scene.ts:75`) calls dependency `mesher-shared/standaloneRenderer.ts:233` → `renderBlockThree()`, yielding `position`, `normal`, `color`, `uv`, index buffers. It applies nearest-filtered atlas sampling with `flipY=false`, sRGB texture/output and `MeshBasicMaterial` with vertex colors, `alphaTest:0.1`, transparency and double-sided faces.
4. `shadeByNormal()` (`scene.ts:25`) multiplies directional face brightness into vertex colors. A lit enhanced material must avoid double-applying this baked preview shading; use unmodified geometry or separate preview material inputs. Do not overwrite the classic geometry/reference.
5. `renderObject()` handles OBJ with `MeshNormalMaterial` and explicitly omits MTL textures (`index.ts:434` in the pre-demo snapshot). MQO has its own geometry branch. A block-model-only enhancement must not imply textured OBJ/MQO/PBR support.

Small first object extension: add an explicitly opt-in **material preview** alongside the classic reference, sharing model resolution and camera framing. Keep material/texture disposal with `ObjectScene.clear()`/`dispose()` (`scene.ts:96`, `:137`). A preview mode should own its own renderer resources and export metadata; canonical `capture()` remains unchanged. If modes later share a class, choose one bounded lifecycle interface (`render`, `resize`, `dispose`) rather than scattering mode checks through package loading and capture.

For a real arbitrary-model tracer, add a separate triangle-scene conversion stage: indexed geometry and transformed instances, analytic/triangle normals, atlas UVs, alpha policy, material IDs, lights, acceleration structure, camera and texture storage. Rebuild or refit it on geometry/transforms/material changes; dispose it on route change. Record unsupported material/geometry features visibly. Use project-owned fixtures first. This is a new implementation project; it is not provided by `renderBlockThree()` or by the synthetic primitive shader.

Acceptance: cube, rotated element, thin/cutout model, transparent layers, generated item, OBJ and MQO are either correct or explicitly unsupported; no fake fidelity claim. Switching preview repeatedly preserves classic output and does not leak GPU resources. Synthetic fixtures can be committed; real mod assets/renders retain their ignored locations and rights restrictions.

## Stage 3: establish game frame and material contracts

Do this before independently implementing AO, shadows, reflections or temporal effects. The attachment/depth/material decisions are shared dependencies.

### Geometry adapters

| Geometry family | Exact source contract | Extension required |
|---|---|---|
| General/legacy terrain | `mesher-shared/shared.ts:35` bucket has positions, normals, colors, sky/block light, UVs and indices; `:45` adds section bounds, blend, block entities and visibility | Preserve typed-array/index formats, section origin, alpha category and updates; carry real material identity rather than infer it from lit vertex color |
| Packed cubes | `shared.ts:80` contains words/count/format version; `wasm-mesher/bridge/shaderCubeBridge.ts:3` defines packed faces; `three/shaders/cubeBlockShader.ts:161` decodes face ID | Derive face normals and material/UV data from the same decoder. Keep packed representation for raster paths; a tracing adapter may need occupancy or triangle expansion with an explicit memory budget |
| Blended terrain | `shared.ts:66` separate blend bucket; `legacyBlockShader.ts:225` blend material has `depthWrite:false` | Preserve transparent ordering and depth semantics; do not write water/glass into an opaque prepass by accident |
| Entities / player skins | `three/entity/EntityMesh.ts:3`, `:502`; `lib/createPlayerObject.ts:15` | Separate material/normal/skinning integration; animated meshes cannot use stale static acceleration geometry |
| Block entities | `shared.ts:71` heads/signs/banners and renderer extra-block paths | Include or explicitly exclude signs, maps and animated/dynamic surfaces per effect |
| Hand / held items | `three/holdingBlock.ts:243` uses a separate scene/camera and clears depth at `:289` | Choose deliberate world-only composition or separate hand treatment; no accidental world AO/SSR occlusion from hand depth |

Paths without a client prefix in this section start at `node_modules/minecraft-renderer/src/`.

### Required frame description

Define one renderer-owned description for each effect invocation. It needs actual internal dimensions, camera projection/inverse, near/far, camera-relative origin, depth encoding, color encoding, normal encoding/space, material/coverage mask, frame/scene revision and exposure. Allocate only attachments an enabled effect needs. A full G-buffer is not mandatory for a simple enhancement.

- **Depth:** `three/documentRenderer.ts:207` enables logarithmic depth; `cubeBlockShader.ts:91`, `:230` and `legacyBlockShader.ts:56` implement it. A generic inverse-projection formula for ordinary perspective depth is insufficient unless the producer/consumer agree on decoding. Preserve camera-relative precision (`cubeBlockShader.ts:217`) at large world coordinates.
- **Normals:** ordinary meshes already have geometric normals; packed faces reconstruct them from face ID. Specify view-space or world-space consistently. Color/face shading is not a normal buffer. Alpha-tested foliage must discard identical texels in color, normal and depth passes. Depth-reconstructed normals are an alternative with edge limitations that need separate testing.
- **Materials:** use linear albedo, opacity class, roughness, metalness and explicit emission where a new effect needs them. Treat normal/roughness/mask maps as data rather than sRGB color. Current lightmap/AO/face-shading products are not raw albedo and should not be blindly lit again.
- **Transparency:** opaque/cutout depth and sorted blended surfaces need separate policies. Screen-space reflections need hit validity and a fallback; glass/water ordering, underwater behavior and particles cannot be solved by one opaque depth texture.
- **History:** temporal effects own and invalidate history on resize, camera cut/teleport, dimension/world switch, backend restart, context/device loss, relevant chunk edits and resource/material replacement. An async old pass must not install history into a new scene.
- **Composition:** `three/worldRendererThree.ts:1402` draws the world, then `:1411` draws hands; `holdingBlock.ts:289` clears depth. Prefer world postprocessing followed by the existing hand/UI treatment first. Preserve HUD sharpness; explicitly test weather, particles, waypoints and other late rendering against the chosen order.

The renderer's direct drawing in `three/globalBlockBuffer.ts:465` and `three/globalLegacyBuffer.ts:186` means a generic scene override-material pass may omit terrain. Every attachment producer and shadow pass must include those draws with matching culling, alpha test and origin handling. Replacing the final `renderer.render()` with an effect chain alone is insufficient.

Acceptance: inspect depth, normal and material/coverage views for both packed and legacy geometry, cutouts, transparent overlap, entities and large coordinates. World edits and resource replacement update every representation. Classic mode remains a reference branch with no unnecessary intermediate allocations.

## Stage 4: add one enhanced raster feature at a time

| Feature | Primary files/functions to extend | Gate |
|---|---|---|
| Resolution policy | `three/documentRenderer.ts:updatePixelRatio`, `sizeUpdated`, `updateSizeExternal` (`:263`, `:273`, `:286`); worker resize at `three/graphicsBackendOffThread.ts:48`, `:129` | Bounded backbuffer and dependent targets under phone DPR/orientation, unchanged CSS input coordinates/HUD |
| Lighting/material response | `three/shaders/cubeBlockShader.ts:364`, `legacyBlockShader.ts:124`; `lib/blockEntityLighting.ts:12`; `three/chunkMeshManager.ts:290` | Packed/legacy parity; do not multiply meshed AO and face shading twice; no unsupported PBR claims |
| Bounded sun shadows | Packed/legacy depth-compatible draw variants, chunk visibility and world light setup; `worldRendererThree.ts:89`, `:535` | One directional source with bounded map/distance; matching cutout and origin handling; no assumption existing shadow flags make custom terrain receive shadows |
| Contact AO | Stage 3 depth/normal producer and world composition | Low-resolution option; distinguish extra contact shading from existing mesh AO; no halos across sky/hand |
| Water/reflections | `legacyBlockShader.ts:225`, `chunkMeshManager.ts:513`, `:598`, `skyboxRenderer.ts:343` | Back-to-front section/quad ordering preserved; underwater path and offscreen/reflection fallback |
| Emission/bloom | Explicit material emission contract and HDR/color-output owner | Bright non-emissive blocks remain stable; effect off frees targets; one final tone/output transform |
| Weather/particles | `three/modules/index.ts:8`, internal `moduleStates`, event → visual budget mapping | Weather/entity/gameplay state preserved when visual density is reduced |

Do not enable all effects in one patch. Freeze the target scene and the expected visual change, then compare CPU submission, delivered frame time, valid GPU timing where available, memory estimates and sustained behavior. Hardware/mobile evidence remains separate from SwiftShader modpipe evidence.

## Stage 5: register an actual additional game backend

`src/appViewerLoad.ts:10` registers `GraphicsBackendLoader`s; current IDs are main-thread/off-thread WebGL. The shared loader interface is in `graphicsBackend/types.ts:150`; initialization (`:109`) and `DisplayWorldOptions` (`:123`) give explicit renderer config, player state, world events, resources and stats. Implement a new loader against those contracts rather than reading the global bot from renderer code.

Concrete ownership boundaries:

1. **Client integration:** register/select the loader in `appViewerLoad.ts`; preserve existing `AppViewer` and bot → WorldView bridge in `src/appViewer.ts`. The UI backend choice stays independent from enhanced effects. Failing an adapter/device/context request produces an observable fallback; it does not overwrite the requested backend.
2. **Renderer lifecycle:** `graphicsBackend/appViewer.ts:136` loads a backend, `:180` starts WorldView, `:247` resets and `:257` disconnects. `three/graphicsBackendBase.ts:141` owns document/menu/world renderer creation; `:219` constructs `WorldRendererThree`, and `:246` disconnects. Add teardown and generation/cancellation ownership once; avoid concurrent old/new initialization.
3. **Drawing implementation:** preserve current geometry contracts, chunk updates, culling and transparency. WebGPU needs replacements for raw WebGL buffers/VAOs/multi-draw and GLSL materials. The mesher's `outputFormat:'webgpu'` type at `mesher-shared/shared.ts:17` does not establish a working registered WebGPU game backend.
4. **Other surfaces:** inventory icons (`src/guiAtlas.ts:14`, `:157`) and React model preview (`src/react/OverlayModelViewer.tsx:181`) are separate contexts. Keeping them on WebGL initially is valid; include their memory and context lifecycle. Do not accidentally remove icons while porting the world.
5. **Recovery:** recreate backend resources and reupload active world/resource state after loss; stop at a bounded fallback with a useful reason if recovery fails. Handle menu/no-world and world cases. Preserve ordinary connection and save behavior.

Three.js r184 node-material effects are available in the installation, but their imports and inputs target the WebGPU/node pipeline. They are not drop-in GLSL `EffectComposer` passes or adapters for the packed cube draws. Start with one parity scene and then one mixed-geometry world before broad registration/default changes.

Acceptance: startup, menu/world transitions, rapid switching, unsupported/failing initialization, context/device loss, resource packs and dimension changes all work on desktop and physical mobile. No requirement for unsafe browser flags; classic WebGL remains usable. A backend can ship as an experimental explicit choice while parity work continues.

## Stage 6: consider game tracing as a separate adapter

Choose one representation and freeze scope before implementation:

| Approach | Required additional code/data | Explicit initial limit |
|---|---|---|
| Analytic demo | Primitive records, intersection functions, shadow/reflection rays and bounded sampling | Only its synthetic scene; no imported mesh tracing |
| Screen-space ray effects | Stage 3 frame inputs, screen traversal, validity/fallback and possibly temporal history | Visible frame information; not general world ray tracing |
| Voxel world tracing | Chunk occupancy/material upload, traversal, edit/unload/update synchronization | Full-cube subset first; stairs, foliage, fluids and entities must be visibly unsupported or represented explicitly |
| Triangle photo mode | Geometry/material conversion, acceleration structure, light sampling, accumulation/reset and optional denoising | Small bounded world, static camera, declared supported materials/entities |

A triangle adapter must ingest both packed cubes and legacy buckets, model transforms and alpha policy. A voxel adapter must distinguish block occupancy from visual shape; a fence is not a solid cube. Both need a revision protocol so chunk edits never leave invisible blockers or stale lighting indefinitely. Track acceleration memory/build time alongside frame cost. A standalone screenshot from Stage 1 cannot pass this stage.

## Settings, ingress and worker lifecycle cross-cut every game stage

Implement the schema/resolver before effects diverge. The [settings proposal](settings-and-lifecycle.md) contains the catalog and existing defaults. Key edit surfaces are `src/defaultOptions.ts`, `src/optionsStorage.ts`, `src/optionsGuiScheme.tsx`, `src/react/OptionsItems.tsx`, `src/react/AllSettingsEditor.tsx`, `src/core/importExport.ts`, `src/appConfig.ts`, and `src/customChannels.ts`, plus renderer-owned defaults/metadata and `graphicsBackend/rendererOptionsSync.ts`.

- Persist requested preferences only. Keep enhanced on/off, whole-scene rendering off and backend selection distinct. Presets supply defaults with sparse custom overrides; caps/fallback never erase the request.
- Repair query parsing (`optionsStorage.ts:16` splits at every colon and uses unguarded JSON parsing) before nested override sharing. Check property presence rather than truthiness in forced settings (`appConfig.ts:122`). UI, import, saved/default config and permitted server values must use the same finite/integer/enum/bounds validation.
- Keep baseline `renderDistance` semantics visible: `src/utils.ts:141` affects server-requested delivery and local render distance; outbound packets enforce minimum 3 (`src/mineflayer/plugins/packetsPatcher.ts:43`). Entity/weather/particle visual limits do not change simulation. Retention, shadow and reflection distances are separate budgets.
- `subscribeRendererOptions()` (`rendererOptionsSync.ts:179`) maps app state into runtime config. `applyRendererWorldViewOptions()` (`:162`) depends on WorldView readiness. Apply effective settings there; preserve the current volume/bot-weather integration in `src/watchOptions.ts`.
- Worker mode synchronizes `inWorldRenderingConfig` (`three/graphicsBackendOffThread.ts:108`) and player state; plain backend config appears copied at init (`:52`). Specify serialization and live resize/settings commands for each new field; never transmit GPU handles or assume a live callback/proxy crosses a worker unchanged. Verify frame-cap updates separately.
- Reuse serialized mesher reconfiguration (`lib/worldrendererCommon.ts:367`, `:422`) rather than reconnecting the game for every visual change. Lighting data baked in geometry needs remeshing; target-size changes need resizing/history invalidation; context-only choices need backend restart. UI “apply later” must actually leave the effective result pending.
- Fix switching hazards alongside the integration: disabled-renderer lookup (`optionsGuiScheme.tsx:50`), menu-only application gap (`appViewerLoad.ts:61`), and potential overlapping reload (`appViewerLoad.ts:63` plus `graphicsBackend/appViewer.ts:247`). These are source-derived risks until reproduced.
- Physical mobile acceptance includes high DPR, touch drag commit, portrait/landscape, background/resume and loss/recovery. Dynamic resolution uses foreground measurements with hysteresis/cooldown; it must not describe inferred slowdown as measured device temperature or portable battery telemetry. Worker API detection does not remove the package's Android warning.

## Bounded work packages and integration order

Shared frame/settings contracts have one owner. Parallel work begins only after their interfaces and fixtures are fixed; two workers changing the same pass/depth contract are not independent.

| Task | Owned paths/responsibility | Depends on | Acceptance and exit condition |
|---|---|---|---|
| A. Synthetic demo | `src/modpackViewer/graphicsDemoScene.ts`, `graphicsDemo.ts`, their focused tests; entry routing assigned to integrator | Existing dev viewer | Honest analytic limit, no packages required, classic parity unaffected, cleanup and phone controls |
| B. Reproducible renderer/evidence | Renderer source/package wiring, worker/WASM build identity; benchmark fixes and frozen synthetic game fixture | None; can run beside A | Source/worker identity and valid baseline; no new effect claim |
| C. Settings and resolution | Client settings ingress/UI plus renderer defaults/sync and resize policy | B | Request survives clamp/fallback/reset; phone DPR budget; both thread paths |
| D. Object material preview | `modelResolver.ts` only if needed, separate preview material path/lifecycle; preserve canonical `scene.ts` capture | A reference separation | Actual imported geometry preview, declared format limits, unchanged texel capture |
| E. Frame attachments | Owned renderer frame/depth/normal/material interfaces and packed/legacy draw variants | B, C | Mixed geometry/alpha/large-origin debug views and disposal |
| F. One enhanced effect | One bounded effect module and its shader/config/test surface | E | Frozen scene correctness + measured cost on desktop/mobile; effect off equivalence |
| G. Optional WebGPU parity | New renderer backend and packed/legacy adapters; client registration by integrator | B, E | Small parity scene → dynamic mixed world; capability fallback and physical mobile evidence |
| H. Tracing experiment | One voxel or triangle adapter, not both; fixture/revision/history contracts | B, E; G only if chosen implementation requires it | Bounded declared scene, update correctness and memory/performance evidence; no default-game promise |

Task B can proceed beside A. Task D can proceed beside C after their own interfaces are frozen. Shadows, water and material changes often touch the same frame graph and cannot all be treated as independent Task F workers. Separate review verifies the assembled behavior and capture evidence; workers do not approve their own visual result.

## Checks that earn their cost

For a doc-only update, inspect links/line references and diff. For source work, run focused invariant tests, root `pnpm tsc`, `pnpm lint`, `pnpm test-unit --run`, and the relevant dev/build check. Run `pnpm test-modpipe` when viewer/parity paths change. The root Vitest configuration covers `src`; renderer-package tests and scripts require their own configured checks. Run the owned renderer's typecheck, unit tests and relevant worker/build targets. Use direct local binaries if pnpm's registry verification is unavailable, as prescribed by AGENTS.md; do not bypass verification.

Useful named regression checks:

1. **Reference isolation:** demo route never connects to package APIs or invokes `__modpackViewer.captureAndSave`; existing sprite texel and animation-frame captures are unchanged.
2. **Analytic geometry consistency:** known rays hit/miss the declared synthetic primitives at expected distances; raster/trace share scene/camera values. This protects the algorithm, not merely setter assignments.
3. **Requested versus effective:** invalid ingress is rejected, unsupported effect is explained, request returns after capability recovery, locked values survive reset; no NaN target allocations.
4. **Depth/alpha parity:** packed and legacy surfaces have coherent depth/normal output; foliage discard and blended water/glass match final composition at large origins.
5. **Lifecycle:** rapid mode/backend changes produce one live renderer; repeated enable/disable, route changes, orientation and deliberate loss/recovery dispose resources and reject stale setup.
6. **Dynamic scene:** chunk edits/unloads, entity movement, animated textures and resource replacement update every active representation; temporal history resets correctly.

Run visible checks from the actual served entry points. Record short mode-switch/orbit and world-edit motion clips; a unit test or successful HTTP response cannot prove material correctness or responsive play. Desktop emulation and software rendering remain correctness aids, not physical Android/iOS, sustained thermal stability or hardware speed evidence. Keep raw scene/build/settings identities with captures, and use the comparison rules in [implementation and tooling](implementation-and-tooling.md).

This blueprint adds no dependency, asset redistribution, renderer implementation or hardware-performance claim. The synthetic demo, arbitrary-model tracing and whole-game modernization have separate acceptance gates.
