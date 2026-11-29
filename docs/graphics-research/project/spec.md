> **Current navigation:** This document contains historical status and baseline statements. See the [project README](README.md) for current workflow, success gates and reevaluation rules; verify claims against current code and evidence.

# Switchable enhanced graphics: project specification

Status: **proposed production design; authorized isolated demonstration work is in progress**.
Recorded November 28, 2026 against client baseline `4bbd065e` and its graphics-controls follow-up.
This document preserves the session's requirements, design reasoning, research findings and review feedback.
It does not record user approval to replace the game engine, install dependencies or ship a production graphics system.
Execution order and resumable work belong to the companion project plan and handoff; this file defines behavior and acceptance.

## 1. Purpose and source of truth

Give the existing Minecraft web client a controllable enhanced appearance while preserving a usable classic appearance.
Players must understand what changes, select quality/effect/distance controls, and turn enhanced graphics off.
Desktop and mobile receive equal correctness and usability attention; effective resource budgets may differ.
Begin with an honest, interactive synthetic comparison; extend actual object and game rendering through explicit contracts.

The supporting research remains part of this dossier:

- [Research and recommendation](../README.md): architecture, browser choices, visual work and cost arithmetic.
- [Code evidence](../code-evidence.md): audited renderer, atlas, geometry and other rendering surfaces.
- [Settings and lifecycle](../settings-and-lifecycle.md): existing defaults, ingress gaps and proposed settings behavior.
- [Implementation and tooling](../implementation-and-tooling.md): build ownership, measurement, physical-device and review requirements.
- [Frameworks and capabilities](../frameworks-and-capabilities.md): version-sensitive alternatives and dependency decisions.
- [Extension blueprint](../extension-blueprint.md): specific files, functions, contracts and bounded extension surfaces.

Those reports distinguish measured evidence, calculations, source observations and proposals. Preserve that distinction here.
Dependency line references describe the installed `minecraft-renderer@0.1.99`/three.js r184 snapshot, not a permanent upstream API.

## 2. User requirements and feedback retained

| Requirement or feedback | Resulting design requirement |
|---|---|
| Improve graphics while keeping them switchable | Enhanced appearance has an independent on/off control; classic remains available |
| Control quality, effects, distance and parts of the game | Expose implemented controls with units, tradeoffs and actual effective values |
| Desktop and mobile equally | Same concepts and accessible controls; test physical Android and iOS as well as desktop |
| See a normal-versus-ray-traced comparison | Shared authored scene/camera; clearly labeled techniques and comparison limitations |
| Toggle and wipe the comparison | Tracing enable toggle, draggable divider and keyboard-accessible equivalent |
| A ten-second comparison | Deterministic ten-second wipe schedule plus interactive inspection and recording where supported |
| Stage ray controls, then Apply and explain | Draft edits/presets do not redraw; explicit Apply validates, commits and explains changes |
| More graphics settings, including textures, VSync and transparency | Add bounded demo pattern/background/frame controls and retain broader texture/material requirements for production |
| Rotate and zoom the object comparison | Shared orbit camera, canvas rotation, wheel/pinch zoom and Reset view; keep divider dragging separate |
| Correct the too-dark/too-bright, glass-like material appearance | Lower default dielectric reflectivity; add staged exposure, ambient/sun, shadow strength, roughness and red-only opacity with honest limits |
| Select every Minecraft object, including entities, and play animations | Add a complete version-scoped catalog and synchronized animation comparison, with explicit unsupported states |
| Save the complete session as a project dossier | Preserve requirements, reasoning, feedback, acceptance, unknowns and implementation state in durable docs |

The artistic style, representative minimum devices, minimum sustained FPS, PBR scope and production tracing mode remain undecided.
Do not convert an engineering recommendation or a synthetic screenshot into implied approval of those decisions.

## 3. Scope and non-goals

The immediate deliverable is a dev-only, dependency-free synthetic demo and this complete specification/plan dossier.
The broader deliverable includes the user-required object/entity catalog and animation comparison; its production implementation remains a future phase.
The proposed production design also includes a validated graphics settings system and incremental renderer enhancements.
Current game networking, worlds, controls, meshing and ordinary rendering must remain functional.
Rendering farther cannot manufacture chunks the server has not delivered; graphics limits do not change server simulation.

The immediate demo is not an arbitrary-model tracer, production game renderer, hardware RTX/DXR implementation or general path tracer.
Do not implement engine replacement, Java shader-pack execution, full-world path tracing or new asset tools as incidental scope.
No new framework, CLI, package, encoder, model weight or service is required for the first comparison/settings work.
Modpack source bytes, manifests and job evidence continue to use modpipe and its existing rights/judgment rules.

