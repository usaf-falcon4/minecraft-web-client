# Complete catalog selection and synchronized animation research

Research date: November 28, 2026. Installed sources: `minecraft-data@3.105.0`, `minecraft-renderer@0.1.99`, and three.js `0.184.0`. Research was read-only; registry counts below came from local Node enumeration. No browser coverage sweep, animation capture, or device performance measurement was performed.

The user requires the comparison page to search and select **every Minecraft block, item, and entity**, with animation selection and playback. This is a required future phase of the [project specification](project/spec.md), not a claim that the current synthetic box comparison implements it. Read alongside the [graphics research](README.md) and [extension blueprint](extension-blueprint.md).

## Requirement and coverage semantics

Complete catalog access and complete rendering support are separate obligations. Start with every registry entry for an explicitly selected Minecraft Java version; keep unsupported entries searchable and selectable, with a concrete reason and the missing rendering capability. Do not reduce the denominator to objects that already load.

A selection should identify edition, registry version, kind, canonical name or legacy identity, and the relevant block state, item components, or entity variant. Preserve the requested identity even when an existing renderer maps it to another model. Do not use a single undifferentiated list spanning versions and call it every Minecraft object.

Record independent coverage dimensions:

- Catalog: listed and selectable entries divided by all entries in the selected version/category.
- Geometry representation: actual model, mapped model, sprite representation, intentionally invisible, unsupported, or failed load.
- Materials/textures: readiness and fidelity of the selected model, independently of geometry availability.
- Animation: real clips, supported procedural scenarios, texture timelines, no animation supplied, or unsupported behavior.
- Comparison: raster and tracing support for that exact geometry/material/animation selection at the same time.

Block types are not block states. Item types are not all item component/NBT combinations. Entity registry rows are not every age, equipment, texture, pose, metadata, or behavior combination. Categories can overlap: a block may also have an item entry. These denominators must remain explicit as coverage expands.

## Versioned catalog sources and exact inventory counts

The installed `minecraft-data` loader exposes `blocksArray`, `itemsArray`, `entitiesArray`, and name/state indexes. Its exported supported version list is an appropriate starting point for a version selector, with successful dataset resolution checked separately.

| Requested and resolved Java version | Block types | Item types | Entity rows |
|---|---:|---:|---:|
| 1.7.10 | 176 | 303 | 50 |
| 1.19.2 | 933 | 1,152 | 118 |
| 1.21.4 | 1,095 | 1,385 | 149 |

These are installed registry array lengths, not rendered or animated pass counts. They were enumerated with `require('minecraft-data')(version)` and checked against the resolved `version.minecraftVersion`. No source assets were copied. They do not establish coverage for another package release or Minecraft version.

Source references, relative to the repository root:

- `node_modules/minecraft-data/lib/loader.js:6`: block arrays and indexes; item arrays begin at line 18; entity arrays at line 35.
- `node_modules/minecraft-data/index.js:101`: `supportedVersions`; protocol/version exports follow.
- `src/shims/minecraftData.ts:46`: browser-side optimized dataset restoration by selected version.
- `src/connect.ts:52`: existing Minecraft data initialization.

The browser integration already restores optimized versioned data. Reuse that mechanism after initialization instead of importing every raw dataset into the initial page bundle. Keep version resolution and catalog-loading errors visible.

Legacy names need normalization without losing their original identity. For example, 1.7.10 entity rows contain `Creeper` and `PigZombie`, while model keys generally use lowercase snake case. The game normalizes entity names in `node_modules/minecraft-renderer/src/three/entities.ts:351`. A direct modern-key intersection of the 1.7.10 names would misleadingly report zero coverage.

## Registry version is not model version

`ResourcesManager` uses selected-version registry data and texture selection, but currently merges `blockstates.latest` and `models.latest`. Its world block provider is constructed with `STABLE_MODELS_VERSION = '1.21.4'`.

Evidence:

- `node_modules/minecraft-renderer/src/resourcesManager/resourcesManager.ts:147`: stable model version.
- `node_modules/minecraft-renderer/src/resourcesManager/resourcesManager.ts:164`: world block provider construction.
- `node_modules/minecraft-renderer/src/resourcesManager/resourcesManager.ts:267`: selected-version `MinecraftData`.
- `node_modules/minecraft-renderer/src/resourcesManager/resourcesManager.ts:273`: latest blockstate/model merge, with a version-resolution TODO.

Thus choosing a 1.7.10 or 1.19.2 catalog does not prove historically exact model geometry. Record registry version, model source/version, texture version, and any rename/mapping separately. Historical parity needs evidence, rather than a version label alone.

## Reusable block and item paths

Blocks should resolve through the existing resources/world-block-provider path, including actual states, multipart conditions, variants, model elements, rotations, and special-renderer requirements. Do not substitute a texture cube for a non-cube model and count it as model coverage.

Item resolution already has these entry points:

```ts
renderSlot(model, resourcesManager, debugIsQuickbar = false, fullBlockModelSupport = false)
createItemMesh(sourceTexture, textureInfo, { faceCamera?, use3D?, depth? })
getBlockMeshFromModel(material, model, name, blockProvider, mcData)
```

