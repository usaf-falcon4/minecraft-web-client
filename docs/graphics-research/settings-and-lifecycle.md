# Switchable graphics settings and lifecycle

This is a proposed control system for desktop and mobile, grounded in the existing options code. It does not add functioning game controls. See [research findings](README.md) and [implementation prerequisites](implementation-and-tooling.md).

## Player behavior

Add an **Enhanced graphics** switch that returns to the classic reference appearance when off, while retaining the selected enhanced preset and overrides. It must keep the world and ordinary Minecraft lighting visible. Backend selection is independent: using WebGPU need not require every enhanced effect, and some enhancements can work on WebGL.

Keep a distinct **Render 3D world** switch only if that existing use case is retained. Disabling all world rendering is different from disabling enhanced appearance; it should leave interface, networking, and simulation intact. The current backend selector's disable entry has a lookup defect and must not be reused unmodified.

Use the same control concepts on desktop and mobile. Show supported choices, a short explanation for unavailable effects, units, and actual applied values. Use touch-friendly controls and visible explanations rather than hover-only hints. An advanced section can expose detail without filling the normal screen with unimplemented or irrelevant switches.

## Current options to preserve

`src/defaultOptions.ts:40` spreads defaults from `minecraft-renderer/src/graphicsBackend/rendererDefaultOptions.ts:45`. UI metadata lives in that package and `src/optionsGuiScheme.tsx`; application mappings live in `rendererOptionsSync.ts:128`. Internal renderer config is a different contract from persisted player options.

| Existing key | Default | Actual meaning and current limit |
|---|---|---|
| `renderDistance` | 3 chunks | UI 1–16 before connection/singleplayer, 1–12 multiplayer; also changes requested server view distance |
| `keepChunksDistance` | 1 | Extra retained chunk radius; UI maximum 5, implicit minimum 0 |
| `activeRenderer` | `auto` | Main-thread/off-thread WebGL choice; no registered WebGPU backend yet |
| `rendererWorldPerformance` | `normal` | Mesher-worker policy: low-energy, normal, maximum; not image quality |
| `rendererMeshersCountOverride` | `null` | Internal numeric worker-count override; needs validation before broad exposure |
| `rendererMesher` | `wasm` | WASM or legacy JS geometry processing |
| `frameLimit` | `false` | Focused frame cap disabled; display/browser scheduling still applies |
| `backgroundRendering` | `20fps` | Full, 20fps, or 5fps on focus/blur policy |
| `smoothLighting` | `true` | Mesher lighting behavior |
| `vanillaLook` | `false` | Face-shading theme; current mapping uses high-contrast or vanilla |
| `newVersionsLighting` | `false` | Protocol/version-dependent lightmap behavior; not a lighting master switch |
| `dayCycleAndLighting` | `true` | Runtime day-cycle behavior |
| `defaultSkybox`, `starfieldRendering` | `true`, `true` | Separate visual elements |
| `renderEntities` | `true` | Entity visuals; does not stop entity simulation/network updates |
| `disableBlockEntityTextures` | `false` | Specialized signs, banners, heads, maps, and similar renderers |
| `loadPlayerSkins`, `renderEars` | `true`, `true` | Skin loading and ears rendering |
| `showHand`, `viewBobbing` | `true`, `true` | Hand and camera behavior |
| `clipWorldBelowY` | `undefined` | Numeric visual clipping plane |
| `gpuPreference` | `default` | Default/high-performance/low-power context hint, not guaranteed GPU selection |
| `fov` | 75 degrees | UI 30–110 degrees |

There is no exposed render-scale/DPR cap, general shadow/AO/bloom/reflection control, particle budget, weather-quality control, entity render distance, or simulation-distance option. Existing UI “Effects” visibility concerns HUD effects. Internal `smartCull`, `autoLowerRenderDistance`, `rainOpacity`, and module states are not automatically persisted player settings.

Useful evidence: `src/optionsGuiScheme.tsx:184` (render-distance UI), `rendererOptionsSync.ts:79` (worker policy), `:219` (version lighting), and `graphicsBackend/config.ts:14` (internal config).

