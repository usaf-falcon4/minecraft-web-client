<!-- project-order:start -->
> **PROJECT HANDOFF — P1/P2 — Foundations and continuing modpack content**
> Read [PROJECT-ORDER](../PROJECT-ORDER.md) first: prioritize playable P1/P2/P3 progress, use at most two independent project branches, and preserve this document's prerequisites. This is navigation, not implementation authorization.
<!-- project-order:end -->

# Content Expansion and Combined Integrations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Expand every active source object into bounded work and close both collections together.

**Architecture:** Generate packets from sealed requirements/assets/dependencies. Modules consume shared services; cross-system integrations have endpoint-conditioned fixtures.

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

- Generated/config-overridden objects cannot vanish (C1).
- Replacing a library preserves consumer gameplay (C2).
- Both legitimate recipe outputs remain obtainable (C3).
- Individually working features can fail on a moving body (C4).
- Unavailable catalogs/services are not offline parity passes (C5).

## File map

- **C1 — Expand all dossiers into exact runtime-object packets:** `scripts/parity/expandLeafPlans.ts`; `parity/catalog/object-tasks.json`; `docs/superpowers/plans/content/README.md`; `src/parity/content/familyClosure.ts`; test `src/parity/content/leaf-plan-expansion.test.ts`.
- **C2 — Deliver all Voltz families through shared services:** `src/parity/content/voltz/index.ts`; `parity/catalog/voltz-modules.json`; `docs/superpowers/plans/content/voltz-family-index.md`; test `src/parity/content/voltz-family-closure.test.ts`.
- **C3 — Deliver Create/shared families without source override loss:** `src/parity/content/create/index.ts`; `src/parity/content/shared/index.ts`; `parity/catalog/create-modules.json`; `docs/superpowers/plans/content/create-family-index.md`; test `src/parity/content/create-family-closure.test.ts`.
- **C4 — Close combined integrations as endpoints become ready:** `src/parity/content/integrations/index.ts`; `parity/catalog/integrations.json`; `cypress/e2e/parity/integrations.spec.ts`; test `src/parity/content/combined-integrations.test.ts`.
- **C5 — Close configuration, controls, GUI and local services:** `src/parity/content/configuration.ts`; `src/parity/content/localServices.ts`; `parity/catalog/service-dispositions.json`; test `src/parity/content/config-and-service-closure.test.ts`.

## Tasks

### Task C1: Expand all dossiers into exact runtime-object packets

**Owner:** content; exclusive write set. **Readiness:** `gated-reference`. **Hard prerequisites:** R3, R4, A1.

**Files:**
- Create: scripts/parity/expandLeafPlans.ts
- Create: parity/catalog/object-tasks.json
- Create: docs/superpowers/plans/content/README.md
- Create: src/parity/content/familyClosure.ts
- Test: `src/parity/content/leaf-plan-expansion.test.ts`

**Interfaces:**
- Consumes: R4 requirements, R3 dependency decisions, A1 assets; program/component indexes in this plan set.
- Produces: `expandLeafPlans(expected: ExpectedCoverage, requirements: Requirement[], dependencies: DependencyDecision[]): { id: string; ownerId: string; requirementIds: string[]; dependsOn: string[]; readiness: string }[]. evaluateFamilyClosure(candidate: CandidateScope, expected: ExpectedCoverage, requirements: Requirement[], evidence: RunEvidence[]): { complete: boolean; openIds: string[] }.`