## 4. Architecture decision and alternatives

| Approach | Benefit | Work and risk | Position |
|---|---|---|---|
| Retain existing renderer, add controls and selected effects | Preserves batching, meshing, game interfaces and compatibility baseline | Custom terrain needs explicit material/depth/shadow support | Recommended starting approach |
| Port renderer backend to three.js WebGPU/TSL | Potential shared node materials, compute and newer effects | Replace custom GLSL/raw WebGL assumptions, prove parity and device behavior | Bounded optional experiment |
| Re-engineer around another engine, such as Babylon | Could address a named unmet requirement | Broad scene/material/entity/hand/worker migration and dual-engine costs | Consider only after a specific requirement fails the retained/port approach |

A newer graphics API does not automatically improve materials, shadows, texture detail or frame delivery.
Keep the existing WebGL renderer as a compatibility reference. Test WebGPURenderer/WebGPU and its forced-WebGL backend separately.
The latter does not translate packed custom GLSL or raw WebGL drawing automatically and cannot supply unavailable compute tracing.
Keep an engine/version upgrade separate from new lighting and terrain representation changes so comparisons remain interpretable.
Current WebGPU availability must be determined by successful initialization and actual features/limits, not browser-name detection.
Do not promise standardized browser hardware ray-tracing support; shader-based analytic/voxel/triangle tracing is a separate algorithm.

## 5. Existing baseline and ownership

The client creates shared `AppViewer` state; `src/appViewerLoad.ts` registers main-thread and off-thread three.js/WebGL loaders.
`activeRenderer` currently selects execution placement, not a registered WebGPU game renderer.
WorldView and explicit renderer interfaces carry world/player state; renderer code must never reach into the global Mineflayer bot.
`src/defaultOptions.ts` spreads renderer-owned defaults; runtime config is separate from persisted options.
Root tsc/lint/Vitest do not establish correctness of the full installed renderer or all scripts.

`minecraft-renderer` currently resolves through pnpm. Own a matching checkout or pinned built package before permanent renderer work.
The client also copies prebuilt mesher/threeWorker bundles and WASM; source changes and copied artifacts must identify the same build.
Do not patch installed pnpm files as the workflow or assume the published package includes every build input.
Record client/renderer commits, dirty state, lockfile and worker/WASM identities with evidence.
Use isolated task branches and explicit parallel file ownership under current user guidance. The earlier project-local `.worktrees/` instruction was revoked for this correction; this historical dossier must not reintroduce it as current authority.

## 6. Synthetic comparison contract

Entry: `/asset-viewer.html?graphics-demo=1`; implementation modules are `src/modpackViewer/graphicsDemo.ts` and `graphicsDemoScene.ts`.
The branch routes before package-source initialization and works with zero built or extracted modpack packages.
The scene is authored in code from boxes and a floor, with no downloaded models, Minecraft textures or mod assets.
Raster and analytic-ray views share camera, geometry placement, base color data, procedural floor pattern, background mode, sun direction and comparison instant.
Their lighting/material algorithms differ; disclose this. The normal side is a synthetic raster reference, not a current-game screenshot.

The analytic shader intersects only its declared primitives. Its reflected rays and light visibility are real analytic ray tracing.
That does not make it a mesh/BVH tracer, a stochastic diffuse-GI integrator or a demonstration of game-wide fidelity/speed.
Shared background color must pass through equivalent display treatment, avoiding a sky difference caused only by tone mapping.
There is no general trace sample-count or arbitrary-geometry control in this bounded demo schema.
The demo uses bounded internal resolution rather than uncapped phone devicePixelRatio; expose actual dimensions.

`window.__graphicsDemo` remains separate from package automation and reports its own ready/error/disposed state.
Keep `window.__modpackViewer` package/object/capture semantics unchanged; the synthetic branch must never approve an asset capture.
Canonical ObjectScene poses, 512-pixel DPR-1 captures, sprite texel parity and texture-animation frame checks remain frozen.
Do not modify capture tolerances, job denominators, source assets or viewer-server evidence records to accommodate the demo.

## 7. Exact staged demo settings

```ts
type GraphicsDemoSettings = {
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
  objectOpacity: number // finite 0..1; red demonstration block only
}
```

Initial applied and draft values are `{ reflectionBounces: 3, reflectionStrength: 0.45, shadows: 'hard', renderScale: 1, texturePattern: 'checker', transparentBackground: false, frameLimit: false, exposure: 1, ambientIntensity: 0.08, sunIntensity: 1, shadowStrength: 1, roughness: 0.6, objectOpacity: 1 }`.
Do not silently change these requested defaults to match a preset. They are Custom because High uses soft shadows.

