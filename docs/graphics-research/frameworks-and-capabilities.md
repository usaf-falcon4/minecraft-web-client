# Frameworks, tracing, and capability decisions

Checked November 28, 2026. This extends the [main research](README.md), rather than replacing its renderer evidence or [measurement plan](implementation-and-tooling.md). Recommendations below are engineering judgments, not measured speed claims. No framework, package, encoder, or browser was installed for this research.

## Decision for the requested ten-second comparison

Use the existing three.js r184 installation and a small original scene of boxes, spheres, and a floor. A bounded analytic shader can compare ordinary direct shading with ray-traced shadow/reflection or sampled indirect-light effects. A toggle and wipe should show the same scene, camera, materials, exposure, and instant. This answers whether those effects improve the proposed appearance; it does not establish performance or compatibility for a full Minecraft world or arbitrary mod models.

Do not add a path-tracing library, change engines, or upgrade three.js to make this comparison. Those changes introduce different questions and are unnecessary for a handful of analytically intersectable objects. Label the implementation accurately: a direct-light ray-cast shader is not rasterization; one reflected ray is not full path tracing; a stochastic multi-bounce integrator should disclose its bounce/sample limit. The renderer and lighting algorithm are separate choices.

The [WebGPU specification](https://www.w3.org/TR/webgpu/) describes rendering and compute, while a [hardware ray-tracing extension remains a separate GPUWeb discussion](https://github.com/gpuweb/gpuweb/issues/535). Shader-based tracing does not imply access to RTX/DXR hardware acceleration.

## What is present versus merely available upstream

Local inspection found `three@0.184.0`, matching `@types/three`, and `minecraft-renderer@0.1.99`. `package.json` overrides three and its types to r184. Neither `three-gpu-pathtracer`, `three-mesh-bvh`, nor Babylon is declared in `package.json`/`pnpm-lock.yaml` or present at its top-level `node_modules` path. There is therefore **no installed path-tracer version** to preserve or claim compatible.

r184 already exports `three/webgpu` and `three/tsl`; its `src/renderers/webgpu/WebGPURenderer.js` contains a WebGL fallback and `forceWebGL`. Its addons include `GTAONode`, `SSGINode`, `SSRNode`, and `KTX2Loader`, and its Basis transcoder JS/WASM files are installed. Availability is not integration: the game still uses packed terrain, custom GLSL, direct WebGL drawing, and independently built workers. See [the code evidence map](code-evidence.md).

| Option | Maintainer and dated maintenance evidence | Version/license position | Appropriate decision |
|---|---|---|---|
| Existing three.js WebGL renderer | three.js authors; upstream r187 published **2026-10-30**, verified in [release metadata](https://api.github.com/repos/mrdoob/three.js/releases/latest) | Installed r184; MIT in installed `three/LICENSE` | Keep as production compatibility reference |
| three.js WebGPURenderer / TSL | Same project; the [TSL wiki](https://github.com/mrdoob/three.js/wiki/Three.js-Shading-Language) shows an edit on **2026-06-24** | Already in r184; use its APIs, not unpinned online examples | First backend experiment |
| Babylon.js | BabylonJS team/contributors; [9.38.0 release](https://github.com/BabylonJS/Babylon.js/releases/tag/9.38.0) shows **26 Nov 13:27**, including a WebGPU resource-release fix; year not exposed in the retrieved release text | Not installed; [Apache-2.0](https://raw.githubusercontent.com/BabylonJS/Babylon.js/master/license.md) | Alternative only if bounded three.js parity work fails a material requirement |
| three-gpu-pathtracer | Garrett Johnson; [changelog](https://raw.githubusercontent.com/gkjohnson/three-gpu-pathtracer/main/CHANGELOG.md) dates v0.0.28 **2026-11-02** | Not installed; MIT; released v0.0.28 needs newer three.js | Optional separate photo-mode experiment |
| three-mesh-bvh | Garrett Johnson; [changelog](https://raw.githubusercontent.com/gkjohnson/three-mesh-bvh/master/CHANGELOG.md) dates v0.10.0 **2026-11-24** | Not installed; MIT; core peer range admits r184, but newer tracing APIs need separate checks | Add only for a measured triangle-query/traversal requirement |
| KTX-Software / Basis | KhronosGroup, with Mark Callow and contributors; [v5.0.0-rc2](https://github.com/KhronosGroup/KTX-Software/releases/tag/v5.0.0-rc2) shows **17 Aug 08:17**, year not verified in retrieved text | Encoder not added; loader/transcoder already available in three.js | Asset-pipeline experiment after texture contracts stabilize |

Release evidence demonstrates recent work, not support guarantees or compatibility with this client. Moving branch contents can differ substantially from a tagged release carrying the same package version string. Pin a tag/commit and lockfile before experiments.

## Keep r184 now; separate renderer modernization from a version upgrade

The first gate is an owned renderer checkout/package, reproducible builds of its workers, and a baseline of the player's existing view. Source imports and copied worker bundles must agree. Updating the application dependency alone does not rebuild an unpublished renderer's worker artifacts.

Three.js documents WebGLRenderer as maintained and recommended for pure WebGL2 work, while substantial new features focus on WebGPURenderer. The latter has an automatic WebGL2 backend, asynchronous initialization, and `forceWebGL` for testing. Its guide explicitly says `ShaderMaterial`, `RawShaderMaterial`, `onBeforeCompile`, and `EffectComposer` need migration, and that some scenes may still perform better with the older renderer. [Official renderer guide](https://threejs.org/manual/pages/webgpurenderer.html).

TSL describes materials with JavaScript node expressions that can generate backend shader code. It can share material logic across the new renderer's backends; it does not translate the game's raw WebGL buffer/draw management automatically. Keep WebGPU-specific compute/storage operations behind their own capability contract. [Official TSL reference](https://github.com/mrdoob/three.js/wiki/Three.js-Shading-Language).

Proposed parity exercise: a chunk containing opaque cubes, cutout foliage, blended water, non-cube geometry, a moving entity, and held items. Exercise edits and atlas replacement, not only a static mesh. Run (1) existing WebGLRenderer, (2) WebGPURenderer/WebGPU, and (3) WebGPURenderer/forced WebGL. Record effective backend, shader failures, resource lifetime, CPU submission and valid GPU timing, and images at fixed instants. This is our proposed experiment, not an upstream guarantee.

**Decision gate:** continue migration only if visual/behavior parity and acceptable sustained physical-mobile performance hold, and the port preserves useful batching/culling. Upgrade r184 separately when a needed API/fix has a test and a reviewed migration path. Never combine engine upgrade, terrain representation changes, and new lighting in the first comparison.

## Babylon.js: a credible engine alternative, not a compatible replacement object

Babylon documents WebGPU support since version 5.0, shared behavior with its WebGL engine, asynchronous `WebGPUEngine.initAsync()`, and native WGSL core shaders. This backward compatibility concerns Babylon applications; it does not make three.js scenes, materials, or this renderer's packed buffers portable. Its documentation's ray-tracing item links an in-progress proposal, not an available hardware-ray API. [Babylon WebGPU documentation](https://doc.babylonjs.com/setup/support/webGPU/).

One concrete candidate ability is thin instancing: reduced JavaScript object overhead for repeated meshes. Babylon's own documentation notes aggregate visibility and costlier additions/removals, recommending it for largely static populations. This is a tradeoff to test against chunk-level updates and the renderer's existing batching, not proof of a faster Minecraft renderer. [Official thin-instance documentation](https://raw.githubusercontent.com/BabylonJS/Documentation/master/content/features/featuresDeepDive/mesh/copies/thinInstances.md).

Our migration inventory would include scene/camera ownership, terrain buffers and shaders, atlases/lightmaps, entity/skin animation, hands, block entities, transparency, resource disposal, worker messages, picking, and debug settings. The existing Mineflayer/world/mesher state could remain behind explicit interfaces, but adapter work and image parity still belong to us. Existing three-based previews may remain independent surfaces, which also means maintaining two engines during transition.

**Decision gate:** authorize a Babylon spike only for a named requirement that three.js cannot meet at acceptable cost. Implement the same parity scene and update workload; measure bundle/startup cost and desktop/mobile behavior. Require a clear benefit sufficient to pay for integration and dual-engine maintenance. A showcase demo is insufficient evidence to rewrite the client.

## three-gpu-pathtracer: tag, development branch, and old examples differ

The [current README](https://raw.githubusercontent.com/gkjohnson/three-gpu-pathtracer/main/README.md) warns that its WebGPU implementation is unstable and requires a locked BVH version. It demonstrates `WebGPUPathTracer` from `three-gpu-pathtracer/webgpu`, a WebGPURenderer, and progressive `renderSample()`. Those are different from older WebGLPathTracer tutorials.

The [v0.0.28 package manifest](https://raw.githubusercontent.com/gkjohnson/three-gpu-pathtracer/v0.0.28/package.json) requires `three >=0.187.0`, `three-mesh-bvh >=0.9.17`, and `xatlas-web ^0.1.0` as peers. It is not a drop-in package for our r184 lockfile. Its [release notes](https://github.com/gkjohnson/three-gpu-pathtracer/releases/tag/v0.0.28) include worker BVH builds and sample/progress completion events, which could support bounded offline/photo capture; they do not establish editable-world frame rates.

The [development manifest](https://raw.githubusercontent.com/gkjohnson/three-gpu-pathtracer/main/package.json) still reads version 0.0.28 but now requires BVH >=0.10.0. The changelog's unreleased section changes scene setup to a promise-returning `setScene`, replacing `setSceneAsync`, and changes shading-model interfaces. Version strings alone therefore cannot establish the API. WebGLPathTracer was deprecated in v0.0.25; historical [v0.0.24 peers](https://raw.githubusercontent.com/gkjohnson/three-gpu-pathtracer/v0.0.24/package.json) admit three >=r180, which includes r184 by semver, but that does not prove tested compatibility. [API change history](https://raw.githubusercontent.com/gkjohnson/three-gpu-pathtracer/main/CHANGELOG.md).

**Decision gate:** a future trial uses an isolated, pinned version set with standard supported materials and known geometry. Measure scene conversion/build, sample convergence, editing/reset, allocations, unsupported-device handling, and physical mobile. Keep a raster fallback; WebGPURenderer's WebGL fallback cannot supply a compute-based path tracer. Denoising/upscaling packages, workers, or model weights need their own vetting and failure paths. Do not import all upstream example devDependencies into this app.

## BVH versus analytic intersections versus voxel traversal

`three-mesh-bvh` accelerates ray/spatial queries; it is not a complete lighting renderer. Its [README](https://raw.githubusercontent.com/gkjohnson/three-mesh-bvh/master/README.md) separates query examples, GPU tracing examples, and WebGPU compute work. The [current manifest](https://raw.githubusercontent.com/gkjohnson/three-mesh-bvh/master/package.json) gives a core three peer range >=r159, MIT licensing, and separate worker/WebGPU exports. Compatibility of a core query API does not establish compatibility of every compute helper.

The [v0.10.0 release](https://github.com/gkjohnson/three-mesh-bvh/releases/tag/v0.10.0) changes `BVHComputeData.update` to asynchronous operation, modifies packing/traversal interfaces, and explicitly calls that class unstable. Pin exact versions for any compute integration; preserve geometry ownership while workers build. For full-world triangle tracing, chunk edits, unloading, and animated meshes also require structure updates and accumulation invalidation.

For the tiny scene, direct sphere/plane/box intersection needs no spatial library: a bounded list of objects is easy to inspect and test. Box intersections need correct parallel-ray, inside-origin, nearest-positive-hit, and boundary handling. Shadow rays stop at the light distance; secondary rays need a scale-aware origin offset. These are implementation requirements we infer for the proposed experiment, informed by [pbrt's shape/intersection treatment](https://pbr-book.org/4ed/Shapes/Basic_Shape_Interface).

For a larger cube-only sample, grid traversal can exploit voxel occupancy instead of converting every cube to triangles. Our proposed gate is a fixed volume with edits and bounded ray distance. A full renderer would still need shapes/cutouts, fluids, entities, lighting data, chunk boundaries, and unloaded-region semantics. No cube-only result proves parity for stairs, fences, or arbitrary mod meshes.

Progressive accumulation reduces sampling noise over time; it does not make a moving camera free. Reset history on camera, size, scene, material, or lighting changes unless a validated reprojection system exists. Accumulate linear radiance before display conversion and expose sample count. [pbrt's path-tracing chapter](https://pbr-book.org/4ed/Light_Transport_I_Surface_Reflection/Path_Tracing) explains Monte Carlo variance and why low sample counts remain noisy. A ten-second animation should distinguish motion from convergence: freeze a checkpoint to assess convergence, or reset for each prescribed frame and disclose the samples used. Do not carry unrelated frames into the same average.

## KTX2: useful after atlas correctness, unnecessary for synthetic geometry

KTX2 is a container, not one universal resident GPU format. [The Khronos format specification](https://registry.khronos.org/KTX/specs/2.0/ktxspec.v2.html) defines its texture structure and supercompression. Three's [KTX2Loader](https://threejs.org/docs/pages/KTX2Loader.html) transcodes Basis data to supported GPU compression, needs support detection before loading, and uses a JS/WASM transcoder. The installed r184 loader and transcoder avoid a new runtime dependency, but the build must deliberately serve the matching files, honor worker/CSP requirements, and dispose loader resources.

Proposed pipeline: authorized source images → established atlas layout/padding and correct color/data semantics → mip preparation → pinned encoder → KTX validation → per-device transcoding → visual and load/upload measurements. Keep user-imported PNG resource packs working; they cannot be assumed to arrive precompressed. Atlas animation/subimage uploads and mixed-resolution tiles need a defined compressed-update strategy. A fallback may consume uncompressed texture storage, so record the actual chosen format, not a guessed savings ratio.

[KTX tools documentation](https://github.khronos.org/KTX-Software/ktxtools/ktx_create.html) describes `ktx create`, BasisLZ/ETC1S, UASTC and mip options. Its current 5.0 docs and prerelease release notes cannot safely be mixed with older `toktx` command examples. The [5.0 release candidate](https://github.com/KhronosGroup/KTX-Software/releases/tag/v5.0.0-rc2) removes legacy tools and documents encoder reproducibility caveats, including UASTC RDO threading. Pin the encoder and settings; do not promise byte-identical output across arbitrary hosts. No encoding command is being installed or executed here.

KTX-Software's [license file](https://raw.githubusercontent.com/KhronosGroup/KTX-Software/main/LICENSE.md) describes Apache-2.0 with component-specific notices; installed three.js Basis documentation also identifies its transcoder as Apache-2.0. Keep runtime/library licenses distinct from source-art redistribution rights.

## Capture and acceptance without another framework

Reuse installed Cypress for player-entry smoke checks, the existing Node 22 CDP pattern for Chromium automation, and installed `sharp` for decoded image comparisons. Modpipe uses SwiftShader and frozen asset-viewer poses: valuable for asset parity, unsuitable for claims about game or hardware performance. Follow [the existing tooling proposal](implementation-and-tooling.md) for manifest, raw samples, invalid timings, and comparison contracts.

For the short demo, save ten-second duration, frame/checkpoint indices, camera path, seed, shader/build hash, backbuffer size, DPR, exact toggles, sample/bounce counts, browser, actual GPU/backend, and errors. A wipe must use synchronized views of identical content. A video alone cannot prove interactivity or performance; retain the interactive comparison and deterministic stills, and report whether encoding follows wall-clock recording or fixed-time frame export.

Use hardware runs for timing and software runs for reproducible images. [WebGL timer-query semantics](https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query_webgl2/) require asynchronous availability and disjoint handling; missing timing remains unsupported, never zero. [Android remote debugging](https://developer.chrome.com/docs/devtools/remote-debugging/) supports Windows hosts; [WebKit's iOS inspection procedure](https://webkit.org/web-inspector/enabling-web-inspector/) requires a Mac for connected Safari inspection. Keep JSON export inside the browser so the same scenario can run on physical iOS without CDP.

**Release gate:** equal desktop/mobile correctness includes physical Android Chrome and iOS Safari, plus unsupported-backend fallback, resize/orientation, background/resume, and context/device recovery. Ten seconds demonstrates appearance only; sustained heat/power behavior needs a separate longer run. Never present desktop viewport emulation or SwiftShader as physical mobile validation.

## Adoption order and approval boundary

1. Finish the dependency-free synthetic comparison and explain its bounds.
2. Establish renderer ownership, reproducible worker builds, and the single scenario CLI from the tooling proposal.
3. Test r184 WebGPURenderer/TSL parity and basic enhanced raster effects.
4. Evaluate prepared KTX2 assets only after atlas/animation contracts hold.
5. Consider pinned path-tracing/BVH packages for a separate scene/photo requirement; consider Babylon only after a specific engine requirement fails.

Before adding any package/CLI, record maintainer, exact version and recent maintenance evidence, license/component notices, added peers/runtime assets, browser requirements, and why existing dependencies cannot satisfy the task. `AGENTS.md` requires approval before new tools are added. This research approves no installation. Unknown maintenance dates and untested device behavior remain explicit gaps.
