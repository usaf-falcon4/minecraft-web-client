# World ecology and procedural generation: extension project program

> **START:** [Project order](../PROJECT-ORDER.md) → [research/proposed architecture](../specs/2026-11-28-world-ecology-and-generation-research.md) → [prepare workbench](../../../.agents/skills/prepare-new-workbench/SKILL.md). Research-stage planning only; individual implementation plans follow source/capability gates and separate authorization.

**Goal:** make mod entities/features belong to coherent generated environments, with explicit behavior, occurrence, spatial constraints and separate underground/Nether delivery projects.

**Architecture:** owned world-policy definitions and common habitat/dimension queries extend the current generator, authoritative host and lifecycle contracts. Workers plan terrain; the host commits and runs populations/behavior. Underground is part of the Overworld; Nether is a separate dimension provider.

## Program invariants

- Preserve existing P1/P2/P3 priority and ship small working slices. Do not make every creature wait for a complete river/Nether overhaul.
- No product implementation, asset export, dependency addition or push is authorized by this document.
- Source-parity and curated generation are separately labeled profiles; 1.7.10/1.19.2/newer generator formats never silently share assumed rules.
- Modpipe owns source bytes. Runtime behavior requires independent pinned reference evidence; missing Java rules remain unknown.
- New terrain follows its recorded seed/version/rule digest; old chunks/player edits are not regenerated on toggle/config changes.
- Hard spatial denies precede density weights; generation, spawn, movement and player-edit operations have separate policies.
- Two active independent projects maximum; one owner for shared registry, schemas, saves, generator interfaces and policy revision rules.
- Existing shared-simulation S7 owns `worldGeneration.ts`, `creatureScheduler.ts`, `runWorldFixture`, `generationPolicy` and their consumers/tests. W0–W4 refine this contract through adapters/providers, never competing generation/population authorities. Before dispatch, record the S7 owner, provider write sets and preserved contract version; serialize any interface change and verify all consumers, including `rewriteExisting: false`.
- Each project gets dedicated orchestrator/milestone/task branches, state/review evidence and its own accepted-project minor checkpoint; partial batches are reported accurately.

## W0 — World-policy registry and geofences

**Ownership:** future `src/parity/worldPolicy/`, shared serializable contracts, reference catalogs and narrow host/generator adapters. Existing P1 registry/saves remain owned prerequisites rather than duplicate implementations.

**Consumes:** content/module IDs, reference/config digests, current world/dimension revision and authoritative commit service. **Produces:** validated owned definitions; `evaluatePolicy(context, operation, footprint)` with allow/deny/reasons; versioned habitat queries; generation-profile identity and reservation/commit preconditions. These are planned interfaces, not existing exports.

Milestones:

- W0-A: inventory every applicable entity/feature family and required capability; capture habitat/spawn/behavior facts from pinned references, with unknowns explicit. Define typed definition schemas, module ownership, dependency resolution and conflict rules.
- W0-B: implement a bounded spatial index, dimension/vertical filters, hard deny/allow/reservation semantics and whole-footprint evaluation. Write failing synthetic tests first for nested/overlapping fences, equal-priority conflicts, negative coordinates and stale policy revisions.
- W0-C: connect one real reference-confirmed tree/creature or feature to a served world and an inspector showing eligibility/rejection reasons. Demonstrate preservation of protected player edits, save/reload, deterministic disposal and module disable/re-enable.

**Exit:** independently accepted contracts and visible slice; no claim that all source rules are captured. Freeze interfaces before W1/W2 parallel work. No generic scripting language, LLM rule execution or new framework without demonstrated need and vetting.

## W1 — Surface geography, rivers and feature placement

**Ownership:** future `src/parity/worldgen/surface/` and reviewed adapter changes to the existing generator/worker path. Do not modify installed `node_modules` as a deliverable.

**Consumes:** W0 policies/profile identity, current generator outputs and terrain/dimension storage. **Produces:** deterministic macro-region geography/drainage contracts, bounded chunk placement plans, tree/vegetation/resource reservations and terrain/water habitat queries.

Milestones:

- W1-A: prove what current noise/datapack features support each source profile. Select the smallest improvement actually needed; retain compatible existing behavior. Record coherent seed/version policy and macro-boundary ownership before implementation.
- W1-B: validate a bounded drainage/shore/biome planning prototype against river continuity, depressions/outlets and chunk/macro edge cases. Freeze acceptance fixtures before choosing between terrain-led versus constrained drainage-led methods; do not call noise-only water stripes realistic rivers.
- W1-C: add one bounded biome/feature batch with whole-footprint protection, spacing and stable per-feature random streams. Test request/worker order independence, save/restart and old/new terrain transitions through actual gameplay.

**Visible exit:** a navigable river/shore region with appropriate trees/features across chunk seams, plus count-by-status evidence. Performance and Java parity remain separate measured axes.

## W2 — Entity catalog, habitat and runtime population

**Ownership:** future `src/parity/ecology/`, entity behavior adapters and content-provider bindings. Shared HP/combat/movement authorities are consumed, not reimplemented per mod.

