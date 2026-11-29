<!-- project-order:start -->
> **PROJECT HANDOFF — P1/P2 — Shared foundations and content support**
> Read [PROJECT-ORDER](../PROJECT-ORDER.md) first: prioritize playable P1/P2/P3 progress, use at most two independent project branches, and preserve this document's prerequisites. This is navigation, not implementation authorization.
<!-- project-order:end -->

# Packages, Offline Closure and Feature Lifecycle Implementation Plan

> **Implementation status (2026-11-29):** Not started; hard prerequisites R1/R3 and F1/F3–F5 apply. Done: R1 `1bfd350d`, F1 `4643e7d8`, F2 `10517181` (merged `fa09dc96`) on `codex/feature/p1-foundations`; see `docs/superpowers/workbenches/p1-foundations/STATE.md` for the live ledger. Test command from the worktree root: `node_modules/.bin/vitest run --config vitest.config.ts parity/<file>` (Vitest root is `src`, so filters begin `parity/`). Browser acceptance uses Playwright (`playwright.config.ts`, `testDir` `./e2e`); this repo has no `cypress/` directory.


> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make feature selection safe, reversible and fully local.

**Architecture:** Extend current Client Mods/settings with immutable manifests, deterministic dependencies, owned resources and staged checkpoint/reload transitions.

**Tech Stack:** Existing TypeScript/React, BrowserFS, Flying Squid adapter, minecraft-renderer, workers and Vitest/Cypress. Physics/Lua candidates require explicit capability selection.

**Spec:** [Accepted design](../specs/2026-11-28-offline-modpack-extension-design.md); [program](2026-11-28-modpack-extension-program.md); [shared contracts](2026-11-28-extension-contracts.md).

## Global Constraints

- This is an extension of the current game, rather than a new launcher or a separate game product.
- Complete local gameplay must be offline-capable.
- Voltz and Create machinery belong together in the same world.
- Game-level checkboxes should enable or disable feature sets.
- P1 implementation is authorized (2026-11-29) for local commits on codex/feature/p1-foundations only. Push, publication and main integration remain unauthorized.
- Preserve originals and unknown bytes; checkpoint/reload stateful changes; no hosted substitute for required gameplay.
- Commands and tests describe future execution. Sealed independent references supply source values; synthetic fixtures test contracts only.

## Review Focus

- Conflicting dependencies prevent partial activation (P2).
- Async activation failure releases only newly acquired resources (P3).
- Unsafe passenger/dimension removal defers application (P4).
- Global preferences do not silently rewrite a saved graph (P5).
- Missing local worker/WASM/assets block world changes (P6).

## File map

- **P1 — Validate package ABI, hashes and version constraints:** `src/parity/packages/manifest.ts`; `src/parity/packages/versionRange.ts`; `src/clientMods.ts:139`; test `src/parity/packages/manifest-validation.test.ts`.
- **P2 — Resolve required, optional and integration dependencies:** `src/parity/packages/resolveGraph.ts`; test `src/parity/packages/dependency-graph.test.ts`.
- **P3 — Own activation, handles and cleanup across contexts:** `src/parity/packages/ownership.ts`; `src/parity/packages/runtime.ts`; `src/clientMods.ts:267`; `src/gameUnload.ts:4`; test `src/parity/packages/owned-runtime.test.ts`.
- **P4 — Stage safe dormant transitions with rollback:** `src/parity/packages/transition.ts`; `src/parity/worlds/dormantContent.ts`; test `src/parity/packages/lifecycle-transition.test.ts`.
- **P5 — Add grouping and applied preferences to existing menus:** `src/react/FeatureSets.tsx`; `src/react/FeatureSetsProvider.tsx`; `src/react/featureSets.module.css`; `src/parity/packages/preferences.ts`; `src/optionsStorage.ts:86`; `src/react/CreateWorldProvider.tsx:35`; `src/react/SingleplayerProvider.tsx:316`; test `src/parity/packages/feature-preferences.test.ts`.
- **P6 — Verify complete offline installation and lazy residency:** `src/parity/offline/closure.ts`; `src/parity/offline/bundleCache.ts`; `scripts/parity/buildOfflinePackage.ts`; `src/resourcePack.ts:73`; `src/serviceWorker.ts`; test `src/parity/offline/offline-closure.test.ts`.

## Tasks

### Task P1: Validate package ABI, hashes and version constraints

**Owner:** packages; exclusive write set. **Readiness:** `specified`. **Hard prerequisites:** R1, R3.

**Files:**
- Create: src/parity/packages/manifest.ts
- Create: src/parity/packages/versionRange.ts
- Modify: src/clientMods.ts:139
- Test: `src/parity/packages/manifest-validation.test.ts`

**Interfaces:**
- Consumes: R3 dependency decisions; ModuleManifest and R1 digests.
- Produces: `parseModuleManifest(input: unknown): ModuleManifest; satisfiesVersion(version: string, range: string): boolean.`

