# Real object and animation comparison implementation plan

> **For agentic workers:** Use superpowers:subagent-driven-development or superpowers:executing-plans for bounded tasks. Preserve explicit file ownership.

**Goal:** Make the existing comparison show selected real Minecraft block, item and entity geometry, playable supported animations, and a playable recorded result.

**Spec:** [spec.md](spec.md), C1–C4 and D1–D13. This implements the user's repeated request for actual selectable objects; it does not execute the full production graphics program.

**Architecture:** Keep the synthetic scene as one content choice. Fetch the complete Java 1.21.4 registry through a development-only endpoint; load actual models/textures with installed mc-assets and minecraft-renderer APIs. Evaluate one absolute animation time before rendering both branches. A bounded triangle tracer consumes real world-space mesh vertices, UVs and textures; unsupported cases retain truthful raster support and reasons.

**Tech stack:** Installed three.js r184, minecraft-renderer, mc-assets, minecraft-data, skinview3d, Node and existing test/browser tools. No new package.

## Constraints and review focus

- Complete inventory is separate from successful model/animation/tracing coverage. Preserve missing entries and state model provenance separately from registry version.
- No source assets copied into committed files; existing development asset serving only.
- No stale selection after asynchronous loads; disposal releases preview-owned resources and timers.
- Animation seek/pause/record use one sampled pose; no render callback advances a clock twice.
- Default solid appearance and synthetic comparison controls/regressions remain intact. Transparent cutouts use actual texture alpha.
- Match raster/traced object, camera and time. Never trace a bounding cube and call it the selected model.
- Desktop/mobile controls remain accessible and fit a 390px viewport. Software captures establish correctness, not hardware speed.

## Task 1: Real catalog and preview adapters

**Files:** `scripts/graphics/viewerData.ts`, `src/modpackViewer/objectCatalog.ts`, `objectPreview.ts`, focused tests; development middleware integration in `rsbuild.config.ts`.

**Interface:** `ObjectEntry={kind:'block'|'item'|'entity';name:string;displayName:string}`. `ObjectPreview={object:THREE.Object3D;representation:string;animations:readonly {id:string;label:string;duration:number}[];sampleAt:(clipId:string,seconds:number)=>void;dispose:()=>void}`. Load one selected entry with an abort signal. Catalog is pinned 1.21.4; disclose actual bundled model source.

- [ ] Write and observe failing tests for complete registry identity sets, filtering without denominator changes, missing representations and stale-load ownership.
- [ ] Implement catalog endpoints and real default-state block geometry, actual item models/sprites, entity model factory and supported procedural animations. Use existing state matching, never combine conditional multipart branches indiscriminately.
- [ ] Verify actual textures ready before the preview resolves. Unsupported special models fail with a visible reason; no placeholder coverage.
- [ ] Run focused tests and capture real stair, item, player and a mob.

## Task 2: Bounded real mesh tracing

**Files:** `src/modpackViewer/meshPreviewTracer.ts` and focused snapshot/acceleration tests; integrate via `graphicsDemoScene.ts`.

**Interface:** A tracer accepts a real Object3D, bakes supported mesh/skinned positions and normals after animation evaluation, builds bounded acceleration data, and renders using the existing camera/settings. It exposes a support result with explicit reason and owned-resource disposal.

- [ ] Write and observe failing tests for rotated non-box triangles, skinned/deformed positions, UV/material identity and capacity refusal.
- [ ] Implement bounded triangle intersections/acceleration, authored textures/alpha, lighting/shadow/reflection settings. Report unsupported material/geometry cases rather than substituting shapes.
- [ ] Verify non-cube silhouettes and changed animation poses in both branches. Measure no hardware-performance claims from software rendering.

## Task 3: Selector, animation and recorded playback UI

**Files:** `graphicsDemo.ts`, `graphicsDemoScene.ts`, `index.html`, route links in `index.ts`; focused browser verification.

- [ ] Assert real category/object selectors are present and selection changes actual captured geometry; preserve inventory under search and show support/source status.
- [ ] Add animation selection, play/pause, seek, loop and speed for available clips/scenarios; static objects explain absent animation. Snapshot both branches at one time.
- [ ] Make ten-second recording animate the selected object and show a playable video with download. Lock selection during recording and clean up streams/URLs on replacement/disposal.
- [ ] Verify rapid selection, failed load, unsupported animation, orbit/zoom/wipe, small viewport, and encoded video playback; rerun existing material regressions.

## Task 4: Evidence and handoff

- [ ] Run scoped tests, TypeScript and lint; independent review for material findings.
- [ ] Record exact tested objects, supported animation families, output hashes and remaining coverage limits in the dossier. Do not mark production or physical-device acceptance complete.

## Workflow/tooling audit retained

The dossier contains research, alternatives/specification, implementation tasks, requirements and named acceptance criteria. It does not prove a strictly ordered or fully approved production brainstorming workflow. Demo testing exists; complete catalog/production/hardware acceptance is separate. Current capture/preview scripts under `.tmp/graphics-demo` are temporary, not a checked-in graphics CLI.

Existing modpipe inspection/validation/capture/dossier/review commands and their skills remain useful for package assets. `verify-plan.py` checks task IDs/dependencies/mappings, not semantic requirement completeness. Game Development Studio supplies skills but the separate `game-dev` executable was not on PATH and no project adapter existed during this audit. Recommended next tooling is one small project graphics entry point (environment doctor, real scene capture and settings sweep), a declarative adapter when game-dev is available, and one `graphics-evidence` skill calling verified commands. Reuse sealed-run comparison/performance facilities rather than building competing frameworks. Add a requirement→task→test→evidence map; do not count missing evidence as a pass.