**Consumes:** W0 habitat/policy registry, registered entity capabilities, authoritative simulation clock and simulation-active regions. **Produces:** captured spawn definitions, bounded host spawn scheduling/capacity accounting, per-species persistence and telemetry, behavior-provider bindings and explainable spawn rejections.

Milestones:

- W2-A: freeze a homogeneous creature cohort and its denominator. For each, enumerate model/skin, sounds, movement, HP/stats, damage, interactions/drops, habitat, spawn reason/weights/rates/groups/caps/despawn and integrations. Unsupported behavior blocks that axis.
- W2-B: test weighted eligibility independently from attempt rate and population caps; reserve group capacity atomically. Cover protected/wrong dimension, light/substrate/fluid safety, persistent/tamed populations, unloaded regions, replay/rejoin and two-client authority. Actual numeric values come from reference captures.
- W2-C: integrate behavior and present a playable cohort with live spawn/rejection statistics. Compare observed occurrence over declared area/time/player conditions using frozen statistical methods. Demonstrate save/reload, lifecycle and performance limits.

**Visible exit:** animals/creatures actually found in the intended habitats, making appropriate sounds, moving/interacting and using authoritative applicable HP/stats. A model viewer or static spawn command alone does not satisfy ecology/behavior acceptance.

## W3 — Overworld underground and caves

**Ownership:** future `src/parity/worldgen/underground/` and underground content adapters, sharing W1 terrain/fluid interfaces and W2 population services.

**Consumes:** W0 policy/footprints; proved density/carver/aquifer capabilities; world storage; relevant W2 behaviors. **Produces:** versioned underground strata/cave/aquifer/ore/habitat definitions within the existing Overworld dimension, plus safe entrances and content placements.

Milestones:

- W3-A: pin source-specific depth ranges, cave/strata/resource/underground-biome and fluid rules. Establish which generator features need an adapter versus reuse. Distinguish curated improvements from original behavior.
- W3-B: test continuous 3D density/carve/fluid planning with bounded neighbor dependencies, no chunk-edge cutoffs or accidental protected-build carving, consistent water/lava boundaries and correct exposed/buried resources.
- W3-C: deliver one walkable surface-to-underground slice with real applicable sounds/hazards/resources/creatures, HP/damage behavior, lighting and authoritative save/rejoin. Exercise changing module configuration without erasing existing caves or inventories.

**Visible exit:** enter a cave from the surface, explore coherent strata/fluid/content and return; no new “underworld dimension,” portal or invented separate-world save is introduced.

## W4 — Nether dimension extension

**Ownership:** future `src/parity/dimensions/nether/` and content adapters; use P1 dimension/provider lifecycle and shared world-policy/ecology services.

**Consumes:** W0; proven multi-dimension save/access/return; relevant terrain/fluid and entity providers. W3's full content need not finish if the required shared capabilities are already independently accepted.

Milestones:

- W4-A: freeze separate legacy/modern Nether profiles and denominators: terrain/environment, biomes, resources, structures, entities, travel rules and configuration overrides. Verify actual source dimension constants and integration rules.
- W4-B: implement/validate the dimension provider's storage, generator identity, boundary/portal-arrival safety and environmental rules. Cover concurrent players, replayed portal requests, unavailable/disabled dimension, crash recovery and safe return; do not assume source coordinate ratios or heights without evidence.
- W4-C: deliver one Nether exploration/content slice with correct terrain/fluid/light/environment, creatures and applicable damage/stats. Save/rejoin across both dimensions and disable/re-enable without loss; expand through accepted batches only afterward.

**Visible exit:** safe travel into a persisted, distinct Nether environment with reference-confirmed features. A red-tinted Overworld or unsaved generated region does not pass.

## Integration and reviews

Read each task's reference/capability packet before dispatch. Use short-lived dedicated workers and focused change review, isolated milestone acceptance, whole-project + independent Codex review, critique/adversarial reconciliation and final exact-head agreement under WORKBENCH-WORKFLOW. No passing statistical/visual fixture substitutes for data integrity or rights closure.

First parallel pair after W0: W1 surface generation and W2 entity/population work, with shared host/registry changes serialized. A ready underground or Nether feasibility investigation may replace a blocked track, but active-project count stays bounded and blockers remain visible.

Update the roadmap progress card with selected → converted → registered → accepted-in-game counts and applicable habitat/behavior/persistence/multiplayer/performance evidence. Accepting 20 appearances is not accepting 20 complete creatures. Each full extension project receives its minor checkpoint only after its declared scope passes; batches may use patch releases under existing policy.

## Next decisions before detailed execution plans

1. Choose the first source profile and real creature/feature cohort from pinned inventories; freeze values from references rather than the newer general docs.
2. Confirm current generator capability boundaries and choose source-parity versus curated geography for each world profile.
3. Approve concrete fence operations and player protection defaults; avoid conflating terrain policy with movement/access permission.
4. Freeze shared service/query contracts, statistical acceptance and performance workloads through bounded probes once implementation is separately authorized.

> **END / NEXT:** documentation discussion first; prepare W0 only after implementation authorization. Then continue ready W1/W2 batches and independently scoped W3/W4 projects, preserving the original P1/P2/P3 priority and all existing world progress. No code, dependencies, assets or actual rule catalogs are generated by this program.
