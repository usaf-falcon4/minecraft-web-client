# Graphics implementation prerequisites and tooling

Companion to [the research findings](README.md) and [settings proposal](settings-and-lifecycle.md). Proposed work is distinct from currently available commands. Desktop and mobile are equal acceptance targets.

## What to reuse

| Existing component | Evidence | Reuse |
|---|---|---|
| Benchmark world entry | `src/benchmark.ts:22`, `:57` | Fixture loading and camera position; add immutable fixture identity and complete scenario controls |
| World-ready event | `src/index.ts:818` | Separate loading from warmup and steady rendering |
| Benchmark report | `src/benchmark.ts:124`, `src/benchmarkAdapter.ts:39` | Extend data collection after fixing delayed sampling |
| Browser integration | `cypress.config.ts:36`, `cypress/e2e/rendering_performance.spec.ts` | Correctness tests and initial desktop scenario driver |
| Dev telemetry socket | `src/devtools.ts:243`, `scripts/requestData.ts:11` | Local diagnostics; add typed renderer metrics instead of a second server |
| Existing CDP implementation | `scripts/modpipe/commands/capture.ts:39` | Implementation precedent for browser discovery, Node WebSocket, and captures |
| Image processing | Installed `sharp` optional dependency | PNG decoding/differences after checking it is available; no new browser framework needed initially |
| GPU timer overlay | Installed `stats-gl/lib/main.ts:175`, `:189` | Existing extension handling; define one query owner before exporting raw samples |
| Agent configuration sync | `scripts/syncAgentConfigs.ts:54` | Canonical `.agents/` definitions and discovery copies |

The modpipe driver explicitly selects SwiftShader (`capture.ts:84`) for deterministic static-asset evidence. Keep that behavior and its rights rules intact. Whole-game hardware benchmarking needs a separate execution mode/entry point; a modpipe capture is not physical GPU evidence.

## Prerequisites before feature implementation

### Establish durable renderer ownership

Use an owned checkout or published pinned build of `zardoy/minecraft-renderer`; agree how it is connected to this client. Record renderer commit/version, client commit, lockfile hash, and worker/WASM build identity. Rebuild `mesher.js`, `mesherWasm.js`, `threeWorker.js`, and the appropriate WASM output when their sources change. Client-only lint and typecheck do not cover the entire renderer dependency.

The renderer package advertises `unit-test`, `typecheck`, `build:publish`, `build:mesher`, and `build:threeworker` in its installed `package.json:116`. Verify the owned checkout's scripts and generated artifacts before using them. Do not patch installed pnpm files as the implementation workflow.

The published installation is not a complete build checkout: referenced build scripts and Rust sources are absent from its published file set. Obtain the matching source revision and build inputs; installing the npm package alone does not establish a reproducible worker/WASM build.

### Repair benchmark validity

Two concrete code issues precede performance claims:

1. `src/benchmarkAdapter.ts:39` converts keys using `noCase`, while its delayed filter at line 57 compares camelCase strings. The current delayed result is empty.
2. `cypress/e2e/rendering_performance.spec.ts:19` computes its second snapshot after queuing `cy.wait`, rather than inside a subsequent queued callback. Its actual measurement is not delayed by that wait.

Add a small regression test for delayed filtering, and a controlled readiness/sample-order integration check for the browser runner. The benchmark's mutable external fixture URLs, session-wide averages, missing clock/camera-path controls, and lack of raw samples are additional reproducibility gaps. Freeze these before comparing implementations.

`averageRenderTimeMs` wraps CPU-side frame work/submission (`worldRendererThree.ts:1395`, `:1429`). Preserve its meaning and name any new GPU metric separately. Existing `performance.memory` data is browser-specific JS heap; missing values currently becoming zero in the dev stream must become explicitly unavailable.

### Create a comparable scene contract

Prefer project-owned synthetic world content suitable for committing. Pin world seed/data, camera position/yaw/pitch/path, game version, dimensions, time, weather, animation phase, entities, resource hashes, and chunk readiness. Test geometry includes full cubes, stairs/slabs, foliage cutouts, water/glass overlap, block entities, items/hand, entities/skins, far-origin coordinates, and an animated tile.

Use one static/checkpoint mode for raster regression and one motion mode for temporal behavior and responsiveness. Freeze the scenario and comparison rules before recording a baseline. Loading, warmup, steady rendering, and sustained rendering need separate windows. Finish warmup on defined readiness criteria rather than an arbitrary sleep alone; use a maximum timeout.

## One proposed project CLI

Working name: `graphics`. This CLI does not exist yet and is not installed by this research. Repository instructions require approval before adding new CLIs/tools. The initial implementation can use existing TypeScript/tsx, Node WebSocket/crypto/fs, the browser, and installed image tooling.