- [ ] **Step 1: Write the failing test named `leaf-plan-expansion`.** Fixture setup: Reconcile all 163 IDs, including nested consumer, disabled resource pack, generated object, absent quest endpoint and overridden gun data. No fixture/rights/provider means gated dispatch. Required player and host scenarios: [coverage](2026-11-28-functional-review.md#coverage). Verify the setup and pass conditions for each.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(componentIdsCovered.size).toBe(163)
expect(orphanRequiredIds).toHaveLength(0)
expect(unsealed.readiness).toBe('gated-reference')
expect(missingProvider.readiness).toBe('gated-capability')
expect(actualSubjectIds.sort()).toEqual(expectedSubjectIds.sort())
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/content/leaf-plan-expansion.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Generate per-object/state/config/animation/integration leaf plans with real files/APIs/expected results/evidence and disjoint write sets. Nine component closure gates are not nine equally sized implementation tickets.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/content/leaf-plan-expansion.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): C1 leaf-plan-expansion`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task C2: Deliver all Voltz families through shared services

**Owner:** content; exclusive write set. **Readiness:** `gated-capability`. **Hard prerequisites:** C1, F6, A6.

**Files:**
- Create: src/parity/content/voltz/index.ts
- Create: parity/catalog/voltz-modules.json
- Create: docs/superpowers/plans/content/voltz-family-index.md
- Test: `src/parity/content/voltz-family-closure.test.ts`

**Interfaces:**
- Consumes: C1 packets; F6 slice; S1–S7 as required per module; A6 visual evidence. C1 evaluateFamilyClosure(...) provides the common closure evaluator.
- Produces: `registerVoltzModule(manifest: ModuleManifest, requirements: Requirement[]): Promise<OwnedHandle> .`

- [ ] **Step 1: Write the failing test named `voltz-family-closure`.** Fixture setup: One sample per family is dispatch smoke only; closure requires every sealed object. Cover AE storage/crafting/security, industry/power/reactors, firearms/ICBM/defense/MCHeli, space, computers/quests/XP, building/equipment/utilities. Required player and host scenarios: [survival](2026-11-28-functional-review.md#survival), [circuit](2026-11-28-functional-review.md#circuit). Verify the setup and pass conditions for each.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(oneSampleOnly.complete).toBe(false)
expect(unverifiedIds.length).toBeGreaterThan(0)
expect(allRequiredAxesPassed.complete).toBe(true)
expect(hiddenJobsAfterRelease).toBe(0)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/content/voltz-family-closure.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Expand historical phases 5–7 and assigned shared/world/equipment content into independently reviewed modules. Library replacement preserves consumed services; a support component with registered content keeps that content. Missing required service fails registration.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/content/voltz-family-closure.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): C2 voltz-family-closure`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task C3: Deliver Create/shared families without source override loss

**Owner:** content; exclusive write set. **Readiness:** `gated-capability`. **Hard prerequisites:** C1, F6, A6.

**Files:**
- Create: src/parity/content/create/index.ts
- Create: src/parity/content/shared/index.ts
- Create: parity/catalog/create-modules.json
- Create: docs/superpowers/plans/content/create-family-index.md
- Test: `src/parity/content/create-family-closure.test.ts`

**Interfaces:**
- Consumes: C1 packets; F6 slice; A6; R2 effective ordering; S1–S7 actual endpoints. C1 evaluateFamilyClosure(...) provides the common closure evaluator.
- Produces: `registerCreateModule(manifest: ModuleManifest, requirements: Requirement[]): Promise<OwnedHandle>; resolveEffectiveResource(inputs: ResourceInput[], policy: ResourcePolicy): { digest: Digest; value: unknown } .`

