# Browser graphics modernization research

Research date: November 28, 2026. Code baseline: `fb59ef58`, with pre-existing working-tree changes. Installed renderer: `minecraft-renderer@0.1.99`; three.js: `0.184.0`. Target: desktop and mobile equally, as requested. This is research and a proposed program, not an approved implementation design or a performance benchmark.

## Recommendation

The continuing work now has a [standalone project dossier](project/README.md), [framework comparison](frameworks-and-capabilities.md), [extension blueprint](extension-blueprint.md), [catalog/animation audit](catalog-and-animation.md), and an [interactive demonstration](demo.md). The initial audit below remains a dated research snapshot; implementation status and review findings are tracked in those newer documents.

Keep the existing Minecraft client and renderer integration. First establish reproducible renderer development, trustworthy measurements, and validated graphics settings. Add an opt-in enhanced appearance with independent controls, while retaining the current appearance. Evaluate WebGPU in a bounded parity scene before choosing how much of the renderer to migrate. Reserve full path tracing for a separate experiment or photo mode.

The largest near-term opportunities are display-resolution control, texture compatibility, color/material correctness, selective shadows, and water. The newest API alone does not supply these improvements. Desktop and mobile should expose the same controls and receive equal correctness testing; the effective resolutions, distances, and effects must fit each device.

Read the companion proposals for [settings and lifecycle](settings-and-lifecycle.md), [implementation prerequisites, tooling, and verification](implementation-and-tooling.md), [frameworks and capabilities](frameworks-and-capabilities.md), and the [extension blueprint](extension-blueprint.md) (synthetic demo vs viewer vs whole-game stages).

The [code evidence map](code-evidence.md) records the specific rendering surfaces, gates, and source references that an implementer should revisit. A dev-only synthetic comparison lives at `/asset-viewer.html?graphics-demo=1` once the demo modules are present; it is not a substitute for viewer or game parity.

## What the code actually does

```mermaid
flowchart LR
  A[Server or local world] --> B[WorldView and chunk state]
  B --> C[Mesher workers / WebAssembly]
  C --> D[Chunk geometry and packed block instances]
  E[Resource packs and texture atlases] --> D
  D --> F[three.js / custom GLSL / direct WebGL draws]
  F --> G[WebGL 2 canvas]
  H[React interface] --> I[Browser composition]
  G --> I
```

The client creates an `AppViewer` in `src/appViewer.ts:25`. `src/appViewerLoad.ts:10` registers a main-thread renderer and a worker renderer; auto currently chooses the first. Both use the same WebGL renderer family. They are execution-thread choices, not WebGL-versus-WebGPU choices.

The installed renderer's `three/documentRenderer.ts:207` constructs `THREE.WebGLRenderer` with `preserveDrawingBuffer` and logarithmic depth enabled. Its pixel-ratio update at line 263 uses device pixel ratio without a quality cap. No MSAA option is requested in that constructor. `graphicsBackend/config.ts:28` defaults to the WebAssembly mesher, and the renderer contains packed instancing, batching, visibility handling, and multi-draw capability tiers. These are useful optimizations to preserve rather than discard.

Terrain currently combines Minecraft texture/light data with custom shader paths. `three/worldRendererThree.ts:94` also maintains a basic-material path. This is not a complete physically based material pipeline. The existence of sunlight, entity lights, or a Three.js light object does not prove terrain responds to a new shadow or material effect: each terrain path needs explicit support.

The audited terrain shaders multiply textures/tint by Minecraft lightmap and shading; they do not receive dynamic shadow maps or calculate physically based surface response. No enabling assignment for the renderer's shadow map was found in the searched game sources. Existing shadow flags therefore do not establish working world shadows. Water and other blended geometry already have separate sorting and depth-write behavior, which new effects must preserve.

Entities, player skins, held items, inventory icons, and React model previews are separate rendering surfaces. In particular, held items render after the world with separate depth handling, and inventory icons use an independent deepslate WebGL2 renderer. A world-renderer migration can leave icon/previews on WebGL, but it must deliberately decide how effects interact with the hand and HUD. Imported glTF materials are sometimes replaced with basic materials, so loading a richer model does not by itself preserve its appearance.

### Important integration constraints

