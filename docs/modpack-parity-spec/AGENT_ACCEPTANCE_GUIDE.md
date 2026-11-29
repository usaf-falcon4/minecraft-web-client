# Agent acceptance guide

## Product outcome

A player opens the existing web game locally, creates or opens a supported web world, and plays with both installed collections together. Local play works without internet. Game-level feature controls allow collections to be disabled and restored while preserving their world data. The finished game includes the requested ammo modes and player paint-color preference.

The [accepted design](../superpowers/specs/2026-11-28-offline-modpack-extension-design.md) governs the behavior. The [program plan](../superpowers/plans/2026-11-28-modpack-extension-program.md) gives the phase order and [source handoff](REFERENCE_CAPTURE_HANDOFF.md) records observations and their limitations.

## Before dispatch

- Maintain the [execution ledger](EXECUTION_LEDGER.md) as the current coordination record. Reconcile it with the task, program, component and job records at each phase boundary.
- Record the current branch, commit and working-tree changes. Work in the checkout or an isolated worktree chosen for the assignment, preserve existing changes, and agree on exclusive write ownership before parallel edits.
- Use the current repository and the latest capture handoff to update historical status statements in older plans. Treat their earlier authorization and baseline descriptions as dated records.
- Assign one integrator to own the shared contracts and requirement ledger. Give each worker a bounded packet and have an independent reviewer check it. The project porter and verifier definitions cover static asset jobs. Reference capture, gameplay, physics and release acceptance need separately scoped workers and evidence.
- Establish the baseline test results and select named devices, workloads and provisional budgets before performance comparisons. The [performance plan](DEPENDENCIES_AND_PERFORMANCE.md) provides proposed targets that still need measurement.
- Keep the three source-to-web pilots and the Create server export open until their reference and replay evidence exists. The existing ForgeMultipart asset job establishes only its recorded static scope.
- Resolve paint-stain lifetime and cleanup before closing paintball acceptance. The proposed normal default and unchanged gameplay effects are recorded in the design and should remain visible as decisions.
- During execution, use the project modpack skills for extraction and independent asset review. Use the available Three.js animation, loader, texture and performance skills where they apply to the work. A skill or a viewer capture does not itself establish gameplay parity.

## What constitutes completion

The release candidate has a recorded build digest, source reference revisions, feature configuration, target devices and browser versions. Its acceptance report identifies the requirement IDs, test results, evidence artifacts and reviewer for each applicable item below.

| Area | Evidence needed to close it |
|---|---|
| Reference coverage | Reconcile every indexed component, dependency occurrence and relevant input with initialized registries, effective configuration and runtime discoveries. Give every required object, variant, state, recipe, animation and active integration a stable requirement ID. Retain any unknown as open. |
| Assets and presentation | Compare textures, models, colors, skins, sound, UI and animation with the pinned reference at the relevant views and states. Check moving parts, held items, attachments and effects in the running game. Record source and conversion digests and reuse permission evidence. |
| Behavior and progression | Test acquisition, use, outputs, costs, timing, configuration and failure cases against independent source observations. Walk fresh Survival routes through required milestones in each collection and through the combined world. Preserve distinct conflicting recipes and make each required output reachable. |
| State and worlds | Save, close and reopen players, inventories, entities, machines, dimensions, jobs and unknown payloads. Test a supported existing web-world copy, interrupted writes, export/import and recovery. Verify disable, restart and re-enable without lost state or duplicate output. |
| Offline and multiplayer | Start the production distribution in a clean profile with internet unavailable and required local services available. Load unused features and assets, save and reopen. Join compatible LAN peers without internet, reject incompatible gameplay definitions before mutation, and verify authoritative actions and applicable voice features. |
| Combined integrations | Exercise the actual endpoints together, including moving storage and machinery, vehicle passengers and weapons, redstone and sided machines, shared resources, equipment and world progression. Record the two original endpoint observations and the independently specified combined rule. |
| Extension and capacity | An independent implementer adds a synthetic extension through the documented public interfaces. Run the named device workloads, lifecycle cycles, recovery cases and the planned eight-hour mixed-world soak. Retain frame/tick latency, resource usage and correctness evidence. |
| Release reconciliation | All applicable required IDs, program obligations and scenarios have passing current-candidate evidence. Resolve each previously indexed ID through an evidenced successor or disposition. Record remaining limitations and rights for the actual delivery. Independent review covers state, physics, conservation and networking. |

The [functional review](../superpowers/plans/2026-11-28-functional-review.md) supplies sixteen mandatory player and host scenarios. The [program map](../superpowers/plans/2026-11-28-program-task-map.json) assigns all 135 work packages and the [component index](../superpowers/plans/2026-11-28-component-dispatch-index.json) preserves 163 component dossiers. These inventories are starting denominators. New runtime discoveries add requirements.

## Evidence status and handoff

For each requirement and each applicable axis, record one of **not run**, **blocked**, **failed** or **passed**. A pass names the exact candidate and configuration, reference fixture, input, expected and actual output, command or interaction, raw artifact digest, platform and reviewer. A source capture and a web replay are separate artifacts. A blocked or missing reference remains open. An inactive source component needs a cited reason and activation conditions, and a required unavailable feature remains a release blocker.

Each bounded assignment names its requirement IDs, source and configuration digests, inputs, exclusive files, prerequisite services, expected result, negative case and evidence destination. Its handoff reports changed files, observed results, commands, failures, remaining unknowns and any proposed interface change. The integrator serializes shared registry, save and protocol changes. A second agent independently reviews critical state, physics and multiplayer outcomes.

## First source-to-web pilots

These packets establish a repeatable method. They start as open and do not claim the reference details are already known.

1. **Raccoon entity, R2/S7/A3.** Record the installed entity ID, assets and configuration. In a disposable seeded world, observe ordinary movement and a relevant food or water interaction across repeated trials. Capture state, timing, pose and sound. Include an interaction with the prerequisite absent, then save and reopen. Implement and replay the same inputs in the web game. Retain random seeds or distributions and compare outcomes using a predeclared method.
2. **Mechanical Press, R2/S1/S2/C3.** Capture the effective iron-pressing recipe, actual input and output counts, rotation/speed, tick order and visual cycle. Test an accepted ingot and a rejected input, depot and belt, interrupted power, full output and save/reopen. Replay these in the web game and compare state transitions and inventory totals.
3. **Ship, R2/S3/C4.** Capture a fixed hull, mass, starting pose and inputs. Repeat floating, movement, contact and a passenger interaction while recording available tick/substep timestamps, transforms, velocities and collisions. Measure variation across source runs before setting tolerances. Replay with the same setup and test moving storage and save/reopen.

Each pilot closes only after an independent reviewer reproduces the source result, verifies the web result and links both evidence sets. A pilot can reveal additional requirements for its family.

## Ammo mode checks

For each supported ammo-firing item, run a controlled hit and miss in `none`, `normal` and `paintball`. Compare ammunition consumed, hit location and target effect. Verify the visual treatment in first and third person. In paintball mode confirm projectile, splat and stain share one color, consecutive multicolor shots differ, and a fixed player color survives an offline restart. Check block and moving-entity targets and a second LAN observer. Verify behavior when opening a save that predates the setting. Stain lifetime remains a design decision to record before that acceptance test is finalized.

## Freeze and review

At each phase boundary, compare the current requirement IDs and dependencies with the prior snapshot by identity, not just totals. Review changes to selected source versions, behavior mappings and acceptance tolerances. The final reviewer checks the real production build and retained evidence rather than marking a parent task complete from a sample or from a static asset export.