| Draft preset | Reflection bounces | Reflection strength | Shadows | Render scale | Pattern | Transparent background | Frame limit | Roughness |
|---|---:|---:|---|---:|---|---|---|---:|
| Low | 0 | 0 | hard | 0.5 | plain | false | 30 | 0.85 |
| Balanced | 2 | 0.35 | hard | 0.75 | checker | false | 60 | 0.65 |
| High | 3 | 0.55 | soft | 1 | checker | false | false | 0.45 |

All presets share exposure 1, ambientIntensity 0.08, sunIntensity 1, shadowStrength 1 and objectOpacity 1.
The material correction deliberately lowers reflection defaults from the earlier seven-setting checkpoint; preserve historical results as historical, not current appearance evidence.

Selecting a preset changes the draft controls only. Manual edits show the matching preset or Custom, never a misleading preset label.
The demo preset table is a comparison convenience, not calibrated production/mobile performance policy.

## 8. Draft → Apply state machine

Maintain private independent complete `draftSettings` and `appliedSettings` snapshots; public getters return copies that cannot mutate authoritative state.
All thirteen fields in Section 7 use the same draft/Apply path; presets, reset and summaries include every field.
Slider/select changes and preset clicks only update draft state and pending-change explanation; they do not render or allocate targets.
The wipe divider, tracing enable toggle and camera orbit/zoom/reset remain immediate comparison controls, outside the staged settings object.
Playback/recording uses one applied snapshot; prevent applying/editing conflicting settings during an active capture/tour.

On Apply: validate the complete candidate, prepare required renderer changes, render the candidate and commit the applied snapshot on success.
Do not publish success, clear the pending indicator or change the applied summary before application succeeds.
Invalid input leaves applied settings and current output unchanged, with an actionable visible error.
Allocation/render/application failure preserves the last applied snapshot; restore its rendering when the context remains usable.
If context loss prevents any display, show recovery/error state without pretending the old frame is still visible or resetting preferences.
Keep the failed draft available for correction; never persist an unvalidated or failed candidate as applied.
After a successful Apply, show the applied values and explain the controls/tradeoffs, including whether reflections are effectively off.
Pressing Apply with no changes can be disabled or a clear no-op; it must not create resources or interrupt recording.

Validate booleans/objects/fields at automation and UI boundaries; require finite numbers and integer bounce count within bounds.
Reject invalid shadow/pattern modes, non-boolean transparency, frame limits other than 30/60/false and invalid render scales rather than coercing strings, NaN, infinity or fractions. Enforce the six new finite numeric ranges exactly before mutation/allocation; reject rather than silently clamp requests.
Use one shared validator for UI/automation/scene entry, with no mutation before validation. Report field-specific errors.

## 9. Explanations players must receive

| Control | Plain explanation | Tradeoff/interaction |
|---|---|---|
| Reflection bounces | Number of secondary reflected surface steps, from none to three | More steps can reveal reflections within reflections and perform more intersection work |
| Reflection strength | Multiplier on the authored surfaces' reflective contribution | Stronger reflections are an appearance choice; zero removes reflected contribution |
| Shadows off | Do not trace sun occlusion in the analytic branch | Faster/simpler light visibility; tracing/reflections may remain enabled |
| Hard shadows | A sharp visibility test toward the light | Lower bounded work than sampling a soft shadow |
| Soft shadows | Use bounded multiple light directions to soften visibility | More ray work; approximation, not a general physically accurate area-light renderer |
| Render scale | Internal comparison resolution before display | 50% width/height uses 25% as many pixels; softer image, no guaranteed proportional FPS improvement |
| Floor pattern | Choose a procedural checker or plain floor in both views | This switches authored demonstration shading; it does not load Minecraft textures or resource packs |
| Transparent background | Make empty primary background pixels transparent in both views | Does not change red-block opacity or other material opacity; this is not refractive glass |
| Frame limit | Limit comparison playback redraws to 30 or 60 FPS, or use browser requestAnimationFrame scheduling | `false` means browser sync/uncapped rAF scheduling, not a portable way to disable VSync |
| Surface exposure | Brighten/darken surfaces from 0.25× to 2× | Applies to both views; primary sky remains the same output reference |
| Ambient brightness | Fill lighting from 0 to 1 | Zero removes ambient fill; shadows can become darker without a hidden constant floor |
| Sunlight brightness | Direct sunlight from 0 to 2 | Zero removes direct sun while ambient fill and reflections remain independent |
| Shadow strength | Directional occlusion strength from 0 to 1 | Zero removes shadow darkening; ambient fill still determines shaded brightness |
| Surface roughness | Surface reflection roughness from 0 to 1 | Changes raster roughness and a bounded four-direction traced approximation; not a matched physical BSDF |
| Red block opacity | Opacity from 0 to 1 for the red block only | One is opaque, zero omits that block, intermediate values blend a lit surface and straight-through ray; no refraction/IOR/absorption |