`renderSlot` returns sprite/atlas information or resolved block data, with missing/error fallbacks. `createItemMesh` can create sprites or extruded image-based item geometry. A GUI icon atlas is not a complete inventory of possible item models or component-dependent appearances.

Evidence:

- `node_modules/minecraft-renderer/src/three/renderSlot.ts:12`: signature; GUI shortcut at line 36; item resolver and fallbacks at line 68.
- `node_modules/minecraft-renderer/src/three/itemMesh.ts:289`: sprite versus extruded item construction.
- `node_modules/minecraft-renderer/src/three/holdingBlock.ts:899`: block-model group factory.
- `node_modules/minecraft-renderer/src/lib/guiRenderer.ts:26`: non-full-block GUI model collection.

## Entity factory and honest candidate inventory

Installed entity sources contain 64 JSON model keys and 37 OBJ exports, with 99 unique direct model names. Direct intersections with modern registry names produce:

| Registry version | Entity rows | Direct geometry-name candidates |
|---|---:|---:|
| 1.19.2 | 118 | 96 |
| 1.21.4 | 149 | 98 |

These are static name intersections, **not support percentages**. They omit working aliases and special renderers, and include candidates whose textures, geometry, scale, version, or runtime readiness still need verification. No supported/unsupported runtime denominator was established by this audit.

Source inventories are `node_modules/minecraft-renderer/src/three/entity/entities.json` and `node_modules/minecraft-renderer/src/three/entity/exportedModels.js`. Model substitution is explicit in `EntityMesh.ts:403`: examples include horse variants, minecarts, boats, and glow squid. Expose mapped geometry as mapped rather than exact.

Standalone APIs:

```ts
new EntityMesh(version, type, worldRenderer?, overrides = {}, debugFlags = {})
// Exposes .mesh, optional .animations, .playAnimation(name, loop = false)

getMesh(worldRenderer, texture, jsonModel, overrides = {}, debugFlags = {})
// Returns THREE.SkinnedMesh for the JSON bone/cube model.
```

Evidence:

- `node_modules/minecraft-renderer/src/three/entity/EntityMesh.ts:256`: lower-level factory. `block:` textures require a world renderer; ordinary texture URLs can work without one.
- `EntityMesh.ts:349`: skinned mesh, Lambert material, and skeleton binding.
- `EntityMesh.ts:396`: special handling for player, item, and item frame.
- `EntityMesh.ts:482`: standalone wrapper constructor.
- `EntityMesh.ts:502`: asynchronous custom GLTF path.
- `EntityMesh.ts:604`: bundled OBJ path.
- `EntityMesh.ts:660`: unknown JSON model can leave `.mesh` unset.
- `node_modules/minecraft-renderer/src/three/entities.ts:364`: game fallback to magenta bounding geometry; this is not actual-model coverage.

The wrapper does not provide a unified ready promise or disposal contract. Custom GLTF parsing and textures load asynchronously. Import adapters must wait for actual readiness, report errors, cancel obsolete selections, and define ownership before disposal. Shared cached textures must not be destroyed indiscriminately. Texture overrides can replace imported GLTF/OBJ materials, so load success does not prove preserved material appearance.

The existing playground support list (`node_modules/minecraft-renderer/src/playground/allEntitiesDebug.ts:55`) is useful diagnostic precedent, but marks special names/debug types before a complete texture/render check. It must not become the acceptance denominator unchanged.

## Animation systems and clock hazards

### Actual clips

Custom GLTF parts collect `AnimationClip`s into `.animations`; metadata can choose a clip and loop policy. `EntityMesh.playAnimation(name, loop)` delegates to its private controllers. Evidence: `node_modules/minecraft-renderer/src/three/entity/EntityMesh.ts:527` and `:687`.

The current GLTF manager advances its mixer in each renderable child's `onBeforeRender`, using its own timer (`gltfAnimationUtils.ts:44`). `EntityMesh.update(deltaTime)` is a no-op (`EntityMesh.ts:701`). Two render passes or offscreen tracer extraction must not independently advance this clock. Otherwise raster and traced poses can differ, and pause/scrub/export cannot be deterministic.

An explicitly owned mixer can select an action and use `setTime(t)` before both render paths; installed three.js implements that API in `node_modules/three/src/animation/AnimationMixer.js:722`. A renderer-owned readiness/controller API or a narrow preview-specific loading adapter is needed rather than reaching into private controllers.

There is also a source-derived integration candidate to verify: `entities.ts:544` traverses Object3D children looking for `instanceof EntityMesh`, although `EntityMesh` is a wrapper around `.mesh`, not an Object3D subclass. Do not assume that world-level playback helper reaches custom clips without a browser regression check.

### Procedural scenarios

Player animation uses `WalkingGeneralSwing`, not named clips. Existing scenarios include idle, walking, running, crouch, crouch walking, riding, and arm swing:

