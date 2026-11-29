# Interactive graphics comparison demo

The experimental comparison is implemented in the existing asset-viewer area at `/asset-viewer.html?graphics-demo=1`. It uses an original eleven-box scene and checker floor; no extracted Minecraft/mod art or new dependency is required. The normal side uses three.js raster rendering. The traced side performs actual analytic intersections, shadow visibility and bounded reflected rays in a WebGL shader. It is not a full path tracer, hardware RTX, arbitrary-model tracer or capture of current gameplay.

The [project dossier](project/README.md) contains the complete proposed design, plan and handoff. [Catalog and animation research](catalog-and-animation.md) describes the separate work needed for the requested all-object/entity/animation selector. That selector is not implemented by this primitive demo.

## Try it

With a healthy existing install, start the normal dev server, then open the asset-viewer URL with `graphics-demo=1`. Package extraction is not required. The route is development-only and does not enter the production game bundle.

The material-correction verification uses a temporary preview at [the graphics comparison](http://127.0.0.1:3004/asset-viewer.html?graphics-demo=1), freshly bundling the actual demo modules and viewer styles with installed esbuild to avoid a pre-existing Workbox startup blocker. That address and its ignored `.tmp/graphics-demo/` artifacts are session-dependent; verify the active checkout/server. This validates the actual demo modules, not a complete-app build.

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
| Surface exposure | 0.25–2×; default 1× | Darkens/brightens surfaces in both views; the primary reference sky remains unchanged |
| Ambient brightness | 0–100%; default 8% | Fill light in shaded areas; zero removes ambient fill instead of leaving the former hard-coded brightness floor |
| Sunlight brightness | 0–2×; default 1× | Controls direct sunlight in both views; zero leaves only ambient fill and any enabled reflections |
| Shadow strength | 0–100%; default 100% | Controls directional shadow contrast in both views; zero removes occlusion darkening, not ambient light |
| Surface roughness | 0–100%; default 60% | Higher values make reflections less sharp/strong; raster PBR and the traced four-direction approximation remain different material models |
| Red block opacity | 0–100%; default 100% | Only the red block: solid at 100%, hidden at zero, straight-through surface blending in between. No refractive glass, IOR or colored absorption |

The default is `3 bounces / 45% reflection strength / Hard / 100% resolution / Checker / Solid / Browser sync / 60% roughness`, with all new lighting values as listed above and red-block opacity 100%. It remains Custom. Low stages `0 bounces / 0% strength / Hard / 50% resolution / Plain / Solid / 30 FPS / 85% roughness`; Balanced stages `2 / 35% / Hard / 75% / Checker / Solid / 60 FPS / 65%`; High stages `3 / 55% / Soft / 100% / Checker / Solid / Browser sync / 45%`. All three presets use exposure 1, ambient 0.08, sun 1, shadow strength 1 and red-block opacity 1.

All thirteen settings are staged before Apply. Bounces, reflection strength and shadow mode are traced controls; exposure, ambient/sun brightness, shadow strength, roughness and red-block opacity update both branches. Pattern, background and resolution remain shared. With ambient brightness, sunlight brightness and reflection strength all zero, non-emissive objects should be black; the primary reference sky is deliberately unchanged. Raising exposure cannot create light when all surface contributions are zero.

The previous glass-like appearance was excessive reflection, not transparent geometry: ordinary dielectric surfaces used strong authored mirror factors and perfectly sharp reflected rays. The correction uses a low 0.04 base reflectance for ordinary surfaces, lowers global strength, and adds bounded rough reflections. The gold block retains its intentional metallic material. Partial red-block opacity is a separate experiment; traced rays continue straight through and attenuate occlusion, while fractional raster opacity disables that block's depth-map shadow because that shadow map cannot represent partial transmission. The branches are not physically equivalent reference integrators.

## Material-correction verification — November 28, 2026

The current run passed **26 focused tests** (22 settings cases and four tour/frame-clock cases), scoped TypeScript and scoped source lint. The browser capture completed with no JavaScript or shader errors. Its `verification.json` records every material check and previous interaction/recording regression check as true. Independent read-only review reported no material findings.

These are image measurements from a fixed surface region in the synthetic scene, rendered by headless Chrome/SwiftShader. The region mean is decoded image-channel brightness, not physical luminance or a performance metric:

| Current check | Raster result | Traced result |
|---|---:|---:|
| Ambient/sun/reflection strength all zero | Surface-region mean 0 | Surface-region mean 0 |
| Exposure 0.25 → 2 | Region mean 89.74 → 214.59 | Region mean 88.45 → 213.59 |
| Red-block opacity 1 → 0 | Red-classified pixels 7,146 → 0 | Red-classified pixels 7,125 → 0 |

Partial opacity produced a distinct image; shadow strength changed both branches, and traced roughness changed image pixels. The capture also retained draft isolation, Apply/validation/snapshot guards, sky parity, wipe/keyboard/toggle, 390px layout, orbit/zoom/reset, floor pattern/background alpha, frame-target application and recorder-error cleanup checks. The mobile layout is emulation, not a physical-device benchmark.

`solid-materials-comparison.png` shows the actual default **45% reflection strength / Hard shadows / 60% roughness / 100% opacity**. The new VP9 WebM is **960×604**, **10,708.8ms** wall-clock duration and **125,996 bytes**; its deliberate stronger-reflection recording uses **100% reflection strength / Soft shadows / 60% roughness / 100% opacity**. Those video settings are recorded in `verification.json` and are not the defaults. Current video SHA-256: `1ff0833d1d4db79389eeee3e96533c7a630371d8364a1298294e2b34bfc2578d`. New media currently exists only in this worktree's ignored `.tmp/graphics-demo/`; no new copy to the primary project is claimed.

## Historical verification — before the material correction

The November 28, 2026 seven-setting browser run used headless Chrome with SwiftShader software WebGL. It verified the following behavior on that earlier revision, not the new lighting/roughness/opacity controls:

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

That earlier revision passed seventeen focused tests, scoped TypeScript and scoped source lint. Client TypeScript passed earlier after preparing generated declarations; later broad rechecks were blocked by the changing shared installation. The full unit suite had a separately reproduced pre-existing `militaryVehicles.test.ts` discovery failure; full lint had military/generated-file findings. The original production build passed before the changed installation blocked startup on an existing Workbox dependency. See [the handoff](project/session-handoff.md) for dated scope and environment history.

The current results above supersede those older artifacts for this bounded material revision. Physical desktop/mobile GPU benchmarks, thermal behavior, complete-app build recovery and full-game material parity remain unverified.

## Source and artifact locations

- `src/modpackViewer/graphicsDemo.ts`: controls, staged Apply, automation, playback and browser recording.
- `src/modpackViewer/graphicsDemoSettings.ts`: defaults, presets and validated bounds.
- `src/modpackViewer/graphicsDemoScene.ts`: shared scene, raster path, analytic shader, settings application and disposal.
- `src/modpackViewer/graphicsDemo.test.ts`, `graphicsDemoSettings.test.ts`: timeline and boundary requirements.
- `src/modpackViewer/index.ts`, `index.html`: development route and inherited viewer styles.
- `.tmp/graphics-demo/`: current temporary capture/preview scripts, `solid-materials-comparison.png`, control screenshots, `normal-vs-ray-traced.webm`, and `verification.json`. New media has not been reported copied outside this task worktree; preserve it before cleanup. The earlier primary-project copy belongs to the historical seven-setting run only.

No claim is made about physical GPU speed, mobile thermals, total GPU memory, arbitrary Minecraft object tracing, or entity animation support. Those belong to the next measured project stages.
