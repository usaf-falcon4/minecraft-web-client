<!-- project-order:start -->
> **PROJECT HANDOFF — P1/P2 — Shared foundations and content support**
> Read [PROJECT-ORDER](../PROJECT-ORDER.md) first: prioritize playable P1/P2/P3 progress, use at most two independent project branches, and preserve this document's prerequisites. This is navigation, not implementation authorization.
<!-- project-order:end -->

# Shared Simulation Capability Gates Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prove resources, kinetics, moving bodies, computers and combat before mass content.

**Architecture:** Run bounded probes against sealed references, then expose accepted behavior through local authoritative services. No browser backend or hosted fallback is assumed valid.

**Tech Stack:** Existing TypeScript/React, BrowserFS, Flying Squid adapter, minecraft-renderer, workers and Vitest/Cypress. Physics/Lua candidates require explicit capability selection.

**Spec:** [Accepted design](../specs/2026-11-28-offline-modpack-extension-design.md); [program](2026-11-28-modpack-extension-program.md); [shared contracts](2026-11-28-extension-contracts.md).

## Global Constraints

- This is an extension of the current game, rather than a new launcher or a separate game product.
- Complete local gameplay must be offline-capable.
- Voltz and Create machinery belong together in the same world.
- Game-level checkboxes should enable or disable feature sets.
- The work currently authorized is research, design and planning. Game implementation has not been requested.
- Preserve originals and unknown bytes; checkpoint/reload stateful changes; no hosted substitute for required gameplay.
- Commands and tests describe future execution. Sealed independent references supply source values; synthetic fixtures test contracts only.

## Review Focus

- Conversion/overflow cannot create resources (S1).
- Graph split/merge and sleep preserve work/phase (S2).
- Moving queries/passengers agree on coordinates (S3).
- Native Lua/physics binaries are not browser runtimes (S3/S5).
- Combat, environment and world workloads retain source outcomes (S4/S6/S7).

## File map

- **S1 — Make resource quantities and recipe choices explicit:** `src/parity/simulation/resources.ts`; `src/parity/simulation/recipes.ts`; test `src/parity/simulation/resource-transactions.test.ts`.
- **S2 — Preserve network/kinetic behavior through topology changes:** `src/parity/simulation/networks.ts`; `src/parity/simulation/kinetics.ts`; test `src/parity/simulation/network-topology.test.ts`.
- **S3 — Evaluate physics backends and moving-world coordinates:** `src/parity/simulation/bodyQueries.ts`; `src/parity/simulation/physicsGate.ts`; `src/parity/simulation/physics.worker.ts`; `parity/reference/physics-scenarios.json`; test `src/parity/simulation/moving-body-gate.test.ts`.
- **S4 — Keep projectiles, damage and destruction authoritative:** `src/parity/simulation/projectiles.ts`; `src/parity/simulation/destruction.ts`; `src/parity/simulation/defenseQueries.ts`; test `src/parity/simulation/combat-conservation.test.ts`.
- **S5 — Evaluate executable Lua, component calls and persistence:** `src/parity/simulation/computerGate.ts`; `src/parity/simulation/computer.worker.ts`; `src/parity/simulation/computerComponents.ts`; `parity/reference/computer-scenarios.json`; test `src/parity/simulation/computer-gate.test.ts`.
- **S6 — Retain environmental, equipment and progression state:** `src/parity/simulation/environment.ts`; `src/parity/simulation/equipmentEffects.ts`; `src/parity/simulation/progression.ts`; test `src/parity/simulation/environment-state.test.ts`.
- **S7 — Make generation, loot and creatures reference-driven:** `src/parity/simulation/worldGeneration.ts`; `src/parity/simulation/creatureScheduler.ts`; `parity/reference/world-scenarios.json`; test `src/parity/simulation/world-and-creatures.test.ts`.

## Tasks

### Task S1: Make resource quantities and recipe choices explicit

**Owner:** simulation; exclusive write set. **Readiness:** `gated-reference`. **Hard prerequisites:** F2, R2.