- [ ] **Step 1: Write the failing test named `manifest-validation`.** Fixture setup: Valid ABI 1, unsupported ABI 2, bad digest; versions 1.9.0 and 1.10.0. Test explicit supported constraint syntax and prerelease policy; reject unsupported range grammar.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(valid.abi).toBe(1)
expect(unsupportedAbi).toThrow('unsupported-abi')
expect(satisfiesVersion('1.10.0','>=1.9.0 <2.0.0')).toBe(true)
expect(unsupportedRange).toThrow('unsupported-version-range')
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/packages/manifest-validation.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Keep legacy installed scripts behind an explicit compatibility adapter. Reject arbitrary Java execution. fullyOffline metadata is not proof until local closure is verified.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/packages/manifest-validation.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): P1 manifest-validation`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task P2: Resolve required, optional and integration dependencies

**Owner:** packages; exclusive write set. **Readiness:** `specified`. **Hard prerequisites:** P1.

**Files:**
- Create: src/parity/packages/resolveGraph.ts
- Test: `src/parity/packages/dependency-graph.test.ts`

**Interfaces:**
- Consumes: P1 parsers; FeatureSelection, ResolveResult. ModuleManifest supplies versioned integration clauses, conditional dependencies, asset digests and configuration policy.
- Produces: `resolveFeatureGraph(selection: FeatureSelection, retainedStateOwners: string[]): ResolveResult.`

- [ ] **Step 1: Write the failing test named `dependency-graph`.** Fixture setup: A and B share X. Disable A, keep B; omit optional Y; introduce required cycle and incompatible X constraints. Reverse installed input order.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(graph.active).toContain('test:x')
expect(graph.integrationIds).not.toContain('test:missing-y')
expect(cycle.ok).toBe(false)
expect(conflict.ok).toBe(false)
expect(reordered).toEqual(original)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/packages/dependency-graph.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Compute complete consistent graph before mutation and expose affected IDs/reasons. Core retention providers may retain dormant state without ticking disabled gameplay.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/packages/dependency-graph.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): P2 dependency-graph`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task P3: Own activation, handles and cleanup across contexts

**Owner:** packages; exclusive write set. **Readiness:** `specified`. **Hard prerequisites:** P2, F1, F5.

**Files:**
- Create: src/parity/packages/ownership.ts
- Create: src/parity/packages/runtime.ts
- Modify: src/clientMods.ts:267
- Modify: src/gameUnload.ts:4
- Test: `src/parity/packages/owned-runtime.test.ts`

**Interfaces:**
- Consumes: P2 graph; F1 registry handles and F5 RuntimeSession.
- Produces: `createOwnerScope(ownerId: string): { own(handle: OwnedHandle): void; release(): Promise<void> }; activateGraph(graph: ResolvedGraph): Promise<OwnedHandle>.`

- [ ] **Step 1: Write the failing test named `owned-runtime`.** Fixture setup: Two modules share an asset; second async activation fails after acquiring listener/worker. Release twice; repeat 20 settled cycles and count resources after reload boundaries.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(existingModuleDisposed).toBe(false)
expect(failedOwnerResources).toEqual([])
expect(doubleReleaseErrors).toHaveLength(0)
expect(finalOwnedCounts).toEqual(baselineOwnedCounts)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/packages/owned-runtime.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Await activation and ordered cleanup; reference-count shared handles/bytes. Install handlers independently in worker contexts. Main-window code reclamation may require world/app reload; do not equate deleted registry entries with reclaimed memory.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/packages/owned-runtime.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): P3 owned-runtime`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task P4: Stage safe dormant transitions with rollback

**Owner:** packages; exclusive write set. **Readiness:** `specified`. **Hard prerequisites:** P2, P3, F3.

**Files:**
- Create: src/parity/packages/transition.ts
- Create: src/parity/worlds/dormantContent.ts
- Test: `src/parity/packages/lifecycle-transition.test.ts`

**Interfaces:**
- Consumes: P2 graph, P3 owner scope, F3 checkpoints; LifecyclePlan.
- Produces: `planFeatureChange(from: ResolvedGraph, to: ResolvedGraph, snapshot: WorldSnapshot): LifecyclePlan; applyFeatureChange(plan: LifecyclePlan): Promise<Checkpoint>.`

- [ ] **Step 1: Write the failing test named `lifecycle-transition`.** Fixture setup: Pending processing, moving passenger, player in removed dimension, unknown item bytes. No safe destination defers. With relocation, checkpoint/reload/restore. Fail activation after checkpoint and verify old graph returns.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(noDestination.status).toBe('deferred')
expect(checkpointBeforeUnload).toBe(true)
expect(restoredOpaqueBytes).toEqual(originalOpaqueBytes)
expect(disabledGameplayTicks).toBe(0)
expect(failedChangeGraph).toEqual(previousGraph)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/packages/lifecycle-transition.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Quiesce work, settle/cancel transactions, relocate safely or defer, then checkpoint and reopen. Retain core collision/selection separately from disabled simulation. Generation changes affect only new terrain. Restoring cannot duplicate work/output.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/packages/lifecycle-transition.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): P4 lifecycle-transition`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task P5: Add grouping and applied preferences to existing menus