## Proposed settings model

Preserve existing flat settings and their meanings. Add only controls with functioning implementations. New values can follow this shape after ingress parsing is repaired:

```ts
// Conceptual schema only; not an implementation or finalized exported API.
graphicsRenderingEnabled: true
enhancedGraphicsEnabled: false
graphicsPreset: 'balanced' // low | balanced | high
graphicsOverrides: {}     // sparse overrides for implemented new controls

// Runtime result, not saved player preferences:
effectiveGraphics: {
  backend,
  values,
  reasons,
  pendingChanges,
}
```

Reuse `activeRenderer` for backend selection when a new loader actually exists. A nested overrides object is not safe to add before the current colon-splitting query parser is fixed; retaining flat new keys is also valid if simpler in the existing editor. The chosen storage shape must work with query links, imports, reset, locks, and worker serialization.

Resolution order for quality controls:

1. Existing defaults and existing saved preferences keep their defined precedence.
2. A new quality preset provides defaults for its implemented controls.
3. Sparse user overrides supply manual values; show “Custom” when present.
4. Validated deployment policy may restrict settings; show locks clearly.
5. Actual capabilities and runtime budgets produce effective values and reasons.

Never write device clamps, temporary auto-resolution, unsupported-effect fallbacks, or failed-backend results back over the saved preference. If an effect is unavailable now, its requested value can still be useful on the player's other device or after recovery. Selecting a preset should preserve custom overrides unless the player explicitly chooses **Use preset values**; an explicit reset clears the relevant overrides.

The enhanced switch affects only the enhanced rendering branch. Ordinary world settings such as FOV, entity visibility, and render distance remain independent preferences. Classic mode gets its own fixed visual comparison; effects off should not accidentally select a high-cost or broken backend.

## Proposed variable catalog

Names below describe behavior, not finalized key names. Ranges are starting proposals requiring real-device calibration. Do not expose a control until its implementation, validation, and lifecycle exist.

| Group | Proposed controls | Application and limits |
|---|---|---|
| Output | Render scale 50–100%; DPR cap; internal-pixel budget; AA mode | World-only resolution; preserve HUD sharpness and aspect ratio; size-dependent targets rebuilt |
| Frame pacing | Existing frame limit; 30/60 FPS adaptation target; background policy | Keep frame cap separate from target used by adaptive quality |
| Terrain distance | Existing chunk radius; retained radius; later optional LOD distance | Integer validation, delivered-world limits, chunk reload on committed change |
| Entity visuals | Existing on/off; new distance in blocks; optional detail/animation budget | Cap visible work without removing entity simulation; avoid hiding nearby gameplay targets |
| Shadows | Off/low/high; map size; distance in blocks; update budget | Only after terrain shadow path exists; distance bounded by loaded/effective terrain |
| Contact shading | Off/low/high; intensity; effect resolution | Account for existing meshed AO; capability-specific targets |
| Water/reflections | Basic/enhanced; reflections off/environment/screen-space; distance/resolution | Fallback when no valid hit, underwater path, transparent ordering |
| Materials | Texture-detail limit; material-map enable; normal/emissive strength where supported | Downscaling never invents missing detail; asset reload and UV validation |
| Atmosphere | Fog/sky/weather detail; optional volumetric quality later | Visual weather controls must not falsify game weather state |
| Particles | Off/low/high or bounded count; distance | Change rendered emission/work, preserve gameplay events |
| Bloom/exposure | Enable, bounded intensity, exposure | Defined color pipeline and emissive input first; no compulsory full-resolution pass |
| Experimental tracing | Enable; trace distance; samples; bounces; history/noise reduction | Separate experimental group; off by default; capability/device gate |
| Diagnostics | Requested/effective values; backend; internal resolution; timing availability | Read-only actual state and fallback reasons |

Do not equate FOV with distance, or mesher workers with image quality. Do not add a simulation-distance slider to graphics settings as an alias for view distance.

