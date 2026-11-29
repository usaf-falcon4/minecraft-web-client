# Renderer code evidence map

Audited November 28, 2026 at client baseline `fb59ef58`. These are source observations unless explicitly labeled otherwise. Source-backed allocation arithmetic is not measured memory, and possible runtime defects are not reproduced failures. Paths below are repository-relative; dependency paths refer to the installed `minecraft-renderer@0.1.99` and three.js r184.

## Client integration and ownership

| Source | Observed contract | Implication |
|---|---|---|
| `src/appViewer.ts:25` | Creates shared AppViewer | Preserve world/player/resource integration |
| `src/appViewerLoad.ts:2`, `:11` | Imports dependency source and registers two WebGL loaders | No current WebGPU backend registration |
| `rsbuild.config.ts:279` | Copies prebuilt mesher/WASM/threeWorker outputs | Source changes must match rebuilt workers |
| `node_modules/minecraft-renderer/package.json:3`, `:58`, `:112`, `:118` | Version, three dependency, upstream, declared scripts | Published package is not the full build checkout |
| `pnpm-lock.yaml:6215` | Locked package integrity | Pin source/build identity for candidate renderer releases |
| `src/performancePatches.ts:1` | Existing startup method patches | Avoid expanding this into a hidden replacement graphics backend |

## Renderer internals

In this section the prefix is `node_modules/minecraft-renderer/src/`.

| Source | Observation | Migration or verification surface |
|---|---|---|
| `graphicsBackend/types.ts:134` | Backend interface | Preserve explicit state boundaries; renderer never references global bot |
| `three/graphicsBackendBase.ts:207` | Builds document/world renderer | Lifecycle and resource ownership |
| `three/documentRenderer.ts:205`, `:263` | WebGL context settings and DPR | Resolution policy, output color, context lifecycle |
| `mesher-shared/shared.ts:34` | Geometry, normals, colors, light/UV/index/blend/visibility fields | Reuse mesher output contract |
| `lib/worldrendererCommon.ts:334`, `:367`, `:422` | Mesher choice and live worker reconfiguration | Keep serial rebuild and loaded-chunk reload |
| `wasm-mesher/bridge/shaderCubeBridge.ts:3` | 16-byte packed visible cube face | Preserve compact representation where possible |
| `three/globalBlockBuffer.ts:109`, `:465` | Direct WebGL drawing/private renderer internals | Requires explicit backend adaptation |
| `three/globalLegacyBuffer.ts:186` | Legacy custom drawing | Also outside a constructor-only port |
| `three/chunkMeshManager.ts:444` | Visibility/culling handling | Preserve; test enabled policy and spectator behavior |
| `three/cubeMultiDraw.ts:55`, `three/legacyMultiDraw.ts:52` | Capability tiers and fallback draw loops | Do not require a desktop extension on mobile |
| `three/worldRendererThree.ts:60` | Smart culling gate, including spectator behavior | A capability in code is not necessarily enabled by default |
| `three/worldRendererThree.ts:1395`, `:1429` | CPU wall-clock frame work/submission measurement | Not a GPU completion timer |

## Shading and transparency

- `three/shaders/cubeBlockShader.ts:364`: texture × biome tint × Minecraft sky/block lightmap × meshed AO × fixed face shading.
- `three/shaders/legacyBlockShader.ts:124`: texture × vertex color × lightmap. These terrain materials do not implement dynamic PBR or shadow reception.
- `lib/blockEntityLighting.ts:12`: shared light combination and configurable curve/minimum/gamma. Day sky level can update without rebuilding all meshes.
- `three/chunkMeshManager.ts:290`: shading-theme uniform update targets packed cubes. Legacy directional/theme shading is baked into vertex colors (`mesher-shared/models.ts:426`, `wasm-mesher/bridge/render-from-wasm.ts:148`), so live theme switching needs remesh or equivalent shader support for mixed-path parity.
- `three/worldRendererThree.ts:89`, `:535`: light objects and shadow flags exist. No `renderer.shadowMap.enabled` activation was found in the searched client/renderer game sources.
- `wasm-mesher/bridge/render-from-wasm.ts:303`: optimized full-cube path excludes transparent blocks; legacy geometry retains general coverage.
- `three/shaders/legacyBlockShader.ts:224`: separate blend material; depth writing disabled. Opaque/cutout material has an alpha discard threshold.
- `wasm-mesher/bridge/render-from-wasm.ts:701`, `:948`: blend routing and liquid geometry.
- `three/chunkMeshManager.ts:513`, `:598`: back-to-front section sorting and camera-translation-throttled quad sorting. New water/reflections must preserve this correctness while measuring CPU/index-upload work.
- `three/skyboxRenderer.ts:343`: sky/fog behavior, including underwater handling.
- `three/modules/index.ts:8`: existing effects/modules include starfield, rain, bobbing, break particles, reveal. No existing game SSAO/SSR/bloom/TAA/path-tracing implementation was found.