- `node_modules/minecraft-renderer/src/three/entity/animations.js:31`: procedural animation class; `update` at line 57 and arm swing at line 62.
- `node_modules/minecraft-renderer/src/three/entities.ts:1041`: scenario-to-state mapping.
- `node_modules/minecraft-renderer/src/lib/createPlayerObject.ts:49`: standalone `{ playerObject, wrapper }` factory, with an initialized animation instance.
- `node_modules/minecraft-renderer/src/three/entity/boatPaddleAnimation.ts:44`: phase advancement and paddle pose functions.
- `node_modules/minecraft-renderer/src/three/entity/horseHeadAnimation.ts:133`: horse head frame sampling.

Procedural animation may need movement, pose, paddle, attack, or metadata inputs. Offer only documented scenarios supported by that adapter. Stateful procedural playback needs deterministic reset/replay or a genuine absolute-time sampler for seeking. JSON bones and OBJ meshes do not imply clips or a complete vanilla animation implementation. No complete vanilla animation registry was found.

Texture `.mcmeta` timelines are a third animation family; they must not be listed as entity clips. Likewise, Java-generated behavior and GeckoLib files present in a package are not automatically supported playback.

## Current asset-viewer importer boundaries

The asset viewer searches package manifest assets, not the complete vanilla block/item/entity registries (`src/modpackViewer/index.ts:130`). Its source abstraction resolves vanilla references through the dev server only (`src/modpackViewer/source.ts:19`). The server supplies latest model and atlas data without a requested-version parameter (`scripts/modpipe/viewerServer.ts:55`).

Important existing limits:

- `src/modpackViewer/modelResolver.ts:59`: model texture decoding keeps only the first playback frame.
- `src/modpackViewer/index.ts:192`: `.mcmeta` playback exists in a separate 2D texture panel; it does not update every material on a 3D model.
- `src/modpackViewer/modelResolver.ts:171`: multipart preview combines all parts without evaluating `when` conditions.
- `src/modpackViewer/modelResolver.ts:244`: generated items become flat layers, explicitly not in-game extrusion.
- `src/modpackViewer/index.ts:435`: OBJ preview uses normal shading and does not apply MTL textures.
- `src/modpackViewer/index.ts:429`: Techne/Ponder data has no model preview.
- `src/modpackViewer/index.ts:107`: listing animation/geometry asset roles is not proof of an evaluator for them.

Keep the modpack package viewer and its rights/judgment workflow intact. A vanilla catalog adapter should not relabel current package-only preview behavior as complete catalog or animation support.

## Required adapter boundary

A small preview contract can cover actual geometry families without embedding every special case in the comparison UI:

```ts
load(selection, resources, signal)
  -> { object, representation, animations, sampleAt(seconds), dispose() }
```

This is a proposed contract, not an implemented API. Selection includes version/kind/name and required state/component/variant data. `representation` reports model sources and mappings. Animation descriptors identify clip, procedural scenario, or texture timeline, with explicit inputs and limits. Loading must return a ready result or a specific failure; unsupported entries remain in the catalog.

One comparison clock owns evaluation. At every requested time:

1. Evaluate the selected animation once.
2. Update object matrices and skeletons.
3. Freeze one geometry/material snapshot.
4. Render raster and tracing from that same snapshot and camera.

The current analytic demo traces a fixed set of axis-aligned boxes and a floor. It cannot faithfully represent arbitrary selected models, rotated limbs, skinning, texture cutouts, or general triangle geometry. A bounding box or unrelated cube must never silently stand in for actual-geometry ray tracing.

For a bounded triangle prototype, installed r184 `SkinnedMesh.getVertexPosition()` applies morph/skinning (`node_modules/three/src/objects/SkinnedMesh.js:213`). After matrix/skeleton evaluation, bake world-space triangle positions and retain UVs, alpha/cutout behavior, and material identity for the traced snapshot. A triangle budget and explicit unsupported result are reasonable for the first prototype; full inventory coverage will require further geometry/material handling and performance work.

## Required future phase and acceptance

The smallest meaningful next phase is a complete version-selected searchable catalog plus **one actual player model** with bundled skin, idle/walk/run/swing selection, playback, pause, and scrub. Use the existing player factory and procedural animation rather than authoring substitute clips. Add its faithful traced geometry/material path and demonstrate equal poses at fixed times. This phase is an increment toward the full requirement, not completion of every entry.

Then extend actual block states, item representations, additional entities, clip/procedural/texture adapters, and the remaining unsupported inventory. Maintain visible category denominators and reasons throughout.

Acceptance must include:

- All selected-version registry entries remain searchable/selectable, including unsupported/invisible ones.
- Exact version and model/texture source identity are recorded; mappings and fallbacks are labeled.
- Loading/selection changes cancel obsolete work and release resources according to ownership.
- Raster/traced geometry silhouettes, cutouts, UVs, and poses agree at frozen timestamps.
- Pause, seek, loop, speed, clip/scenario changes, and export use one clock; rendering another pass does not advance animation.
- Animated texture state is synchronized with geometry/material snapshots.
- Desktop and physical mobile verification cover loading, sustained playback, repeated selection, and bounded resource use.

No catalog adapter, entity comparison renderer, animation control system, or full-inventory coverage was implemented by this research. The current shader-control spike remains a synthetic rendering demonstrator.