### Render distance versus simulation

Current `src/utils.ts:141` applies `renderDistance` to both the bot's requested server settings and WorldView rendering. `src/mineflayer/plugins/packetsPatcher.ts:43` enforces a minimum outbound distance of 3. Consequently a local render choice of 1–2 does not mean the server sends only 1–2 chunks. The integrated server's `view-distance` default is separate (`src/defaultLocalServerOptions.js:30`); OpenCraft also has its own player-visibility behavior (`src/opencraft/life/plugin.ts:155`).

A future split can distinguish requested server chunk delivery, client rendering, and client retention. Multiplayer simulation remains server-owned. A local-server simulation control would be a separate gameplay/server change with its own validation and tests. Rendering farther requires actual world data; a browser API cannot bypass those limits.

### Resolution arithmetic

For CSS size `W × H`, device ratio `d`, requested cap `c`, scale `s`, and maximum internal pixels `P`:

```text
ratio = min(d, c)
requestedWidth  = W * ratio * s
requestedHeight = H * ratio * s
budgetFactor = min(1, sqrt(P / (requestedWidth * requestedHeight)))
internalWidth  = max(1, floor(requestedWidth  * budgetFactor))
internalHeight = max(1, floor(requestedHeight * budgetFactor))
```

Also enforce both maximum texture dimensions and actual render-target format/sample support before allocation. Tiny viewport handling must still respect those limits. Read capabilities during setup rather than issuing synchronous GPU queries every frame. Scale effect buffers independently where appropriate, and keep the final display/HUD layout independent from internal world pixels.

Automatic quality should initially adjust resolution only, within an explicitly allowed range. Use rolling foreground measurements, hysteresis, a cooldown, and bounded reallocations. Exclude load/warmup/background/context-loss samples. Lowering every slider during ordinary chunk arrival would create oscillation and erase artistic choices; later per-effect adaptation needs separately tested rules. Temperature and battery drain are not portable measurements available to this policy.

## Lifecycle contract

| Change | Required action |
|---|---|
| Existing entity, hand, bobbing, sky, star visibility | Reactive config update; preserve game/network state |
| Shading theme | Packed-cube uniforms update live; legacy terrain needs remeshing or equivalent shader support. Verify mixed-path parity |
| Render/retention distance | Apply on drag end or explicit commit; request/update chunks and release excess resources |
| Smooth/version lighting | Remesh affected terrain where existing mesh data depends on the value |
| Mesher type/worker count | Reuse serialized worker reconfiguration and loaded-chunk reload |
| Resolution/DPR cap | Resize canvas and all dependent targets/history; camera layout remains correct |
| Effect quality/mode | Rebuild only affected passes, compile variants as needed, dispose unused targets |
| Enhanced on/off | Switch complete appearance branch, cancel pending setup work, preserve requested preferences |
| Backend/thread/GPU context options | Serialize backend restart; restore world/player/resources; cleanup old canvas/workers |
| World/dimension switch or teleport | Reset temporal history and invalidate scene-dependent caches |
| Background/resume/orientation | Suspend or limit graphics, ignore hidden timing samples, recheck viewport/capability on resume |
| Context/device loss | Observable recovery state, bounded recreate/reupload, safe fallback, preserved preferences |

Existing worker reconfiguration is in `lib/worldrendererCommon.ts:367` and reload logic at line 422; reuse it. Existing UI wording that implies a full app reload is required for worker policy is broader than the implementation. Reuse `OptionSlider.delayApply` (`src/react/OptionsItems.tsx:231`) and the slider's drag-end support (`src/react/Slider.tsx:190`) for expensive changes. Existing settings rows already use 44px sizing (`AllSettingsEditor.tsx:389`).

### Switching risks found in current code