**Files:**
- Create: src/parity/simulation/resources.ts
- Create: src/parity/simulation/recipes.ts
- Test: `src/parity/simulation/resource-transactions.test.ts`

**Interfaces:**
- Consumes: F2 transactions, F1 IDs; R2 captured units/limits/acquisition routes.
- Produces: `applyResourceTransfer(input: { source: bigint; destination: bigint; requested: bigint; capacity: bigint; loss: bigint }): { source: bigint; destination: bigint; lost: bigint }; selectRecipe(recipeIds: string[], selectedId: string): string.`

- [ ] **Step 1: Write the failing test named `resource-transactions`.** Fixture setup: Synthetic source 10n, destination 0n, request 4n, capacity 20n, loss 1n. Reject negative/excess/fractional boundary input and unsupported units. Two identical-input recipes retain both outputs. Required player and host scenarios: [craft](2026-11-28-functional-review.md#craft). Verify the setup and pass conditions for each.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(actual).toEqual({source:6n,destination:3n,lost:1n})
expect(actual.source+actual.destination+actual.lost).toBe(10n)
expect(selectRecipe(['test:a','test:b'],'test:b')).toBe('test:b')
expect(negativeTransfer).toThrow('invalid-quantity')
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/simulation/resource-transactions.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Use exact accounting where source semantics permit; adapters preserve actual source fixed/floating behavior. Every bridge records units/conversion/loss/return containers. Synthetic quantities test conservation, not a source recipe.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/simulation/resource-transactions.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): S1 resource-transactions`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task S2: Preserve network/kinetic behavior through topology changes

**Owner:** simulation; exclusive write set. **Readiness:** `gated-reference`. **Hard prerequisites:** S1, F5, R2.

**Files:**
- Create: src/parity/simulation/networks.ts
- Create: src/parity/simulation/kinetics.ts
- Test: `src/parity/simulation/network-topology.test.ts`

**Interfaces:**
- Consumes: S1 transfer, F5 scheduler; R2 topology/phase/stress/chunk-loading fixtures.
- Produces: `stepNetwork(fixture: ReferenceFixture, tickCount: number): SimulationTrace; updateNetworkEdges(added: string[], removed: string[]): { affectedComponentIds: string[] }.`

- [ ] **Step 1: Write the failing test named `network-topology`.** Fixture setup: Independent fixture splits and merges shaft/fluid/power networks, changes orientation, blocks output, unloads/reloads a chunk and resumes sleep. Compare phase/stress/amounts/event order to captured traces. Required player and host scenarios: [circuit](2026-11-28-functional-review.md#circuit). Verify the setup and pass conditions for each.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(actual.finalState).toEqual(reference.finalState)
expect(affectedIds.sort()).toEqual(expectedAffectedIds)
expect(totalAfterSplitMerge).toBe(totalBeforeSplitMerge)
expect(reloadedPhase).toBe(referencePhase)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/simulation/network-topology.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Cache graph connectivity and update affected components. Capture wake/catch-up and chunk-loader semantics; distant machines cannot silently stop. Rendering machinery phase is separate from tick authority.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/simulation/network-topology.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): S2 network-topology`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task S3: Evaluate physics backends and moving-world coordinates

**Owner:** simulation; exclusive write set. **Readiness:** `gated-reference`. **Hard prerequisites:** R2, F5.

**Files:**
- Create: src/parity/simulation/bodyQueries.ts
- Create: src/parity/simulation/physicsGate.ts
- Create: src/parity/simulation/physics.worker.ts
- Create: parity/reference/physics-scenarios.json
- Test: `src/parity/simulation/moving-body-gate.test.ts`

**Interfaces:**
- Consumes: R2 body fixtures, F5 authority; SimulationTrace/CapabilityReport.
- Produces: `runPhysicsCandidate(candidateId: string, fixture: ReferenceFixture): Promise<{ report: CapabilityReport; trace: SimulationTrace }>; queryMovingBlocks(bodyId: string, worldRay: number[]): { contentId: string; localHit: number[]; worldHit: number[] } | null.`

