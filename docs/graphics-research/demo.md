# Interactive graphics comparison demo

The experimental comparison is implemented in the existing asset-viewer area at `/asset-viewer.html?graphics-demo=1`. It uses an original eleven-box scene and checker floor; no extracted Minecraft/mod art or new dependency is required. The normal side uses three.js raster rendering. The traced side performs actual analytic intersections, shadow visibility and bounded reflected rays in a WebGL shader. It is not a full path tracer, hardware RTX, arbitrary-model tracer or capture of current gameplay.

The [project dossier](project/README.md) contains the complete proposed design, plan and handoff. [Catalog and animation research](catalog-and-animation.md) describes the separate work needed for the requested all-object/entity/animation selector. That selector is not implemented by this primitive demo.

## Try it

With a healthy existing install, start the normal dev server, then open the asset-viewer URL with `graphics-demo=1`. Package extraction is not required. The route is development-only and does not enter the production game bundle.

For this session's final verification, a temporary local preview is running at [the graphics comparison](http://127.0.0.1:3004/asset-viewer.html?graphics-demo=1). It bundles the actual demo source modules and viewer styles using existing esbuild; this workaround avoids a missing pre-existing Workbox dependency in full app startup. The temporary server and recording scripts are in the active worktree's ignored `.tmp/graphics-demo/` directory. A localhost preview requires that process to remain running.

Drag the divider handle or use the labeled keyboard-accessible range slider. Drag the scene to rotate; scroll or pinch to zoom; **Reset view** restores the shared camera. Camera input is disabled during tours/recording so the two branches retain one pose. Turning ray tracing off preserves the divider and applied settings. **Play 10-second comparison** animates from normal to traced and back to a split. **Download 10-second video** records the rendered canvas with labels using the browser's supported encoder.

## Quality settings

Edits and preset buttons change a draft. **Apply settings** validates and applies it. The applied summary stays visible, and Reset draft stages the original defaults. These settings last for the current page session; they are not saved game preferences.

| Setting | Values | Effect and cost |
|---|---|---|
| Reflection bounces | 0–3 | Zero is direct light only. Higher values follow more reflected surfaces; extra ray work can increase cost |
| Reflection strength | 0–100% | Scales authored reflectivity; zero is matte. It is an artistic control rather than a calibrated physical material property |
| Traced shadows | Off / Hard / Soft | Off disables shadow rays. Hard uses one directional visibility ray; Soft averages four nearby sun directions for approximate soft edges |
| Render resolution | 50 / 75 / 100% | Both views use 480×270, 720×405, or 960×540. Half linear size means one quarter the pixels, not a guaranteed FPS gain |
| Procedural floor texture | Checker / Plain | Changes both views; this is an original procedural floor pattern, not Minecraft resource-pack loading |
| Background | Solid / Transparent | Supports background alpha and PNG export. It does not make opaque objects into glass or implement refraction |
| Frame pacing / VSync | Browser sync / 30 / 60 FPS target | Applies an additional playback cap. Static views render on changes; browser presentation/VSync remains browser-controlled |

Low stages `0 bounces / 25% strength / Hard / 50% resolution / Plain / Solid / 30 FPS target`; Balanced stages `2 / 75% / Hard / 75% / Checker / Solid / 60 FPS target`; High stages `3 / 100% / Soft / 100% / Checker / Solid / Browser sync`. The original default uses Hard shadows and is correctly labeled Custom. The two branches share camera, box bounds and base colors, but use different lighting/material approximations. They are not a physically matched reference integrator comparison.

## Verification

The final browser run used headless Chrome with SwiftShader software WebGL. It verified:

- Draft changes do not change captured image pixels or applied values.
- Apply changes actual pixels and target dimensions; invalid settings preserve applied state.
- Primary sky pixels match exactly between raster and traced views.
- Pointer dragging, keyboard range adjustment and tracing toggle work.
- The 390px layout has no horizontal overflow. This is layout emulation, not a physical phone performance test.
- The browser encoded and decoded a VP9 WebM at 960×604 including labels, with approximately ten seconds of wall-clock recording; the exact final duration and size are recorded in `verification.json`.
- Public settings snapshots cannot mutate authoritative state, error-state operations are rejected, tracing accepts booleans only, and Apply remains disabled after playback when nothing is pending.
- Canvas drag/wheel zoom and Reset view affect the shared camera; the divider handle remains independently draggable. Procedural floor changes affect pixels and both branches export transparent background alpha when selected.
- Simulated recorder-construction and asynchronous encoder failures terminate their capture tracks. Frame-cap regression tests preserve elapsed remainder under controlled 16ms callbacks instead of collapsing a target to a lower cadence.
- No JavaScript or shader console errors occurred in the captured flow.

Seventeen focused tests, scoped TypeScript and scoped source lint pass. Client TypeScript passed earlier after preparing generated declarations; later broad rechecks were blocked by the changing shared installation. The full unit suite has a separately reproduced pre-existing `militaryVehicles.test.ts` discovery failure; full lint has existing military/generated-file findings. The earlier original production build passed, while full app startup in the changed installation is blocked by a missing existing Workbox dependency. See [the handoff](project/session-handoff.md) for exact scope and environment history.

## Source and artifact locations

- `src/modpackViewer/graphicsDemo.ts`: controls, staged Apply, automation, playback and browser recording.
- `src/modpackViewer/graphicsDemoSettings.ts`: defaults, presets and validated bounds.
- `src/modpackViewer/graphicsDemoScene.ts`: shared scene, raster path, analytic shader, settings application and disposal.
- `src/modpackViewer/graphicsDemo.test.ts`, `graphicsDemoSettings.test.ts`: timeline and boundary requirements.
- `src/modpackViewer/index.ts`, `index.html`: development route and inherited viewer styles.
- `.tmp/graphics-demo/`: temporary capture/preview scripts, stills, `normal-vs-ray-traced.webm`, and `verification.json` in the current worktree. Media is also copied to the primary project's ignored `.tmp/graphics-demo-controls/` so it survives ordinary task-worktree cleanup.

No claim is made about physical GPU speed, mobile thermals, total GPU memory, arbitrary Minecraft object tracing, or entity animation support. Those belong to the next measured project stages.
