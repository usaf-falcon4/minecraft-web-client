# Minecraft modpack extension project plan

Status: design accepted; detailed planning delivered. Updated November 28, 2026. Work mode: research and planning only.

The [Superpowers offline extension design](../superpowers/specs/2026-11-28-offline-modpack-extension-design.md) carries the accepted product architecture. All eight visual-review choices were agreed to; game implementation remains unauthorized. The [detailed program/subsystem plans](../superpowers/plans/2026-11-28-modpack-extension-program.md) now specify future work.

Repository: `C:\Users\parke\Documents\github\minecraft-web-client`. Canonical research and planning directory: `docs/modpack-parity-spec`. Source baseline: `4f5243c245c96aac44bbe147c61a4ea5612338f9` (reviewed on the then-default branch `next`, now `main`).

## Objective

Extend the current web Minecraft client to reproduce the two installed modpack experiences, with all required content, skins/colors, motion, mechanics, persistence, multiplayer and modular loading. Preserve future extensibility through versioned services and packages. Keep exact gameplay/visual/asset/server/save/service claims separate and supported by reference evidence.

## Present position

The installed-file inventory covers 163 physical components and 108,043 non-class resource records. It also covers 233 recursive JAR nodes and 155 launcher project/file reference rows. This is static scope discovery, not completed runtime reverse engineering.

The attached repository already supplies the browser client, controls/UI, JavaScript mod storage, server-plugin entry points, renderer/asset hooks, some animation playback, worker meshing and benchmark infrastructure. The new source audit identifies significant local container, registry, dimension/save, lifecycle and moving-geometry gaps. No implementation, game run, build or benchmark has started. [Current-state assessment](CURRENT_STATE_AND_EXTENSION_PLAN.md).

## Scope and release tracks

The user confirmed one expanded game: Voltz and Create Guns and Boats content works together in the same world, added to the existing app with the same launch/play flow. All required local gameplay and assets work without internet. Game-level checkboxes select feature sets. The two original installations remain version-pinned research references, not mandatory separate products; combined operation is a required acceptance track.

Required claim tracks are applicable gameplay, appearance/motion, original asset rights/distribution, native saves, feature lifecycle, combined operation and device/capacity performance. Original Java-save interchange and original Forge-server interoperability are separate future extension tracks, not user-requested prerequisites. Network-dependent source functions need explicit local behavior or separately recorded interoperability gaps.

## Accepted design approach

Retain the current browser shell and minecraft-renderer integration. Extend Client Mods and resource/channel plumbing instead of building parallel entry points. Add versioned native content, authority, persistence and ownership services. Test and extend the current local host; replace an internal component only when a bounded feasibility result justifies it. No hosted gameplay authority or separate Forge/companion launch is an acceptable substitute for the required offline app.

Use the existing renderer's eligible glTF/OBJ/Bedrock geometry and procedural animation hooks. Add source-format conversion, state/event timing, worker-safe extension registration and moving-body rendering where absent. Preserve geometry/collision/authority distinctions. [Animation and specialist plan](ANIMATION_AND_AGENT_PLAN.md).

## Decisions to close before broad implementation

- Checkbox grouping, both-on defaults, dormant retention and checkpoint/reload behavior are accepted. Their implementation and verification remains future work.
- Support for new worlds and safe-copy migration of existing native web-game worlds is accepted. The actual evidenced host/version matrix is a foundation deliverable, not assumed from the version menu.
- Source-version baselines, active configs, generated objects, quests and combined-game mappings need runtime reference reconciliation.
- Which original assets/services/cosmetics are obtainable and distributable, and where an alternative would be a declared difference.
- Which native physics/Lua/serialization approach passes reference and capacity fixtures.
- Which named devices/workloads define support. Proposed performance budgets need measured baselines.

Offline play, current launch flow and combined content are settled requirements. Accepted defaults are recorded in the design; evidence-gated technical decisions are assigned in the detailed plans. Nothing here starts implementation.

## First deliverable after design and execution authorization