| Proposed verb | Contract |
|---|---|
| `probe` | Report actual renderer context, supported features/limits, timer availability, and requested/effective backend |
| `run` | One bounded frozen scene, one settings configuration, one device, explicit warmup/sample windows |
| `sweep` | Run a small explicit configuration matrix serially; refuse an unbounded combinatorial run |
| `compare` | Check comparability, compute metric/raster differences, and identify failed acceptance rules |

A probe must distinguish API presence from successful adapter/device/context initialization. Record unavailable/redacted identifiers explicitly. Avoid collecting account/server secrets or packet contents. Debug ports should remain local. A device-export/download route must support Safari and manually launched physical mobile runs without depending on CDP.

### Proposed run outputs

- `manifest.json`: schema/version, commit and dirty status, build/lockfile/fixture/resource hashes, scene controls, requested/effective settings, browser/OS/device, actual backend, CSS viewport/backbuffer/DPR, timing windows, visibility and instrumentation mode.
- `capabilities.json`: actual context attributes, relevant features/limits, timer support, fallback reasons, context/device loss and recovery events.
- `samples.jsonl`: frame intervals and timestamps, CPU update/submission durations, valid GPU queries with frame association, mesher queues/work, draw/triangle/resource counts, interruptions.
- `summary.json`: sample counts, median/p95/p99, dropped/invalid/disjoint counts, and separate loading/steady/sustained windows.
- Fixed checkpoint PNGs, visual differences, `comparison.json`, and optional browser trace. Record image color/output format.
- An independent Markdown review of readability, artifacts, motion, input, and recovery. Pixel differences alone cannot approve an artistic change.

Hash files with existing Node APIs. Never hand-edit produced measurements or approval results to make a pass. Store bulk captures, traces, and private fixtures under an ignored output directory such as `.tmp/graphics-runs/`; keep source-owned synthetic scenarios and test expectations separate. Modpack captures retain their existing stricter locations and rights gates.

### Timing rules

For WebGL, detect [`EXT_disjoint_timer_query_webgl2`](https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query_webgl2/). Collect asynchronously, read only available results in later frames, discard disjoint samples, cap pending queries, and reset ownership/resources after context loss. Unsupported and invalid timings remain distinct from zero milliseconds. The installed overlay already issues queries, so do not start a conflicting collector.