Bounces zero or strength zero means no reflected contribution; do not suggest increasing the other alone makes reflections appear.
Reflection bounces/strength and shadow mode affect the traced branch. Render scale changes the common internal backbuffer so both sides remain matched.
Exposure, ambient/sun brightness, shadow strength, roughness and red opacity deliberately update both branches; their different lighting/material algorithms remain disclosed. Do not secretly relight only one view while presenting a shared control.
Ambient zero + sunlight zero + reflection strength zero must produce black non-emissive objects, while the primary sky reference remains unchanged. Exposure scales existing surface light; it does not invent illumination.
Ordinary dielectric surfaces use a low 0.04 authored base reflectance; the gold surface remains metallic. Roughness and reduced reflection strength address the former mirror-like appearance without turning geometry transparent.
Red-block opacity is independent of background alpha. At zero the block is absent from primary, reflected and shadow visibility in both branches. At partial opacity traced visibility attenuates, while the raster depth shadow map omits that caster rather than pretending to represent fractional transmission.
Pattern and background choices apply consistently to both views; reflected environment lighting remains a separate defined contribution.
Static views redraw on demand; the demo frame cap controls scheduled comparison playback, not a constantly running idle loop.
Frame limiting does not change the ten-second tour's logical duration, guarantee delivered FPS or bypass browser/display scheduling.
PNG capture should preserve the chosen background alpha where supported; explain when video recording composites onto an opaque backdrop.
Show draft versus applied state, current preset/Custom and actual output resolution in visible text, not hover-only tooltips.
Use labeled native/house controls, keyboard interaction, visible focus and at least 44px touch targets without page overflow.
Successful Apply explanation can be concise; technical diagnostics must not obscure the player's basic decision.

## 10. Wipe, playback and recording

Tracing toggle off shows the normal reference without destroying applied ray settings; toggle on restores the comparison.
The wipe shows synchronized views of one scene with a draggable divider handle and accessible range equivalent.
Only dragging the divider handle changes the wipe; dragging the canvas rotates the camera through shared OrbitControls.
Wheel/pinch zoom and Reset view affect the same camera in both branches; update ray camera matrices after every orbit/zoom change.
Bound camera/zoom values to a usable scene view, keep touch input usable and arbitrate pointer capture so orbit does not also move the divider.
Disable orbit/zoom/reset during tour and recording; restore interaction on normal completion, cancellation or failure when the renderer is ready.
The ten-second schedule begins normal, reaches fully traced, returns toward normal and finishes at a half comparison.
Use the existing deterministic `demoSplitAt()` schedule; duration means ten seconds of comparison, not a claim of ten seconds to convergence.
Do not present wall-clock MediaRecorder output as deterministic offline frame export; preserve actual elapsed time and encoding metadata.

Use browser-supported recording formats only; recording failure retains the interactive demo and offers a clear explanation.
Capture labels must identify normal/raster versus analytic tracing and the experimental scene limitation.
Record applied settings, scene/build identity, actual dimensions, browser/backend, schedule and errors with the evidence.
No old ignored `.tmp` artifacts are durable guarantees. Regenerate evidence after checkout cleanup or settings/shader changes.
The prior roughly ten-second software-rendered recording establishes that run's encoding/appearance, not physical-device performance.

## 11. Complete object catalog and synchronized animation

**Confirmed user requirement:** the comparison must let the player select every Minecraft object, including entities, and play its animations.
The isolated analytic-primitive demo remains the currently implemented comparison; it does not satisfy this catalog/animation requirement.
Arbitrary block/item/entity raster adapters and tracing representations belong to a dedicated future implementation gate.
The interactions below are proposed defaults, not additional user-approved details or claims of current support.

### Inventory, selection and truthful coverage

Define a selected Minecraft version and freeze its authoritative registry/data revision before creating the inventory.
Inventory every registered block type, item type and entity type separately, including entries without an available renderer/model.
Use stable category + namespace + registry ID; preserve version-specific names and distinguish absent-in-version from unsupported rendering.
Modpack packages are a separate source/catalog with their own package/job identity, rights and supported-version metadata; never merge their counts into vanilla completeness.
Search by name/ID, filter by category/source/support, and offer block-state properties, item/model variants and entity appearance/equipment variants where defined.
Unbounded NBT, procedural combinations and individual live-world instances need declared representative fixtures; do not pretend to enumerate an infinite state space.
Filters change visible results only. Show inventory counts, raster-supported counts, tracing-supported counts and animation-supported counts independently.
Freeze denominators per version/source/category and separately for declared states/variants/clips; retain every unsupported/unknown entry in reports.
“Every object selectable” means inventory completeness; it must not be relabeled “every object rendered/traced/animated” while any capability is missing.