- [ ] **Step 1: Write the failing test named `moving-body-gate`.** Fixture setup: Non-origin rotated body; buoyancy/resting contact/constraints/passengers; mounted cannon recoil, placement/query, chunk borders and save/resume. Pin reference tolerances and substeps before candidate comparison. Use analytic coordinate round trips independent of the physics engine.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(roundTripPoint).toEqual(originalPoint)
expect(hit.contentId).toBe('test:mounted-block')
expect(unproven.report.supported).toBe(false)
expect(traceWithinDeclaredTolerance).toBe(true)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/simulation/moving-body-gate.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Inspect browser/rights closure before evaluating a bounded candidate set. Section translation is not rotated collision/physics. Select no backend until behavioral and named workload gates pass. Failure blocks dependent mass vehicle authoring.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/simulation/moving-body-gate.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): S3 moving-body-gate`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task S4: Keep projectiles, damage and destruction authoritative

**Owner:** simulation; exclusive write set. **Readiness:** `gated-reference`. **Hard prerequisites:** S3, F5, R2.

**Files:**
- Create: src/parity/simulation/projectiles.ts
- Create: src/parity/simulation/destruction.ts
- Create: src/parity/simulation/defenseQueries.ts
- Test: `src/parity/simulation/combat-conservation.test.ts`

**Interfaces:**
- Consumes: S3 moving queries, F5 actions; R2 gun/cannon/explosion/defense fixtures; A3 consumes resulting events.
- Produces: `runCombatFixture(fixture: ReferenceFixture): SimulationTrace; resolveProjectileAction(action: Action): ActionResult.`

- [ ] **Step 1: Write the failing test named `combat-conservation`.** Fixture setup: Replay fire/reload input, hit moving structure through defense, explode a captured inventory/drop scene, save/resume and vary rendering frame rate. Timing/ammo/damage/range/ordering come from source fixtures.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(ammoConsumed).toBe(referenceAmmo)
expect(damageAwards).toEqual(referenceDamage)
expect(dropsAndInventories).toEqual(referenceDropsAndInventories)
expect(replayedResult).toEqual(firstResult)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/simulation/combat-conservation.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Game authority decides collisions/damage in the documented order. Worker/chunk scheduling cannot alter rewards or shorten range/lifetime. Large destruction is a capacity probe with preserved outcomes, not an implied all-device promise.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/simulation/combat-conservation.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): S4 combat-conservation`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task S5: Evaluate executable Lua, component calls and persistence

**Owner:** simulation; exclusive write set. **Readiness:** `gated-reference`. **Hard prerequisites:** R2, P6, F3.

**Files:**
- Create: src/parity/simulation/computerGate.ts
- Create: src/parity/simulation/computer.worker.ts
- Create: src/parity/simulation/computerComponents.ts
- Create: parity/reference/computer-scenarios.json
- Test: `src/parity/simulation/computer-gate.test.ts`

**Interfaces:**
- Consumes: R2 OpenComputers fixtures/language evidence; P6 offline runtime bytes; F3 state snapshots.
- Produces: `runComputerFixture(runtimeId: string, fixture: ReferenceFixture): Promise<{ report: CapabilityReport; trace: SimulationTrace }> .`