For WebGPU, request optional timestamp support only when available, resolve/read results asynchronously, and record instrumentation limitations. GPU timestamps describe GPU work, while frame delivery also depends on CPU, synchronization, browser scheduling, and other activity. [WebGPU timing guidance](https://webgpufundamentals.org/webgpu/lessons/webgpu-timing.html) specifically cautions against using timestamps alone to establish overall speed. Do not require developer flags or reduced timer privacy for normal users.

Collect screenshots outside the measured timing run when readback changes performance. Do not call synchronous capability queries or readPixels repeatedly in the hot frame loop. [WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices) describes blocking calls and resource-management considerations.

### Comparison rules

Compare matched production builds with matching content, settings except for the declared change, viewport, backend, device, browser version, and instrumentation. Preserve an unmodified classic baseline. Record run order and repeat paired runs to identify variance rather than selecting the fastest result. Set a bounded repeat count in advance.

Report percentile frame time and missed-frame frequency, not only average FPS. A capped 60 FPS scene can hide substantial GPU headroom differences; loading stalls and temporal artifacts need separate criteria. Treat run-to-run differences inside measurement noise as inconclusive. Do not compare a desktop software-rendered CI run with phone hardware and label the ratio an optimization gain.

## Desktop and mobile acceptance

The initial matrix should include a representative integrated-GPU desktop/laptop, a discrete-GPU desktop, a midrange physical Android phone, and a physical iPhone/iPad. Cover Chrome/Edge, Safari, and an available Firefox baseline. Verify actual WebGPU capability on each, and keep WebGL coverage for devices that lack it. Agree minimum supported devices before preset values become release guarantees.

Run portrait/landscape, resize/DPR changes, touch controls, foreground/background/resume, low-power conditions where accessible, resource-pack replacement, world/dimension changes, and forced loss/recovery. Include repeated enhanced-on/off cycles to detect resource leaks and races. Test worker rendering independently; do not enable the current Android-warning path automatically.

Use a proposed sustained run of roughly 10–15 minutes after shorter readiness/steady checks, with duration fixed before comparing candidates. Record early and late frame behavior, charging/power mode, display brightness, and ambient conditions when known. This is a proposed experiment, not proof of thermal stability or direct temperature measurement.

[Android remote debugging](https://developer.chrome.com/docs/devtools/remote-debugging/) can use the current Windows host. [WebKit's device-inspection procedure](https://webkit.org/web-inspector/enabling-web-inspector/) requires access to a Mac for Safari inspection of a connected iOS device. A device can still run/export the browser scenario itself, but Windows-only desktop emulation cannot establish equal physical Safari coverage.

## Skills and agent roles worth creating

Start with one canonical skill, tentatively `graphics-evidence`, after the actual commands exist. Its contents should be the scenario/hash contract, exact commands, metric definitions, query validity, device procedure, evidence locations, comparison refusal rules, and visual acceptance steps. A skill should capture a repeatable working workflow, not promise missing tooling.

Use two roles initially:

- **Graphics feature worker:** owns one bounded feature, specific source files, relevant tests, settings integration, candidate evidence, and a handoff. Cannot approve its own result.
- **Graphics verifier:** independently builds/runs/captures the declared scenario, checks settings/backend parity, compares performance and visuals, and writes the verdict. Does not edit the feature to obtain a passing result.

Finish shared settings/schema/scenario work before parallel feature workers. Shadow, water, and materials often share render-target/depth contracts; separate ownership does not make those contracts independent. Preserve the existing modpack porter/judge lifecycle for modpack jobs.

Canonical additions belong under `.agents/`, then run sync and drift checks. Existing three.js skills are useful reference guides; their version assumptions must be checked against installed r184. The game-visual-debugging/performance skills can later wrap a functioning scenario adapter; no `.game-dev/adapter.json` currently exists, and the external harness does not supply missing game captures or hardware proof.

No new dependency is necessary for the first evidence/settings phase. Before adding any CLI/framework/library, record its name, maintainer, verified maintenance activity, license, version compatibility, and the specific gap existing tools cannot fill; obtain the repository-required approval. Browser DevTools and existing code should be the first tools. Third-party path tracers or capture frameworks remain research references until vetted.

## Proposed implementation sequence

| Stage | Deliverable | Relative scope | Gate before proceeding |
|---|---|---|---|
| 0. Ownership and evidence | Renderer checkout/build workflow; repaired benchmark; frozen small scene; physical-device inventory | Medium | Worker/source identity and valid baseline |
| 1. Graphics controls | Validated requested/effective settings; enhanced switch; presets/custom; resolution cap; lifecycle/recovery | Medium | Classic equivalence and desktop/mobile switching tests |
| 2. Texture and material foundation | Atlas/HD parity, color rules, terrain normals/depth/material contract | Large | All geometry paths, animations, packs, and held items correct |
| 3. WebGPU parity experiment | One scene and block/entity/hand paths on candidate backend | Large | Correctness and measured benefit; choose migration depth |
| 4. Enhanced raster effects | Bounded shadows first, then optional AO/water/bloom one at a time | Large, divisible by effect | Per-effect visual and sustained device budgets |
| 5. Distance and adaptation | Independent visual distances, cautious auto-resolution and preset calibration | Medium–large | No simulation changes or adaptation oscillation |
| 6. Tracing experiment | Bounded voxel or triangle tracing/photo mode | Extra large, optional | Demonstrated device feasibility and explicit product goal |

These are dependency/scope categories, not calendar or agent-token estimates. Stage 3 can occur earlier as a throwaway spike once baseline evidence exists. If it does not justify migration, stages 2/4 can use a scoped WebGL enhancement path. Avoid maintaining two fully independent effect stacks without measured product need.

## Checks available now

The read-only agent configuration drift check passed during this research: **5 skills, 2 agents, 16 generated files**. No game build, unit suite, browser capture, or physical-device performance run was executed for the report.

Normal repository commands include `pnpm tsc`, `pnpm lint`, `pnpm test-unit --run`, `pnpm test-modpipe`, and `pnpm agents:check`. Root Vitest ordinarily covers `src`; root tsc/lint do not establish renderer-package or all-script correctness. Choose checks for each actual change.

If pnpm cannot verify itself online, use the documented direct binaries without bypassing signature checks:

```powershell
.\node_modules\.bin\tsx.cmd scripts/syncAgentConfigs.ts --check
.\node_modules\.bin\vitest.cmd run
.\node_modules\.bin\vitest.cmd run --config scripts/modpipe/vitest.config.ts
.\node_modules\.bin\tsx.cmd scripts/modpipe/cli.ts --help
```

For direct rsbuild startup, put `node_modules/.bin` on PATH as instructed by `AGENTS.md`. PowerShell requires its own environment-variable syntax for scripts written with POSIX assignments. `build-analyze` currently references an absent `build-other-workers` package script; do not treat that compound command as a verified prerequisite.

## Explicitly deferred

No engine replacement, Java shader-pack compatibility layer, full-world path tracer, new asset conversion tool, external framework installation, or production graphics UI was added. These require a chosen implementation design and, for new tools, repository-required vetting. Existing rights restrictions remain in force: source modpack installations are read-only, unresolved assets/renders stay ignored, and renderer research does not authorize redistribution.