Each selected entry reports per-mode capability: supported, partial, unsupported, missing asset/data, failed or unknown, with a specific explanation.
Keep static raster support, static tracing support and animated support distinct; a textured cube/sprite substitute is explicitly a fallback, not model parity.
Selection shows the reference/model source and limitations; a missing or invalid object cannot silently display the previous selection under its new name.
Raster-only selection remains inspectable with its tracing-unavailable message; never substitute unrelated analytic boxes into the traced half and imply comparison.
Version/object/state/variant changes cancel obsolete loads, release previous resources and reset incompatible animation/history state.

### Animation behavior and comparison clock

For the selected model, list known authored clips and supported procedural states separately; include idle/static when meaningful.
Examples of procedural states include walking or renderer-driven behavior only when their actual inputs/drivers exist; do not invent Java animation parity from a clip name.
Offer play/pause, seek/scrub, loop and playback speed as proposed controls, plus a visible clock and clip/state selection.
Define authored clip duration and pose evaluation; a durationless procedural driver uses an explicitly bounded preview interval and initial state.
Both views receive the same version/object/state/material/camera and one deterministic animation time, speed, loop rule and procedural input snapshot.
On pause/scrub, evaluate the same pose before rendering either half; capture waits for both representations to reach the same scene revision/time.
Ten-second wipe playback is the comparison presentation clock; animation has its own recorded clock relationship and must not independently drift across modes.
An unsupported clip, skeleton, morph, skinning path or procedural behavior remains visible with the missing capability explained; static display is not animated support.

Moving bones, morphs, instances or procedural geometry must update the tracing representation by correct refit/rebuild/deformation or a declared supported alternative.
Voxel data, alpha/texture animation and bounds must likewise match the sampled pose; stale BVH/occupancy cannot cast shadows from an earlier frame.
Invalidate temporal accumulation when poses/materials/geometry change unless validated reprojection handles them; report update cost and bounded capacity.
If the device cannot maintain animated tracing, preserve the requested selection and explain the effective raster/static fallback rather than misrepresenting the frozen image as synchronized motion.
Preserve reference animation coverage and existing deterministic texture-frame captures; richer model playback does not replace or relax them.
Record source/version/state/variant, clip/procedural inputs, time, speed/loop, model/material hashes, scene revision and both mode capabilities with captures.
Modpack animation models, textures and rendered captures retain their current source-read-only, ignored-evidence and unresolved-rights rules.

## 12. Production requested versus effective settings

Retain existing flat preferences and meanings. Add enhanced enable, preset/custom overrides and implemented visual controls deliberately.
Backend selection, enhanced-effects enable and disabling all 3D rendering are distinct concepts.
Enhanced off returns to classic appearance with the world visible; rendering off retains intended networking, simulation and UI.
Existing HUD “Effects” visibility is not a postprocessing toggle.

Presets provide defaults for implemented new controls; sparse user overrides win. Show Custom when applicable.
Selecting a production preset preserves overrides unless the player explicitly chooses Use preset values/reset.
Compute runtime `effectiveGraphics` from validated requests, policy, actual capabilities and budgets; include per-option reasons/pending changes.
Device caps, adaptive scale, missing effects and backend fallback never overwrite saved requested settings.
Supported recovery or a different device may restore a previously unavailable request without asking the player to recreate it.
Keep one persistence system, using existing app storage/export/reset behavior; do not add an independent settings database.

The production catalog includes resolution/DPR budget, frame pacing, terrain/retention distance, entity visuals/distance, shadows, AO,
water/reflections, materials, weather/particles and emission/bloom only as those features gain functioning implementations.
The user's broader texture intent includes real model/resource-pack textures, filtering/detail controls and compatible material maps.
Their transparency intent includes material alpha/cutout/blending and, where implemented, glass/water/refraction with correct sorting/depth behavior.
These are production catalog requirements, not implemented by the demo's floor-pattern or transparent-background switches.
Expose honest frame-pacing controls for production too; do not label an uncapped browser requestAnimationFrame path “VSync off”.
Do not expose future controls as if they already work. Initial bounds remain proposals until calibrated on real devices.
Keep frame cap separate from adaptive target, mesher worker policy separate from image quality, and simulation separate from rendering.

## 13. Ingress, precedence and persistence