- [ ] **Step 1: Write the failing test named `computer-gate`.** Fixture setup: Language-appropriate numbers, coroutine/yield, signals/timers, quotas, components, files and save/resume. Runaway program cannot freeze UI or corrupt files. Reconnect cannot replay a component mutation.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(consoleBytes).toEqual(referenceConsoleBytes)
expect(resumedFilesystem).toEqual(savedFilesystem)
expect(componentCommandIds).toEqual(referenceCommandIds)
expect(runawayReason).toBe('instruction-budget')
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/simulation/computer-gate.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Inspect Lua 5.2/5.3 needs rather than choosing cosmetically. Isolate offline candidate runtime and mediate components through authority. A runtime without required resumable state stays unsupported. Native OS binaries are reference evidence only.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/simulation/computer-gate.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): S5 computer-gate`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task S6: Retain environmental, equipment and progression state

**Owner:** simulation; exclusive write set. **Readiness:** `gated-reference`. **Hard prerequisites:** F3, F5, R2.

**Files:**
- Create: src/parity/simulation/environment.ts
- Create: src/parity/simulation/equipmentEffects.ts
- Create: src/parity/simulation/progression.ts
- Test: `src/parity/simulation/environment-state.test.ts`

**Interfaces:**
- Consumes: F3 providers, F5 actions; R2 environment/equipment/food/XP/quest fixtures.
- Produces: `runEnvironmentFixture(fixture: ReferenceFixture): SimulationTrace; removeOwnedEffects(ownerId: string): void.`

- [ ] **Step 1: Write the failing test named `environment-state`.** Fixture setup: Applicable oxygen/radiation/temperature/equipment/food/XP/reward traces. Death, unequip, repeated reward, dimension transfer, disable/restore. Broken quest endpoint gets a disposition, not invented content. Required player and host scenarios: [recovery](2026-11-28-functional-review.md#recovery). Verify the setup and pass conditions for each.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(reloadedEnvironment).toEqual(referenceEnvironment)
expect(duplicateRewardTotal).toBe(referenceRewardOnce)
expect(removedOwnerEffects).toHaveLength(0)
expect(unknownQuestDisposition).toBe('broken-reference')
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/simulation/environment-state.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Preserve source-specific environments/equipment capabilities and persisted clocks/ownership. Split into separately reviewed adapters if the families exceed one bounded task; the parent cannot be marked verified from a sample.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/simulation/environment-state.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): S6 environment-state`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task S7: Make generation, loot and creatures reference-driven

**Owner:** simulation; exclusive write set. **Readiness:** `gated-reference`. **Hard prerequisites:** F3, R2, P4.

**Files:**
- Create: src/parity/simulation/worldGeneration.ts
- Create: src/parity/simulation/creatureScheduler.ts
- Create: parity/reference/world-scenarios.json
- Test: `src/parity/simulation/world-and-creatures.test.ts`

**Interfaces:**
- Consumes: F3 dimension providers, R2 seeds/generation/loot/spawn/AI fixtures; P4 generation lifecycle.
- Produces: `runWorldFixture(fixture: ReferenceFixture): SimulationTrace; generationPolicy(savedGeneration: string, enabled: boolean): { generateNewChunks: boolean; rewriteExisting: false }.`

- [ ] **Step 1: Write the failing test named `world-and-creatures`.** Fixture setup: Named source seeds/coordinates/chunk data, biome colors, structures/loot and creature interactions. Revisit existing chunks after toggles/upgrades, cross boundaries and omit an optional biome endpoint.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(existingAfterToggle).toEqual(existingBeforeToggle)
expect(policy.rewriteExisting).toBe(false)
expect(actualWorldTrace).toEqual(referenceWorldTrace)
expect(missingEndpointReported).toBe(true)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/simulation/world-and-creatures.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Keep legacy/modern catalogs distinct. Approximate attractive terrain is not exact-generation evidence. Bound scheduling without silently changing required AI outcomes; unresolved exact behavior stays open.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/simulation/world-and-creatures.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): S7 world-and-creatures`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

## Exit and self-review

Consumed signatures must match their producing task and the shared contracts. Close every Review Focus item in its owning test and retain raw evidence. Source/capability-gated acceptance cannot pass from synthetic fixtures alone. Dispatch only after real prerequisites pass, splitting broad family gates into the required leaf plans before execution.

This is a planning deliverable. No product file, asset, fixture, runtime, test harness or dependency named above was created or executed by writing it.


<!-- project-order:continue -->
> **CONTINUE — P1/P2 — Shared foundations and content support**
> Return to [PROJECT-ORDER](../PROJECT-ORDER.md#continue-from-here). Record converted/registered/accepted-in-game counts and evidence; take the next dependency-ready task or independent batch. After complete project acceptance, perform its serialized minor-version checkpoint, then continue to the next ready project. Do not push or treat this handoff as permission to implement.
<!-- project-order:continue-end -->