- [ ] **Step 1: Write the failing test named `create-family-closure`.** Fixture setup: Create kinetics/contraptions/add-ons, moving ships/Clockwork, artillery, Alloyed Guns overrides, food/farming/XP, mobs/worldgen/building/equipment and presentation. Identical-input recipes retain distinct outputs. Required player and host scenarios: [survival](2026-11-28-functional-review.md#survival), [schematics](2026-11-28-functional-review.md#schematics), [merge](2026-11-28-functional-review.md#merge). Verify the setup and pass conditions for each.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(effectiveGunDigest).toBe(referenceAlloyedOverrideDigest)
expect(recipeOutputs.sort()).toEqual(referenceDistinctOutputs.sort())
expect(sampleOnly.complete).toBe(false)
expect(unresolvedRequiredAssetClaim).not.toBe('pass')
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/content/create-family-closure.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Expand phases 8–12 through sealed definitions, including skins/colors and Curios/ExpandAbility consumers. Keep overlapping source variants distinct unless full semantics prove equivalence. Per-module service prerequisites are mandatory C1 packet fields.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/content/create-family-closure.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): C3 create-family-closure`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task C4: Close combined integrations as endpoints become ready

**Owner:** content; exclusive write set. **Readiness:** `gated-capability`. **Hard prerequisites:** C2, C3, S1, S3, S4, S5, P2.

**Files:**
- Create: src/parity/content/integrations/index.ts
- Create: parity/catalog/integrations.json
- Create: cypress/e2e/parity/integrations.spec.ts
- Test: `src/parity/content/combined-integrations.test.ts`

**Interfaces:**
- Consumes: C2/C3 endpoint modules; S1/S3/S4/S5; P2 graph.
- Produces: `activeIntegrations(graph: ResolvedGraph, definitions: { id: string; endpoints: string[] }[]): string[]; runIntegrationFixture(fixture: ReferenceFixture | CombinedFixture): Promise<SimulationTrace>.`

- [ ] **Step 1: Write the failing test named `combined-integrations`.** Fixture setup: Ship-mounted machinery/storage, moving cannon recoil/hits, forcefields/projectiles, computer/reactor control, resource/food/XP bridges, equipment/movement and generation/loot. Disable one endpoint while retaining shared providers. Required player and host scenarios: [survival](2026-11-28-functional-review.md#survival), [recovery](2026-11-28-functional-review.md#recovery), [circuit](2026-11-28-functional-review.md#circuit), [merge](2026-11-28-functional-review.md#merge). Verify the setup and pass conditions for each.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(missingEndpointIds).not.toContain('test:ship-machine')
expect(actualTrace).toEqual(referenceTrace)
expect(afterMountReloadTotals).toEqual(expectedTotals)
expect(requiredCombinedGate).toBe(true)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/content/combined-integrations.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** New cross-collection bridges need explicit endpoint rules and independent expected traces. Exercise dependency/interaction equivalence classes and high-risk pairs; collapsing combinations requires evidence of equivalence. Combined operation is mandatory, not an optional hybrid. Dispatch an edge fixture once its own endpoints, services and rule are ready. The listed whole-family prerequisites apply to final C4 closure. Preserve the original endpoint evidence and version combined expectations independently.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/content/combined-integrations.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): C4 combined-integrations`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task C5: Close configuration, controls, GUI and local services

**Owner:** content; exclusive write set. **Readiness:** `gated-reference`. **Hard prerequisites:** C1, P5, V3, V4.

**Files:**
- Create: src/parity/content/configuration.ts
- Create: src/parity/content/localServices.ts
- Create: parity/catalog/service-dispositions.json
- Test: `src/parity/content/config-and-service-closure.test.ts`

**Interfaces:**
- Consumes: R2 effective config/controls; C1 requirements; P5 UI; V3/V4 local network/media.
- Produces: `applyModuleConfig(moduleId: string, input: unknown): { effective: Record<string,unknown>; rejectedKeys: string[] }; resolveLocalService(requirementId: string): { available: boolean; reason: string | null }.`

- [ ] **Step 1: Write the failing test named `config-and-service-closure`.** Fixture setup: Default/range/boundary config, world/server precedence, rebind conflicts, GUI/widgets/localization, recipe selection, local identity/cosmetics and inaccessible catalogs. Toggle/rejoin retains valid preferences without restoring disabled effects. Required player and host scenarios: [navigation](2026-11-28-functional-review.md#navigation), [sound](2026-11-28-functional-review.md#sound). Verify the setup and pass conditions for each.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(outOfRange.rejectedKeys).toContain('test:bounded')
expect(effective).toEqual(referenceConfig)
expect(inaccessible.available).toBe(false)
expect(inaccessibleClaim).not.toBe('pass')
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/content/config-and-service-closure.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Preserve visible library settings/widgets through common APIs. Unobtainable remote behavior has explicit local equivalent or open interoperability gap. No unavailable service can count as complete parity.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/content/config-and-service-closure.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): C5 config-and-service-closure`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

## Exit and self-review

Consumed signatures must match their producing task and the shared contracts. Close every Review Focus item in its owning test and retain raw evidence. Source/capability-gated acceptance cannot pass from synthetic fixtures alone. Dispatch only after real prerequisites pass, splitting broad family gates into the required leaf plans before execution.

This is a planning deliverable. No product file, asset, fixture, runtime, test harness or dependency named above was created or executed by writing it.


<!-- project-order:continue -->
> **CONTINUE — P1/P2 — Foundations and continuing modpack content**
> Return to [PROJECT-ORDER](../PROJECT-ORDER.md#continue-from-here). Record converted/registered/accepted-in-game counts and evidence; take the next dependency-ready task or independent batch. After complete project acceptance, perform its serialized minor-version checkpoint, then continue to the next ready project. Do not push or treat this handoff as permission to implement.
<!-- project-order:continue-end -->