- `src/optionsGuiScheme.tsx:43` includes **Disable Graphics Rendering**, but the selection lookup at line 50 dereferences the absent backend's ID. Add a regression case before reusing this action.
- `src/appViewerLoad.ts:61` reloads the selected backend only while a world and bot exist. Menu selection currently changes the preference without the same apply behavior.
- `activeRenderer:null` can fall back to the first backend, while an unknown truthy ID suppresses fallback (`appViewerLoad.ts:15`). Define disable, unsupported, and failed initialization separately.
- A potential overlapping-reload path exists: the app calls `resetBackend(true)` then loads the chosen backend, while `AppViewer.resetBackend` also starts reloading its old loader (`graphicsBackend/appViewer.ts:247`). Reproduce and serialize this before promising reliable repeated switching.
- Worker `inWorldRenderingConfig` is marked for synchronization, but the general backend config appears copied at initialization. Verify live frame/background changes on that path rather than assuming both objects synchronize (`graphicsBackendOffThread.ts:52`, `:108`).
- Both backends are listed without applying the existing worker support helper. API support alone does not remove the package's Android warning.
- Three.js owns internal context recovery, but no application-specific handlers were found. Cached custom extension/VAO state needs an end-to-end forced-loss test.

The overlapping reload, worker live-sync behavior, and context restoration are source-derived risks awaiting runtime proof. They were not reproduced by this research.

## Validation and persistence

All settings ingress must reach one small graphics validator/resolver: UI, saved state, defaults/config, query links, imports, console/dev tools, and any permitted server setting. Validate enums, booleans, finite numbers, integer counts, distances, texture/map sizes, bounds, and incompatible combinations. Apply existing locks and policy; do not permit a server to enable costly backends/effects just because a key exists.

Current gaps relevant to this feature:

- `src/optionsStorage.ts:16` splits query values on every colon and parses JSON without recovery. Nested override objects or values containing colons can break parsing.
- `src/appConfig.ts:122` uses truthiness to check query overrides, so false and zero can be mishandled.
- `src/react/AllSettingsEditor.tsx:237` parses numeric edits but does not consistently enforce metadata min/max, finiteness, or lifecycle prompts.
- `src/core/importExport.ts:84` directly assigns imported option objects; `src/customChannels.ts:606` checks setting names without validating their values.
- Initial precedence is defaults → bundled defaults → migrated saved settings → query values (`optionsStorage.ts:86`). Forced policy arrives separately. Preserve deliberate precedence and distinguish presence from truthiness.
- Persistence excludes query/forced/server values and can be frozen (`optionsStorage.ts:116`). Runtime effective values belong outside the saved proxy. Selective and global resets need to respect locks and pending graphics changes consistently.

Extend existing storage, export, and reset rather than adding a parallel settings database. Make migration idempotent and limited to actual old meanings. Add a schema version only where it solves a real migration problem; do not version every UI control independently.

## Minimum acceptance tests

1. Valid and invalid settings from every ingress, including false, zero, NaN/infinity-like values, fractional counts, unknown modes, malformed query JSON, imports, and locked values.
2. Preset → override → reset; capability restriction and recovery preserve the original request.
3. Enhanced on/off repeatedly in menu and world; rapid changes cancel obsolete initialization and dispose resources once.
4. Resolution caps under DPR changes, phone orientation, tiny viewports, and target-format/dimension limits; HUD remains sharp and interactive.
5. Effects/distance changes reach both execution paths; world edits and chunk reloads remain correct.

   Include shading-theme changes across packed cubes and legacy geometry: legacy vertex colors can contain theme-dependent shading baked during meshing. A cube uniform update alone does not prove complete live application.
6. Unsupported WebGPU, failed device/context initialization, and deliberate context/device loss produce a working bounded fallback with an explanation.
7. Rendering-off leaves intended networking/simulation/interface behavior intact; visual entity/weather controls do not falsify game state.
8. Same feature controls and touch usability on physical Android/iOS and desktop, with calibrated effective limits and sustained measurements.

No direct graphics resolver/migration/switching tests were found in the current client. Renderer dependency tests cover some worker synchronization and remeshing, but root Vitest does not automatically run the package's tests. Test the actual integration, not just a settings object assignment.