One graphics validator/resolver must cover UI, saved settings, deployment defaults/forced policy, query URLs, imports and permitted server values.
Enforce known keys, types, finite/integer bounds, valid enums, target dimensions and compatible combinations before allocation/application.
Fix query parsing at its first colon with guarded JSON parsing before nested overrides; avoid breaking strings containing colons.
Check query override presence rather than truthiness so valid false/zero values survive forced-default logic.
The generic editor/import/server paths must obey the same validation, lock and lifecycle rules as normal controls.
Do not grant servers control of expensive backend/effect settings merely because the option key exists.

Preserve initial defaults → bundled defaults → migrated saved preferences → query precedence unless an explicit policy changes it.
Show forced locks and source of restrictions. Session-only server/query values and frozen persistence must remain session-only.
Selective/global reset must respect policy and pending renderer work, with idempotent migration of genuine legacy meanings.
Automatic effective changes must not dirty the user's saved-settings indicator or leak into shared settings URLs as requests.

## 14. Geometry and atlas contracts

Terrain has at least two required paths: packed full-cube face words and general/legacy vertex/index buckets, plus a blend bucket.
Preserve section origins, normals, colors, sky/block light, UVs, index width, visibility and block-entity metadata.
Packed normals derive from face IDs; a triangle/voxel tracer needs an explicit conversion/update representation, not a scene switch.
Raw WebGL buffers/VAOs/custom draw calls must participate in new attachments/shadow passes; a scene override material can miss them.
World edits, chunk unloads, dimension switches and resource replacement update or invalidate every active representation.

The optimized cube shader has 16-pixel/static-atlas eligibility assumptions; unsupported layouts need correct legacy fallback.
Live atlas packing, tile metadata, animated uploads and worker resource data must agree before claiming HD texture compatibility.
Test standard/repacked 16px, uniform HD, mixed resolutions, rotated/non-cube models, cutouts, liquids and animated tiles.
Nearest filtering, mips, atlas padding and texture-color versus data-map treatment are explicit policies, not arbitrary global changes.
Do not infer a universal 16px downsample from the optimized route; legacy UVs can retain HD data.

## 15. Material, depth and composition contracts

Define camera/projection/origin, actual dimensions, depth encoding, normal space/encoding, color space and material/coverage identity per frame.
The current game uses logarithmic depth and camera-relative coordinates; effect reconstruction must match those producers.
Normals are not face-brightness/color values. Alpha-tested foliage must discard matching texels in color/depth/normal/shadow outputs.
Separate linear albedo from existing lightmap, meshed AO and directional shading to avoid lighting the same contribution twice.
Add roughness/metalness/emission only through a defined material contract; bright texture pixels are not automatically emissive.

Packed and legacy shaders both need new shading paths; legacy theme-dependent vertex colors may require remeshing when changed.
One bounded sun/moon shadow source needs compatible terrain depth/caster/receiver paths; existing light/shadow flags do not prove support.
Water/glass remain sorted blended geometry with deliberate depth-write behavior; reflection hits need validity and offscreen fallback.
Preserve underwater behavior, particles, block entities, skins/entities and transparency at large coordinates.
The hand uses separate scene/camera/depth clearing; initially process the world before hands and preserve crisp React HUD composition.
Allocate only enabled effect attachments; define HDR/tone mapping and final display conversion once, avoiding unintended background shifts.

## 16. Renderer lifecycle and fallback

Serialize backend changes and cancel obsolete asynchronous initialization with a generation/ownership mechanism.
Handle menu/no-world and active-world transitions; restore player/world/resources while preserving connection/save behavior.
Use existing mesher-worker reconfiguration/chunk reload instead of reconnecting for every visual setting.
Distinguish live uniform/visibility updates, remeshing, effect-pass rebuild, target resize and context/backend recreation.
An Apply-later choice must leave effective state pending, rather than mutating it immediately while displaying a deferred promise.

Worker config/state is explicitly serialized; do not transfer GPU handles or assume callback/plain-config changes remain live.
Apply resolution/caps/settings identically through main-thread and worker paths; verify worker frame/background limits separately.
Do not select the experimental Android-warning worker path automatically because OffscreenCanvas API checks pass.
Fix the existing disabled-backend lookup, menu application gap and potential overlapping old/new reload before promising reliable switching.
Context/device loss invalidates custom cached GPU state and targets; recreate/reupload with bounded retries or working observable fallback.
Fallback records requested/effective backend and cause; it never silently erases the user's preference.
Dispose loops, listeners, queries, workers, materials, textures, geometry, shadow maps and history on their owning lifecycle boundary.

## 17. Mobile budgets and adaptive behavior