**Owner:** packages; exclusive write set. **Readiness:** `specified`. **Hard prerequisites:** P2, P4, F4.

**Files:**
- Create: src/react/FeatureSets.tsx
- Create: src/react/FeatureSetsProvider.tsx
- Create: src/react/featureSets.module.css
- Create: src/parity/packages/preferences.ts
- Modify: src/optionsStorage.ts:86
- Modify: src/react/CreateWorldProvider.tsx:35
- Modify: src/react/SingleplayerProvider.tsx:316
- Test: `src/parity/packages/feature-preferences.test.ts`

**Interfaces:**
- Consumes: P2 resolution, P4 transitions; accepted defaults and per-world applied graph.
- Produces: `reconcileFeaturePreferences(preferred: string[], applied: ResolvedGraph | null): { proposed: string[]; needsWorldChange: boolean }.`

- [ ] **Step 1: Write the failing test named `feature-preferences`.** Fixture setup: Fresh defaults both collections enabled. Global preferences change while existing save has another applied graph; reopen retains saved rules. Conflicts show affected groups; cancel keeps state. Test keyboard apply/cancel and missing-package messaging.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(freshSelection).toEqual(['voltz','create-guns-boats'])
expect(reopenedGraph).toEqual(savedGraph)
expect(cancelledGraph).toEqual(savedGraph)
expect(reconcile.needsWorldChange).toBe(true)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/packages/feature-preferences.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Use existing world/menu modal conventions. Technical libraries are not ordinary switches. Display proposed versus applied state, and successful changes only after verified reload. Proven cosmetic live changes remain separately classified.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/packages/feature-preferences.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): P5 feature-preferences`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task P6: Verify complete offline installation and lazy residency

**Owner:** offline; exclusive write set. **Readiness:** `specified`. **Hard prerequisites:** P1, P2, A1, F3.

**Files:**
- Create: src/parity/offline/closure.ts
- Create: src/parity/offline/bundleCache.ts
- Create: scripts/parity/buildOfflinePackage.ts
- Modify: src/resourcePack.ts:73
- Modify: src/serviceWorker.ts
- Test: `src/parity/offline/offline-closure.test.ts`

**Interfaces:**
- Consumes: P1 manifests, P2 graph, A1 provenance, F3 durable saves.
- Produces: `verifyOfflineClosure(graph: ResolvedGraph, readLocal: (digest: string) => Promise<Uint8Array | null>): Promise<{ ready: boolean; missing: string[] }>; acquireLocalBundle(ownerId: string, digest: string): Promise<OwnedHandle>.`

- [ ] **Step 1: Write the failing test named `offline-closure`.** Fixture setup: Closure contains code/worker/WASM/base data/texture/sound/shader/font. Remove WASM, corrupt digest, evict browser cache and read installed nonresident texture with all external requests blocked. Required player and host scenarios: [cold](2026-11-28-functional-review.md#cold). Verify the setup and pass conditions for each.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(missing.ready).toBe(false)
expect(corrupt.ready).toBe(false)
expect(installedNonresident.ready).toBe(true)
expect(externalRequests).toHaveLength(0)
expect(durableSavesAfterEviction).toEqual(durableSavesBeforeEviction)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/offline/offline-closure.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Assemble permitted pinned local inputs and audit dynamic requests, not only HTML. Report ready only for complete closure; lazy residency reads local bundles. Preserve previous world graph if activation assets are absent. Durable saves cannot rely on disposable caches.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/offline/offline-closure.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): P6 offline-closure`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

## Exit and self-review

Consumed signatures must match their producing task and the shared contracts. Close every Review Focus item in its owning test and retain raw evidence. Source/capability-gated acceptance cannot pass from synthetic fixtures alone. Dispatch only after real prerequisites pass, splitting broad family gates into the required leaf plans before execution.

This is a planning deliverable. No product file, asset, fixture, runtime, test harness or dependency named above was created or executed by writing it.


<!-- project-order:continue -->
> **CONTINUE — P1/P2 — Shared foundations and content support**
> Return to [PROJECT-ORDER](../PROJECT-ORDER.md#continue-from-here). Record converted/registered/accepted-in-game counts and evidence; take the next dependency-ready task or independent batch. After complete project acceptance, perform its serialized minor-version checkpoint, then continue to the next ready project. Do not push or treat this handoff as permission to implement.
<!-- project-order:continue-end -->