Build one verified extension slice before full content production: a persistent authoritative container, then one reference-confirmed powered processor with item/resource transfer, UI, motion/events, save/reload, two clients and checkpoint/disable/reactivation. Validate unknown-data retention and dimension ownership with isolated reference fixtures. In parallel, use short independent physics, Lua and animation experiments.

The slice must produce a traceable reference fixture, source/compiled identity, implementation diff, relevant passing tests, runtime capture and resource/performance report. A model-only demonstration or a mocked window cannot pass this gate.

## Program phases

1. Freeze reference identities, audit current capabilities and resolve scope.
2. Prove difficult capabilities and the end-to-end slice.
3. Establish package, registry, authority, save and lifecycle contracts.
4. Extend existing tooling and animation/measurement infrastructure.
5. Complete shared vanilla/container/world/network primitives.
6. Deliver Voltz industry and storage.
7. Deliver Voltz combat and vehicles.
8. Deliver Voltz space, programmable systems and experience.
9. Deliver Create core and industry add-ons.
10. Deliver Create physics, transport and artillery.
11. Deliver food, farming and XP systems.
12. Deliver worlds, structures, creatures, building and possessions.
13. Deliver equipment, presentation and attainable services.
14. Close all active integrations.
15. Validate correctness-preserving performance, recovery and sustained use.
16. Validate releases, migrations and a fresh independent extension.

The [execution backlog](EXECUTION_BACKLOG.md) has 135 program tasks/work packages and nine closure steps per component. These are program decomposition, not 1,467 fully specified leaf tickets. Exact file/interface/test-level plans follow approved subsystem specs and runtime discovery. Performance checks and independent ready branches run throughout rather than waiting for their numbered phase.

## Ownership and short-lived specialists

One integrator owns shared contracts, authoritative IDs, save schemas, protocol boundaries and acceptance. Up to three specialists may run disjoint bounded assignments with exact inputs, owned outputs, checkpoints and a compact handoff. Use independent review for critical physics, saves, conservation and multiplayer. Do not parallelize conflicting edits to shared contracts or ask one agent to implement a whole mod without a frozen interface.

Research/reference packets, dependency consumer traces, one animation family, a homogeneous asset batch, one adapter or one regression fixture are good short assignments. Larger capabilities need several coherent checkpoints; timeboxes do not turn incomplete work into accepted work.

## Confidence and completion

We have strong existing browser/rendering foundations and a plausible route to substantial faithful gameplay. Native local persistence and gameplay need more work than the first inventory alone revealed. Full parity across exact physics, original services/servers/saves and mobile visuals remains unproven. [Confidence and gates](CONFIDENCE_AND_GATES.md) records the conditional assessment.

Completion requires every claimed dimension's runtime-confirmed requirements and integrations to pass; no unknown, failed or blocked entry can count as passing. File counts, task counts, agent output and attractive animation do not establish parity. No date or total effort estimate is reliable before reference and capability gates close.

## Planning workflow and future references

Use brainstorming to settle the architectural choices, write a reviewed subsystem design/spec, then write an exact implementation plan with files/interfaces/checks. Only after execution is requested should implementation and task review begin. Superpowers is suitable for this discipline, applied to one testable subsystem at a time. It does not replace domain research or grant a readiness pass. [Workflow assessment](SUPERPOWERS_WORKFLOW.md).

Superpowers 7.0.1 is installed. Brainstorming has incorporated the user's offline, same-app, combined-world and feature-checkbox requirements into a written design with a fresh builder check. All eight design decisions were accepted. The writing-plans workflow produced seven subsystem plans and 42 tasks with explicit files/interfaces/checks and all-source mappings. Runtime-specific object plans require their discovery gates. Game implementation has not started.

Future reference starts with [version-specific mod links](REFERENCE_CATALOG.md), [repository source anchors](SOURCE_REFERENCES.md), [original findings](RESEARCH_FINDINGS.md) and the evidence JSON ledgers. Each reference retains its date, version/file/digest and observed/inferred/unverified status. Keep this directory canonical; the ZIP is a generated convenience copy.