1. **Renderer source ownership.** `node_modules/minecraft-renderer` resolves into the pnpm store, not an owned local renderer checkout. The client imports dependency source, while `rsbuild.config.ts:279` also copies prebuilt mesher/renderer workers and WASM. Editing installed files can create source/worker mismatches and disappears on reinstall. A pinned renderer checkout/package and worker rebuild procedure are prerequisites.
2. **Custom drawing.** `three/globalBlockBuffer.ts` and `three/globalLegacyBuffer.ts` contain WebGL-specific buffer and drawing machinery. A WebGPU port extends beyond changing the constructor.
3. **Texture compatibility is conditional.** The optimized shader-cube route assumes 16-pixel tiles; eligibility gates and legacy UV fallback exist. HD textures can survive the legacy path. However, the bridge's static-atlas eligibility and live repacked resource atlas must be tested together. This is a compatibility risk, not a demonstrated claim that all HD packs are broken.
4. **Worker mode needs caution on mobile.** `three/graphicsBackendOffThread.ts:169` describes that option as unstable and warns against Android use. Its support probe checks APIs, not device reliability. Worker rendering cannot be the assumed mobile solution.
5. **Measurements have limits.** The current `averageRenderTimeMs` measures CPU preparation/submission wall time, not GPU completion. Existing delayed benchmark collection has two code defects described in the tooling report.

Paths beginning with `three/`, `graphicsBackend/`, or `resourcesManager/` above refer to `node_modules/minecraft-renderer/src/` in this installation. Line numbers describe this research snapshot.

## Browser technology choices

| Technology | Appropriate use here | Decision |
|---|---|---|
| Existing WebGL 2 | Current game, wide compatibility, enhanced raster effects | Keep as the compatibility baseline |
| WebGPU through three.js | Modern material/effect pipeline and GPU compute experiments | Prototype and measure; optional until parity is proven |
| Canvas 2D | Maps, texture generation, selected overlays | Reuse where useful; it does not replace the world renderer |
| SVG / HTML / CSS | Crisp controls, icons, diagrams, accessible interface | Preserve the existing interface approach |
| OffscreenCanvas | Moving compatible rendering work into a worker | Capability and device testing required |
| HTML-in-Canvas | Potential interactive in-world books or terminals | Separate interface feature, low priority for visual fidelity |
| WebAssembly | CPU geometry and processing | Already present; no reason to rewrite it just for API novelty |
| WebP / AVIF | Selected image download-size improvements | Do not assume reduced decoded GPU memory |
| KTX2 / Basis | Prepared GPU-compressed texture distribution | Evaluate after atlas and animation contracts are stable |
| glTF / GLB | Selected authored meshes, if relevant | Not a replacement for dynamic Minecraft chunk meshing |

