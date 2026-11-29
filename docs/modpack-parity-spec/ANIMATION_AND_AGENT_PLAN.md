# Minecraft animation and subagent execution plan

## Animation workstreams

The game needs a runtime animation system tied to gameplay state. Optional videos and explainers are a separate authoring workflow. Remotion skills can create those media artifacts; they do not implement gun reload semantics, mob AI, moving-ship physics or multiplayer event timing.

The current Three.js AnimationMixer API provides clip playback, time sampling and action/root cleanup. It is a candidate building block for eligible rigged models, subject to the target renderer/version and actual source formats. It does not by itself reproduce source state machines. Blockbench provides rig/keyframe and UV/model authoring tools; verify its exports through the actual renderer. [Three.js AnimationMixer](https://threejs.org/docs/pages/AnimationMixer.html), [Blockbench](https://blockbench.net/).

### Runtime motion coverage

Inventory these families during reference capture:

- Player locomotion, hands, aim, reload, recoil, melee, consumption, tools, powersuit movement, equipment effects and camera poses.
- Mob locomotion, idle/attack/hurt/death, swimming/flying, interactions and blends; include Java-generated animation.
- Machinery rotation, pistons, belts, processing cycles, valves, gauges, fluids and opening/closing mechanisms.
- Vehicle rotors, tracks/wheels, turrets, control surfaces, propulsion, damage states and mounted weapon actions.
- Moving structures, constraints, passenger seating, local/world transforms and attached equipment/cameras.
- Shader/material/UV animation, particles, lights, sound markers and GUI feedback.
- Reference instructional content such as Create Ponder scenes. If a reference scene is interactive/stateful, recreating it as a video alone is insufficient.

For each object record source rig/bones/pivots, transform conventions/units, clips or procedural formulas, state graph, transition/interrupt rules, loop seams, attachment points, first/third-person poses, tint/material changes, sound/particle/event markers, configuration and authoritative trigger. Record reference evidence and source digest before authoring candidate motion.

### Runtime animation contract

P02-01 and P03-04 must establish stable controller/clip/state IDs, profile-qualified ownership, supported formats, coordinate spaces, binding maps, event IDs, blend/interpolation rules, serialization and cleanup. Preserve separate render and authoritative clocks. A smooth pose must not advance ammunition consumption, reload completion, hit timing or machine output.

Replicate authoritative state/event IDs; render interpolated motion from those inputs. Handle repeated/late packets without duplicate sounds, particles or resource use. Rejoining samples the correct current state rather than replaying all historical one-shot effects. Pausing, backgrounding and reduced visual motion must preserve gameplay outcomes.

Use procedural shared phase for compatible shafts/rotors and keyframed rigs where appropriate. Do not create one React update or unbounded allocation stream per moving part. Cull cosmetic evaluation safely, then reconstruct the correct pose on visibility return; required gameplay events continue under authoritative scheduling. Resource disposal includes actions/controllers, bindings, clips where unshared, listeners, emitters and GPU ownership.

### Animation delivery tasks

1. During P00-04 through P00-07, enumerate motion and event states per object, including code-generated states.
2. During Stage 1, define then test one gun aim/reload interruption, one mob blend/attack, one machine movement, one rotor/turret and one seated passenger on a moving body. Split these into separate fixtures and reports.
3. During Stage 2, freeze the ownership, time/event and transform contracts before parallel authoring.
4. During Stage 3, add source conversion, rig inspection, timeline/event view and deterministic sampling to the asset tester using the real runtime.
5. During Stage 4, provide shared skeletal/procedural evaluation, attachments, pose composition and per-object state transitions.
6. During content stages, dispatch batches sharing one format/rig/state family. Complete per-ID reference comparisons before growing the batch.
7. During Stage 13, verify equipment/skin composition, moving coordinates, mounted weapons, cameras/passengers and first/third-person consistency together.
8. Throughout Stage 14, compare motion correctness while measuring CPU/GC, bones/instances, draw calls, texture residency and event bursts.

### Animation acceptance

Sample entry, transition, contact/fire, exit, interrupted and loop-seam states. Compare transform landmarks, silhouette, UV/alpha, attachments and event timing under the same reference setup. Test repeated input, invalid/cancelled actions, simultaneous layers, pause/resume, save/rejoin, late join and module removal.

Test multiple render rates and induced long frames while requiring unchanged authoritative results. Include left/right hands, slim/classic skins, legacy skins, armor/accessories, seated players, ship-local/world space and camera-relative poses. Offscreen evaluation must not stop damage, consumption, processing or other required events. A polished video or an editor preview is not runtime evidence.

## Available skills and their roles

These are future workflow routes, not installations or media-generation tasks started by this plan. Load the relevant skill when its actual production task begins and follow its tool/version/authorization requirements.

**game-asset-production** helps inspect, normalize, validate and package eligible model/texture assets. Use it when that local production pipeline is chosen; paid provider work and admission have separate boundaries. **game-asset-vendoring** handles verified canonical-package admission and receipts when such packages are actually imported. It does not make source rights or rendering parity automatic.

**game-visual-debugging** supports deterministic captures, semantic attachments and raster comparisons when a suitable adapter exists. It is useful for difficult animation/material/coordinate failures. **game-performance-optimization** supports bounded measurement-driven improvements after a reproducible baseline exists. Neither skill replaces gameplay conformance.

**impeccable** is applicable to future package-manager, settings, tester and onboarding UI work. Use it for hierarchy, controls, accessibility, responsive behavior and appropriate UI motion. Do not use UI easing as the clock for an authoritative game action.

**walkthrough-artifacts** describes evidence from successfully tested features. Its instructions are cloud-oriented; verify local capture/upload support before promising the same tools. Preserve actual in-engine reference/candidate footage and test manifests. Clearly distinguish raw evidence from edited presentation, and keep failure traces available for internal diagnosis.

**remotion-best-practices, remotion-create, remotion-markup, remotion-interactivity, remotion-studio and remotion-render** route optional video compositions, deterministic timing, editable previews and requested exports. Use them for explanations or presentation of real captures. Keep their authoring dependencies outside the production game bundle. Review current API/version and licensing at that future task. [Remotion documentation](https://www.remotion.dev/docs/).

**animated-infographic** can explain power/recipe/dependency flows. **presentation-video** can turn the phased plan or onboarding instructions into an optional narrated presentation. **caption-animation** can add synchronized captions to narrated demonstrations; accessible static/sidecar captions may also be appropriate.

**chart-animation** is useful only when we have measured performance or coverage data to present. **lower-thirds** can label the mod/object/version in optional edited demonstrations. **countdown-video** has little relevance to parity; an actual game countdown must use authoritative time. These media tasks remain optional and off the critical path.

Do not create an infographic/video merely because a skill exists. Do not place Remotion in the game runtime to satisfy an animation requirement. Optional explanatory media cannot be reported as proof of implemented gameplay.

## Short-lived task policy

Keep one persistent integrator responsible for the full objective. Spawn a specialist for one bounded result, collect its handoff, review it and release the slot. Use at most three simultaneous specialists with the current four-slot capacity. Rotate a freed slot to independent verification before accepting critical changes.

Useful packet sizes are one dependency closure, one overlap/config family, one animation dossier, one reference fixture, one schema/adapter change, one measured optimization or a small homogeneous asset batch. Start with 10-25 compatible assets for inspection and 1-5 animation clips/state families; adjust batch size from measured complexity and throughput. A simple static texture and a vehicle rig are not equivalent units.

Target 20-60 minutes for read-only analysis, 45-90 minutes for detailed specification/review and 45-120 minutes for an implementation checkpoint. A larger experiment or adapter may span several checkpoints or one to two engineering days. Split it into coherent outputs before dispatch. These are planning sizes, not guaranteed estimates or a reason to stop with an unfinished objective.

At the checkpoint, return accepted work, partial evidence or a precise blocker. Do not invent missing behavior, expand scope or silently relax a tolerance to finish within the timebox. Continue unrelated ready work while a blocked architectural branch awaits a decision.

## Specialist lanes and ownership

**Reference/dependency analyst:** read-only source/profile slice or exclusively assigned evidence file. Output selected versions, consumed APIs, active conditions, differences and source-linked requirements. Parallelize by component or independent configuration family.

**Asset/animation specialist:** exclusively assigned source/derived asset namespace, rig family, clip family or format adapter. Output provenance, editable sources, conversion settings, per-ID validation, animation/event bindings and actual-renderer evidence.

**Gameplay specialist:** one independently owned module or adapter behind a frozen interface. Output authoritative behavior, focused conformance, state schema and lifecycle handling. Coordinate required endpoints with the integrator before coding.

**Verification reviewer:** read implementation and reference evidence independently, then return ordered defects or acceptance. Use different authors for critical physics, conservation, migration and multiplayer reviews. An agent saying its assignment is finished is not an acceptance result.

The integrator owns shared package/registry/service contracts, save schemas/migrations, common protocol definitions, global entry points, dependency locks and final integration. Do not assign parallel writers to these shared contracts. Workers may propose changes through a documented request while their disjoint work continues.

## Example bounded assignments

- Resolve CGM/Alloyed pistol override precedence and produce one effective-data record plus uncertainty, without touching the game.
- Trace bundled Ritchie's Projectile Library and classify required ballistic contracts versus unused helper APIs.
- Classify one saved world's Create-related serverconfig files without merging other worlds or reading personal data.
- Specify one weapon reload state machine, interruption points, clip/event markers and first/third-person views.
- Inspect a homogeneous set of MCHeli rotor pivots/attachments and report per-ID defects/conversion needs.
- Convert one approved decorative-model batch through a frozen loader contract, then have another agent inspect its output.
- Implement one isolated accessory effect with equip/unequip/death/reconnect fixtures and explicit file ownership.
- Author one deterministic passenger/raycast regression fixture for the chosen transform service.
- Analyze one already-captured factory benchmark and propose one bounded optimization with unchanged-output checks.
- Independently review one module's save/disable/reactivate flow and resource ownership.

These examples are future execution opportunities. The two agents used during this planning update performed independent read-only confidence and animation/delegation reviews only.

## Required dispatch and handoff contract

Every assignment includes task and requirement IDs; exact source/reference digests; confirmed prerequisites; owned files/assets or explicit read-only scope; output location/schema; public interface version; acceptance fixtures/budgets; exclusions; checkpoint; stop/escalation conditions; and the instruction that other people/agents share the workspace and their edits must be preserved.

Each handoff reports changed files or inspected sources, exact covered IDs, decisions/assumptions, checks run and results, evidence paths, known gaps, compatibility changes and proposed next integration step. Keep reports compact and link artifacts rather than copying entire inventories into every agent context.

The integrator checks ownership, diffs/provenance, interfaces, relevant tests and reviewer findings before acceptance. Serialize shared migrations and integration commits; parallelize independent research, content batches and isolated fixtures. No implementation, asset import, paid generation, deployment or game execution is authorized by this planning update.

## Research supplement (2026-11-28)

See [animation, assets and weather parity](../graphics-research/animation-weather-parity.md) (repository only, not included in the research package) for verified coverage, version-specific sources, reference fixtures and the proposed delivery sequence.