Use the same controls on desktop and mobile; derive effective limits from capabilities, pixel/attachment budgets and observed behavior.
Phone DPR can dominate cost: a DPR-3 CSS viewport has nine times the pixels of DPR 1 before render scaling.
Bound internal width/height, total pixels, supported target formats and allocation lifetime before allocating; handle tiny/rotated viewports.
Keep CSS input mapping, aspect ratio and HUD resolution independent of the world's internal render size.
Adaptive resolution starts as a narrow opt-in bounded policy with hysteresis, cooldown and foreground-only rolling samples.
Exclude load/warmup/background/context-loss intervals; avoid reallocating every frame or reducing every artistic preference on chunk arrival.

Visibility/background/resume must suspend or limit graphics, reset inappropriate timing/history and revalidate size on return.
Retain separate server-connection/wake-lock policies; reduced graphics must not falsify weather/entity/game state.
Browser APIs do not provide portable exact free VRAM, device temperature or battery-drain telemetry; label estimates/inference honestly.
Physical Android/iOS sustained runs are required before preset safety/FPS guarantees; desktop mobile emulation is insufficient.

## 18. Tracing scope and growth options

Analytic primitives, screen-space effects, voxel traversal and triangle/BVH tracing are different integrations with different limitations.
Screen-space reflection/AO uses visible-frame information; offscreen/disoccluded content is incomplete and requires fallback/history rules.
Voxel tracing can exploit full cubes but needs shape/alpha/fluid/entity semantics; fences and stairs are not solid cubes.
Triangle tracing needs geometry/material conversion, acceleration updates, sampling and memory accounting, including dynamic/animated meshes.
Progressive photo mode is a plausible first full-tracing experiment; live editable mobile gameplay is a separate performance commitment.
Reset accumulated/history data on camera cuts, resize, edits, world/material/light changes and backend loss unless valid reprojection exists.
Engineering recommendation for a future path-tracer/BVH experiment: pin compatible versions and evaluate maintainer activity, licenses, peers and the unmet capability before adoption. This is not a claim that the revoked AGENTS instructions impose a current approval rule.

## 19. Evidence and benchmark contract

Freeze scene/world identity, camera/path, time/weather/animation phase, resources, entities and readiness before baseline/candidate capture.
Use source-owned synthetic content first; distinguish loading, warmup, steady and sustained measurement windows.
Repair benchmark delayed-name filtering and queued sample-order defects before comparing measured implementations.
Report frame delivery percentiles/missed frames, CPU submission, valid asynchronous GPU timings, queues and resource estimates separately.
Unsupported/disjoint/invalid timing is not zero milliseconds; one query owner and bounded pending queries prevent instrumentation conflicts.
Capture readback outside timed samples when it perturbs performance. Record actual backend, viewport/backbuffer/DPR and applied/effective values.

Compare matched builds/devices/content/instrumentation with bounded repeat/order policy; differences within noise are inconclusive.
Software/SwiftShader captures prove reproducible appearance/correctness only; physical GPU measurements establish that device's behavior.
Test integrated/discrete desktop GPUs and physical Android/iOS, including orientation, touch, visibility, loss/recovery and sustained operation.
A proposed 10–15-minute sustained experiment needs agreed duration/devices/conditions; it is not an already passed thermal test.
Store raw manifest/capabilities/samples/summary/captures and independent review in ignored evidence locations; durable docs link available results.
Do not claim old temporary recordings still exist after worktree removal; regenerate final evidence for this settings revision.

## 20. Rights, security and dependencies

CurseForge source installs remain read-only; unresolved mod assets/packages/renders stay ignored and undistributed.
Modpipe owns transferred bytes/manifests/reports; workers and independent judges retain their separate roles and frozen acceptance.
Synthetic authored demo screenshots are distinct from modpack job evidence and must never impersonate a successful parity review.
Use installed three/Cypress/Node tooling first. For future dependency/tool choices, this design recommends evaluating maintainer activity, license, exact versions/peers and the capability gap before adoption; it does not reinstate a revoked approval policy.
Keep debug endpoints local and avoid account tokens, servers, packet content or other secrets in measurements, exports and shared URLs.
Validate automation/query/import/server input at trust boundaries; an expensive control is not safe merely because its name is allowlisted.

## 21. Acceptance and retained review feedback