The [HTML standard](https://html.spec.whatwg.org/multipage/canvas.html) defines multiple rendering contexts on a canvas. The important choice for the world is the graphics context and rendering pipeline. Chrome's [HTML-in-Canvas documentation](https://developer.chrome.com/blog/html-in-canvas?hl=en) concerns drawing interactive DOM content into that surface; it does not add global illumination.

### WebGPU availability and migration

The [GPUWeb implementation status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status), checked for this research, reports shipping implementations across major browser families, with important OS/GPU restrictions. Examples include Chromium Android support varying by GPU family and OS; Firefox Android remaining restricted; and Safari support beginning with OS/browser version 26. Runtime adapter creation and actual feature/limit checks are essential. Do not use a browser-name check as a graphics capability guarantee, or require unsafe browser flags for normal play.

Three.js's [WebGPU migration guide](https://threejs.org/manual/pages/webgpurenderer.html) documents node materials/TSL, a new postprocessing system, and a WebGL 2 backend fallback. Existing `ShaderMaterial`, `RawShaderMaterial`, `onBeforeCompile`, and `EffectComposer` paths require migration. The guide also cautions that some scenes can perform better with `WebGLRenderer`.

There are three distinct paths to test: the existing WebGLRenderer, the new renderer using WebGPU, and the new renderer using its WebGL backend. The latter does not make our existing GLSL shaders or raw WebGL drawing code portable, and compute-dependent effects must have explicit availability rules. Current online examples can target a newer three.js than our pinned r184; use locally available APIs or make an explicit version upgrade.

Installed r184 already contains `GTAONode`, `SSGINode`, `SSRNode`, `FXAANode`, `SMAANode`, and `KTX2Loader`. Their presence is a starting point, not evidence that they accept our packed terrain representation, normals, lighting, depth, or transparency correctly.

### Ray tracing and path tracing

The [current WebGPU specification](https://www.w3.org/TR/webgpu/) has graphics and compute support but no standard hardware ray-tracing pipeline or ray-query interface. The [ray-tracing extension discussion](https://github.com/gpuweb/gpuweb/issues/535) remains a proposal/discussion. Do not promise native DXR/Vulkan/RTX hardware tracing through ordinary browser WebGPU.

Custom shaders can still trace rays. For this project, the choices are:

- **Screen-space effects:** ambient occlusion, reflections, and indirect-light approximations from visible depth/normal/color buffers. They have incomplete off-screen information and need careful edge, disocclusion, and motion behavior.
- **Voxel tracing:** exploit block occupancy for traversal. Full cubes fit naturally; fences, stairs, models, animated entities, water, cutouts, and mod content require additional representations. Chunk edits must update the tracing data promptly.
- **Triangle tracing:** use acceleration structures for meshes. This adds geometry conversion, memory, acceleration-structure updates, sampling, noise reduction, and temporal-history invalidation.
- **Progressive photo mode:** hold the camera still while accumulating samples. This is a better first full-tracing experiment than promising responsive, editable, large-world mobile play.

As a reference rather than an installation recommendation, [three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer) currently documents an unstable WebGPU implementation with version-sensitive BVH APIs and supported standard/physical materials. It does not accept our custom terrain pipeline automatically. Do not follow old examples assuming that repository still has the same renderer/API.

## What visual work each feature needs

| Feature | Required work in this renderer | Important correctness check |
|---|---|---|
| Sharper image | Bounded DPR/render scale, anti-aliasing policy, world-only upscaling | HUD/text remains sharp; distant detail does not shimmer |
| HD textures | Live atlas dimensions/tile metadata, UV path parity, fallback and allocation checks | Animated, mixed-resolution, cutout, item, and block textures |
| Better surface response | Normals, roughness/metalness/emissive data and defined color spaces | Same materials across terrain, entities, held items, and block entities |
| Sun/moon shadows | Light-space drawing/depth for packed and legacy geometry, limited shadow region | Leaves/cutouts, far origin, stairs, self-shadow bias, day cycle |
| Contact shading | Depth and normal outputs plus ambient-occlusion pass | Avoid darkening existing Minecraft corner shading twice |
| Better water | Separate transparent/refraction/reflection treatment, camera-underwater behavior | Sorting, shoreline, submerged objects, held items, motion |
| Emission and bloom | Emissive mask/intensity, HDR intermediate policy and tone mapping | Bright texture pixels alone are not a reliable emissive definition |
| Fog / atmosphere | Explicit distance/depth treatment and optional low-resolution effect | Do not hide nearby gameplay targets or expose unloaded terrain |
| Particles / weather | Separate visual budgets and culling, existing event semantics preserved | Visibility controls must not disable relevant game state |
| Longer distance | Chunk delivery/storage/meshing/visibility and possibly separate LOD work | Rendering cannot create server chunks that were never delivered |
| Temporal upscaling / tracing | Motion/history resources, rejection and reset rules | World edits, teleport, camera cuts, dimension switches, and disocclusion |

The [three.js shadow explanation](https://threejs.org/manual/pages/shadows.html) describes the extra scene rendering required by shadow maps. Start with one tightly bounded directional shadow source. Casting dynamic shadows from every torch is a different budget. Our packed custom geometry needs a compatible shadow representation before ordinary shadow settings can work.

Material preparation must define color texture versus data texture treatment, linear lighting, and final display conversion. Preserve classic mode's reference appearance while testing enhanced mode against the [three.js color-management guidance](https://threejs.org/manual/pages/color-management.html). A tone-mapping switch alone is not a proven fix for the existing output choice.

If resource-pack PBR compatibility is desired later, define and validate the supported encoding instead of guessing file suffix semantics. [Iris PBR documentation](https://shaders.properties/current/how-to/pbr_standards/) explains additional normal/specular atlases and differing material conventions. This does not imply that Java shader packs can run unchanged in a browser pipeline.

## Sizing and performance

All numbers in this section are calculations, not measured game performance. Memory figures are idealized resource payloads, not total GPU/process usage. Browser/driver padding, duplicate CPU copies, alignment, mip levels, swap chains, MSAA, and resource lifetime add costs.

### Pixel cost

| Internal render dimensions | Pixels | Relative to 1080p | One RGBA8 image | Example 28 bytes/pixel bundle |
|---|---:|---:|---:|---:|
| 1920 × 1080 | 2,073,600 | 1.00× | 7.91 MiB | 55.37 MiB |
| 2560 × 1440 | 3,686,400 | 1.78× | 14.06 MiB | 98.44 MiB |
| 3840 × 2160 | 8,294,400 | 4.00× | 31.64 MiB | 221.48 MiB |

The example bundle is exactly one RGBA16F color image (8 B/pixel), one RGBA16F normal image (8), one depth32 image (4), and one RGBA16F history image (8). It is an illustration, not a proposed mandatory layout. Half-resolution effects reduce that effect's pixel count to one quarter. A 0.75 linear world render scale uses 56.25% of full-resolution pixels; it does not guarantee a corresponding FPS gain.

For a 390 × 844 CSS-pixel phone viewport, DPR 3 means a 1170 × 2532 backbuffer, about 2.96 million pixels. A DPR cap of 1.5 at scale 1 gives 585 × 1266, about 0.74 million. Keep the interface at its own appropriate resolution. This is why phone screen dimensions alone are a poor quality-budget guide.

### Texture and geometry cost

For equal texture count/format, changing 16² to 32², 64², 128², or 256² increases texels by 4×, 16×, 64×, or 256×. An uncompressed 4096² RGBA8 atlas is 64 MiB, approximately 85.33 MiB with a full square mip chain; 8192² is 256 / 341.33 MiB. Multiple material atlases multiply this cost again. Animated source frames and CPU decoded images can add further storage. See [three.js texture memory guidance](https://threejs.org/manual/pages/textures.html).

[KTX2Loader](https://threejs.org/docs/pages/KTX2Loader.html) can transcode prepared Basis textures to device-supported GPU compression. A dynamic user-imported atlas is a separate pipeline problem: compression, padding, mip boundaries, animation uploads, and device fallback all need a defined process. Smaller PNG/WebP/AVIF downloads alone do not establish smaller GPU allocations.

Loaded area usually grows roughly with the square of chunk radius for comparable world height and geometry. A square radius model has `(2r + 1)²` columns: radius 5 gives 121, radius 10 gives 441. This illustrates 3.64× the area, not a claim about this renderer's exact loaded-column denominator or FPS. Draw distance, chunk retention, entity distance, shadow distance, and reflection distance should be independently budgeted.

The renderer's global buffers also reserve capacity. For example, a lazy cube-buffer capacity of 512,000 faces × 16 bytes is about 7.81 MiB before its GPU counterpart; the audited legacy allocation paths can be larger. Record actual allocations/capacities and high-water marks before changing them. Aggressive shrinking may trade memory for upload stalls.

### Proposed device budgets

Offer 30 and 60 FPS targets on both device classes; 33.3 and 16.7 milliseconds are whole-frame budgets. Initial presets should use conservative, configurable internal-pixel and resource limits, then be calibrated on real devices. Do not label a preset safe for mobile based only on desktop emulation or peak FPS.

Measure CPU update/submission time, frame intervals, mesher queues, valid GPU timings where supported, resource counts, allocation estimates, loading, and sustained behavior separately. Browsers do not expose a portable, reliable total/free VRAM meter. Browser JS heap is not GPU memory. Use observed stalls to adapt cautiously without claiming access to device temperature or exact battery drain.

## Before and after comparison

Use one frozen scene: a house beside water, foliage, stone, glass, a dark interior, and warm emissive fixtures. Include a moving entity, a held item, and a small animated texture. Capture day, sunset, and night checkpoints with the same camera and world state.

1. **Classic:** current reference appearance and settings.
2. **Sharper classic:** same lighting and assets, with only resolution/AA changes.
3. **Enhanced raster:** controlled shadows, contact shading, water/material response, and optional subtle bloom.
4. **Experimental tracing:** the same small scene with clearly labeled sample count, tracing distance, denoising/history, and measured device results.

For each image, retain effective settings and actual output dimensions. For each motion clip, inspect shimmer, ghosting, transparency, and world-edit response. A screenshot supplied by the user can guide an illustrative concept, but a generated or edited picture cannot establish a working renderer or its speed. No new before/after game render was produced by this research.

## Decisions and open questions

- **Confirmed:** desktop and mobile equally; enhanced appearance must switch off; users need control over quality, effects, and distance.
- **Recommended:** preserve classic mode, keep backend selection separate from appearance, build trustworthy measurements before renderer migration, and expose requested versus effective settings.
- **Still to choose:** exact artistic style, representative minimum devices, acceptable minimum sustained FPS, resource-pack/PBR scope, and whether tracing is primarily gameplay or photo mode.
- **Initial audit boundary:** the settings catalog and phased production program are proposals. The initial audit changed no game behavior; the subsequent isolated demo and its actual implementation status are recorded in [demo.md](demo.md) and [the project dossier](project/README.md).


Animation and weather parity follow-up: [research and delivery sequence](animation-weather-parity.md).