## Atlas gates and HD regression matrix

- `three/shaders/textureIndexMapping.ts:53`: mapping validates a 1024² atlas, 16-pixel tiles, and bounded tile indices.
- `three/shaders/cubeBlockShader.ts:323`: optimized fragment shader reads a fixed 16² tile using `texelFetch`.
- `wasm-mesher/bridge/shaderCubeBridge.ts:203`: model gate requires eligible opaque full-cube geometry, aligned UV faces, and other shape/rotation restrictions.
- `wasm-mesher/bridge/render-from-wasm.ts:674`: rejected geometry continues through legacy output.
- `wasm-mesher/bridge/shaderCubeBridge.ts:175`, `:100`: eligibility mapping derives from static imported atlas data and converts normalized UVs using that mapping.
- `lib/worldrendererCommon.ts:829`, `three/chunkMeshManager.ts:247`: live atlas travels to workers and binds to rendering separately. Static eligibility versus live packing is the specific risk to prove.
- `node_modules/mc-assets/dist/atlasParser.js:62`, `dist/atlasCreator.js:37`, `:117`: custom dimensions and normalized rectangle spans are retained by the packer; the parser's tile-size argument is unused. This disproves the inference that every custom HD texture is automatically downsampled to 16².
- `three/threeJsUtils.ts:68`: nearest filtering; the optimized shader's texelFetch path bypasses ordinary mip/filter selection.

Required proof matrix: standard 16²; repacked atlas with added textures; uniform 32²/64²/128²; mixed sizes; rotated/custom models; foliage; water; animated tiles; shader-cube enabled/disabled parity. Record packed versus legacy face counts alongside images. Test fallback correctness and performance rather than assuming eligibility rejection is harmless.

## Other rendering surfaces

| Source | Separate concern |
|---|---|
| `three/entity/EntityMesh.ts:3`, `:502` | Entity JSON/OBJ/glTF paths; some imported materials replaced with basic materials |
| `lib/createPlayerObject.ts:15` | Player skin `onBeforeCompile` depth-bias customization |
| `three/holdingBlockFactory.ts:7` | Current and legacy held-item implementations |
| `three/holdingBlock.ts:243`, `three/worldRendererThree.ts:1402` | Separate hand scenes, depth clear, viewport handling, render ordering |
| `src/guiAtlas.ts:14`, `:157` | Independent deepslate WebGL2 inventory icon generation and context cleanup |
| `src/react/OverlayModelViewer.tsx:181` | Separate three.js preview renderer |

For rows starting with `three/` or `lib/`, use the renderer prefix above. Local `src/` rows refer to the client. World-only postprocessing must intentionally decide whether hands participate; the React HUD can stay independent and crisp.

## Mobile memory and recovery risks

Code-derived nominal initial lazy capacities: `globalBlockBuffer.ts:30` reserves 512,000 faces × 16 bytes, approximately 7.81 MiB of CPU attributes; `globalLegacyBuffer.ts:20` reserves 128,000 opaque quads × 232 bytes, approximately 28.32 MiB; blend capacity at `chunkMeshManager.ts:337` begins at 32,000 quads, approximately 7.08 MiB. GPU storage, temporary meshes, growth, atlas canvases and decoded images add costs. Allocations are lazy; these values must not be summed and presented as a measured minimum for every scene.

`three/graphicsBackendOffThread.ts:169` explicitly warns against Android use; its API support helper at line 176 is not a reliability benchmark. Unbounded DPR is passed on both document and worker resize paths. No app-specific context-loss handling was found; three.js has internal handlers (`node_modules/three/src/renderers/WebGLRenderer.js:383`), while custom cached VAOs/extensions (`globalBlockBuffer.ts:70`) still require a deliberate loss/recovery test.

Candidate CPU costs include worker conversion, entity animation, transparent sorting, visibility bookkeeping and uploads. Candidate GPU costs include phone DPR, overdraw, HD bandwidth, log-depth fragment work, shadows and intermediate passes. None was identified as the dominant bottleneck through runtime profiling in this research.