| ID | Required observable result |
|---|---|
| D1 | Demo loads without packages; normal object/animation captures remain unchanged |
| D2 | Slider/select/preset edits change draft only; Apply commits exactly one validated complete candidate |
| D3 | Invalid/application-failing candidate preserves last applied settings and a usable old view where context permits |
| D4 | All thirteen defaults/preset fields match Section 7 exactly; default is Custom; explanations distinguish each bounded behavior |
| D5 | Bounces/strength zero disable reflected contribution; off/hard/soft shadows differ as explained; both sides share scale |
| D6 | Immediate toggle/wipe, keyboard/touch controls, ten-second tour and recording/error path remain usable |
| D7 | Sky/output treatment does not introduce an unrelated comparison shift; raster-versus-heuristic lighting differences are disclosed |
| D8 | Initialization failure/disposal blocks scene interaction; rapid lifecycle changes leave one owner and no uncaught pointer errors |
| D9 | Floor pattern and background alpha match across views; no claim of real texture packs, glass/refraction or portable VSync disabling |
| D10 | Canvas drag rotates, wheel/pinch zooms and Reset view restores the shared camera for both views; only the divider handle/slider changes the wipe |
| D11 | Orbit is locked during playback/recording; 30/60/browser-sync controls change scheduling without changing tour duration or drawing continuously while idle |
| D12 | Ordinary surfaces begin opaque/rough with reduced dielectric reflection; the six material/light controls validate and apply transactionally to both branches |
| D13 | Ambient/sun/reflection strength zero makes objects black while primary sky stays unchanged; red opacity zero removes that object in both modes, with partial-opacity/refraction limits disclosed |
| C1 | Version-scoped block/item/entity inventories include every registry entry; filters preserve frozen denominators and unsupported entries |
| C2 | Search, state/variant and animation selection identify the actual object/model; capability gaps are visible independently for each view |
| C3 | Play/pause/scrub/loop/speed evaluate identical poses/times in both modes; animated tracing updates geometry/BVH/voxel data correctly |
| C4 | Missing clips/assets, failed updates and device caps produce honest fallbacks; captures retain animation/source identity and modpack rights |
| P1 | All ingress respects validation/locks; requested preferences survive caps/fallback/recovery/reset/export |
| P2 | Packed/legacy/cutout/blend/entity/hand paths and world edits remain correct; frame attachments match depth/origin contracts |
| P3 | Backend/thread switching, target resize and forced loss/recovery pass desktop and physical-mobile scenarios |
| P4 | Performance claims reference matched valid hardware measurements and sustained checks, not synthetic/software screenshots |

Earlier independent review identified a sky tone-mapping mismatch, pointer interaction after failed initialization, and a CPU intersection helper
whose tests did not exercise the actual GLSL shader. Retain these as regressions to verify on the assembled latest build, not assumed fixes.
Later material feedback identified excessive authored dielectric reflection, sharp mirror rays and hard-coded ambient/direct terms. The source correction introduces reduced dielectric reflectance and bounded lighting/roughness/opacity controls. Its November 28, 2026 verification passed 26 focused tests, scoped TypeScript/lint and the fresh software-rendered browser checks, with no JavaScript/shader errors; independent read-only review found no material issues. The zero-light surface region measured mean0 in both branches; exposure, shadow, roughness and red-opacity image checks passed. These scoped results do not establish full-game parity or hardware performance.
The default still uses strength .45/hard shadows/roughness .6/opacity1; the new 960×604 VP9 recording deliberately uses strength1/soft/.6/opacity1 and ran 10,708.8ms (125,996 bytes). Keep these applied settings distinct and retain current evidence in ignored `.tmp/graphics-demo/`; no new primary-project media copy is claimed. Earlier seven-setting test/media records remain historical. See [session-handoff.md](session-handoff.md) for current versus earlier results and baseline full-repository failures.
Permanent tests must exercise a named invariant/real path; remove unused parallel implementations rather than maintain misleading mock-only proof.
Use focused settings validation/state tests, actual shader/browser image checks and visible entry-point recordings; report baseline failures honestly.
No production acceptance gate is satisfied merely because the isolated demo's tests or a screenshot pass.

## 22. Open decisions and completion limits

- Which artistic direction should production enhanced mode target, and what defines acceptable classic equivalence?
- Which minimum physical desktop/Android/iOS devices and sustained FPS/resource budgets become support commitments?
- Is production tracing for photo mode, a small local scene, or continuously editable gameplay?
- Which resource-pack/PBR encodings and model/material classes are in the first supported scope?
- Which Minecraft versions, authoritative registries/model sources and procedural-animation fixtures define the first catalog release?
- Which bounded WebGPU parity result would justify migration; what specific failure would justify another-engine evaluation?
- Who owns the pinned renderer source/releases and matching worker/WASM publication process?

These are unresolved design decisions, not requests to invent approvals or block the already authorized demo/dossier work.
The project is ready for implementation only within each explicitly bounded deliverable and its acceptance contract.
Completion reporting must name implemented scope, tests/evidence, omitted checks and remaining hardware/style/production limitations.
