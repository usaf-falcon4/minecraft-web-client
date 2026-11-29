<!-- project-order:start -->
> **PROJECT HANDOFF — P1/P2 — Shared foundations and content support**
> Read [PROJECT-ORDER](../PROJECT-ORDER.md) first: prioritize playable P1/P2/P3 progress, use at most two independent project branches, and preserve this document's prerequisites. This is navigation, not implementation authorization.
<!-- project-order:end -->

# Authority, Saves and First Slice Implementation Plan

> **Implementation status (2026-11-29):** F1 and F2 are implemented; F3 onward are not started. Done: R1 `1bfd350d`, F1 `4643e7d8`, F2 `10517181` (merged `fa09dc96`) on `codex/feature/p1-foundations`; see `docs/superpowers/workbenches/p1-foundations/STATE.md` for the live ledger. Test command from the worktree root: `node_modules/.bin/vitest run --config vitest.config.ts parity/<file>` (Vitest root is `src`, so filters begin `parity/`). Browser acceptance uses Playwright (`playwright.config.ts`, `testDir` `./e2e`); this repo has no `cypress/` directory.


> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prove persistent local gameplay and safe native-world upgrades before large catalogs.

**Architecture:** Add registry/transaction/provider services and a narrow current-host adapter. Put migration preflight before loadSave writes and expose unsupported host capabilities.

**Tech Stack:** Existing TypeScript/React, BrowserFS, Flying Squid adapter, minecraft-renderer, workers and Vitest/Playwright. Physics/Lua candidates require explicit capability selection.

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

- Unknown IDs and opaque data survive save/reload (F1/F3).
- Replayed or concurrent transfers conserve items (F2).
- Quota/crash between provider writes cannot commit half a world (F3/F4).
- A region file alone does not establish Forge compatibility (F4/F7).
- The first machine crosses real host/UI/render paths (F5/F6).

## File map

- **F1 — Register durable identities without vanilla substitution:** `src/parity/authority/contentRegistry.ts`; `src/parity/authority/aliasIndex.ts`; test `src/parity/authority/content-registry.test.ts`.
- **F2 — Make container actions authoritative and idempotent:** `src/parity/authority/containers.ts`; `src/parity/authority/transactions.ts`; `src/inventoryWindows.ts`; test `src/parity/authority/container-transactions.test.ts`.
- **F3 — Checkpoint all providers and recover unknown bytes:** `src/parity/worlds/providerRegistry.ts`; `src/parity/worlds/checkpointStore.ts`; `src/flyingSquidUtils.ts:28`; `src/globalDomListeners.ts`; `src/flyingSquidEvents.ts`; test `src/parity/worlds/checkpoint-store.test.ts`.
- **F4 — Clone before migration and before any save writes:** `src/parity/worlds/preflight.ts`; `src/parity/worlds/migrations.ts`; `src/loadSave.ts:78`; `src/react/SingleplayerProvider.tsx:124`; test `src/parity/worlds/world-preflight.test.ts`.
- **F5 — Attach an explicit session to the current local host:** `src/parity/authority/hostAdapter.ts`; `src/parity/authority/actionChannel.ts`; `src/createLocalServer.ts:5`; `src/customChannels.ts:18`; `src/gameUnload.ts:4`; `playwright.parity.config.ts`; test `src/parity/authority/host-session.test.ts`.
- **F6 — Prove a reference-confirmed processor through the full game:** `src/parity/content/referenceProcessor.ts`; `src/parity/authority/processorHarness.ts`; `e2e/parity/processor.spec.ts`; test `src/parity/authority/processor-slice.test.ts`.
- **F7 — Verify native-world support in real browser flows:** `e2e/parity/foundation.spec.ts`; `parity/reference/host-matrix.json`; `src/parity/worlds/nativeWorldEvidence.ts`; `src/builtinCommands.ts`; test `src/parity/worlds/native-world-conformance.test.ts`.

## Tasks

### Task F1: Register durable identities without vanilla substitution

**Owner:** authority; exclusive write set. **Readiness:** `specified`. **Hard prerequisites:** R1.

**Files:**
- Create: src/parity/authority/contentRegistry.ts
- Create: src/parity/authority/aliasIndex.ts
- Test: `src/parity/authority/content-registry.test.ts`

**Interfaces:**
- Consumes: R1 contracts; ContentId, ModuleManifest; R4 records later populate actual source identities.
- Produces: `createContentRegistry(): { register(ownerId: string, ids: string[], aliases: Record<string,string>): OwnedHandle; resolve(id: string): { id: string; known: boolean } }.`

- [ ] **Step 1: Write the failing test named `content-registry`.** Fixture setup: Register test:copper-a/b with identical display names and different aliases. Resolve an unknown ID; reject a conflicting alias; release one owner twice. Required player and host scenarios: [voxel](2026-11-28-functional-review.md#voxel). Verify the setup and pass conditions for each.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(resolved.id).toBe('test:copper-a')
expect(unknown).toEqual({id:'missing:ore',known:false})
expect(conflictingAlias).toThrow('alias-conflict')
expect(remainingIds).toContain('test:copper-b')
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/authority/content-registry.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Keep logical IDs independent of numeric transport slots. Unknown content retains its identity and opaque bytes instead of becoming air. Registration releases only its owner.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/authority/content-registry.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): F1 content-registry`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task F2: Make container actions authoritative and idempotent

**Owner:** authority; exclusive write set. **Readiness:** `specified`. **Hard prerequisites:** F1.

**Files:**
- Create: src/parity/authority/containers.ts
- Create: src/parity/authority/transactions.ts
- Modify: src/inventoryWindows.ts
- Test: `src/parity/authority/container-transactions.test.ts`

**Interfaces:**
- Consumes: F1 registry; ContainerState, Action and ActionResult.
- Produces: `createContainerAuthority(initial: ContainerState[]): { apply(action: Action): ActionResult; read(id: string): ContainerState }.`

- [ ] **Step 1: Write the failing test named `container-transactions`.** Fixture setup: Synthetic counts [7,0]. Transfer 3 with a1/revision 0; replay a1; send stale a2/revision 0, negative/fractional amounts, unauthorized actor and blocked destination. Required player and host scenarios: [craft](2026-11-28-functional-review.md#craft). Verify the setup and pass conditions for each.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(afterTransfer).toEqual([4,3])
expect(afterReplay).toEqual([4,3])
expect(stale.accepted).toBe(false)
expect(negative.accepted).toBe(false)
expect(totalAfterRejected).toBe(7)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/authority/container-transactions.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Validate ownership, slots, integer counts, capacity and revisions before committing multi-container changes. Dedup results have checkpoint/session-generation scope. Real stack limits come from sealed source definitions.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/authority/container-transactions.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): F2 container-transactions`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task F3: Checkpoint all providers and recover unknown bytes

**Owner:** worlds; exclusive write set. **Readiness:** `specified`. **Hard prerequisites:** F2.

**Files:**
- Create: src/parity/worlds/providerRegistry.ts
- Create: src/parity/worlds/checkpointStore.ts
- Modify: src/flyingSquidUtils.ts:28
- Modify: src/globalDomListeners.ts
- Modify: src/flyingSquidEvents.ts
- Test: `src/parity/worlds/checkpoint-store.test.ts`

**Interfaces:**
- Consumes: F2 quiescent container state; WorldSnapshot and Checkpoint.
- Produces: `commitCheckpoint(worldPath: string, snapshot: WorldSnapshot, store: CheckpointStore): Promise<Checkpoint>; recoverCheckpoint(worldPath: string, store: CheckpointStore): Promise<WorldSnapshot>; CheckpointStore exposes read(path: string):Promise<Uint8Array>, write(path: string, bytes: Uint8Array):Promise<void>, list(prefix: string):Promise<string[]>, flush():Promise<void>, publishIfCurrent(world: string, expectedGeneration: string, next: Checkpoint, writerEpoch: string):Promise<boolean> .`

- [ ] **Step 1: Write the failing test named `checkpoint-store`.** Fixture setup: World fixture includes overworld, second dimension, player inventory, custom entity and opaque bytes [0,255,7]. Fail each write boundary and commit-pointer publication; recover using a fresh store instance. Required player and host scenarios: [recovery](2026-11-28-functional-review.md#recovery), [writers](2026-11-28-functional-review.md#writers). Verify the setup and pass conditions for each.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(recovered.opaqueBytes['test:unknown']).toEqual(new Uint8Array([0,255,7]))
expect(Object.keys(recovered.providerBytes).sort()).toEqual(expectedProviderIds)
expect(recovered.generation).toBe(lastCommittedGeneration)
expect(partialGenerationVisible).toBe(false)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/worlds/checkpoint-store.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Write immutable generation data and verify digests before a recoverable commit pointer. Save every mounted state provider/dimension, not only overworld. Do not assume atomic rename across browser providers; recovery validates the prior complete manifest. Verify real region/player/provider round trips, including unknown tags and untouched terrain; retaining a fake opaque blob in an isolated snapshot test is insufficient. Coordinate provider autosave, player level.dat updates and every UI/timer entry point under one writer lease or equivalent transactional fence. Await durable flush/error reporting before acknowledging a generation. Exercise the actual storage adapter with competing tabs.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/worlds/checkpoint-store.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): F3 checkpoint-store`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task F4: Clone before migration and before any save writes

**Owner:** worlds; exclusive write set. **Readiness:** `specified`. **Hard prerequisites:** F3, R5.

**Files:**
- Create: src/parity/worlds/preflight.ts
- Create: src/parity/worlds/migrations.ts
- Modify: src/loadSave.ts:78
- Modify: src/react/SingleplayerProvider.tsx:124
- Test: `src/parity/worlds/world-preflight.test.ts`

**Interfaces:**
- Consumes: F3 CheckpointStore/recovery; R5 evaluateHostVersion(...); WorldPreflight.
- Produces: `preflightWorld(sourcePath: string, store: CheckpointStore, reports: CapabilityReport[]): Promise<WorldPreflight>; prepareWorld(plan: WorldPreflight, store: CheckpointStore): Promise<{ openPath: string; checkpoint: Checkpoint }> .`

- [ ] **Step 1: Write the failing test named `world-preflight`.** Fixture setup: Existing world has embedded Player and unknown bytes. Compatible path checkpoints before open. Migration writes only a unique copy. Inject quota, unknown schema, malformed metadata and failed verification. ZIP/HTTP/read-only input is never mutated. Required player and host scenarios: [export](2026-11-28-functional-review.md#export), [writers](2026-11-28-functional-review.md#writers). Verify the setup and pass conditions for each.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(originalAfter).toEqual(originalBefore)
expect(migrated.openPath).not.toBe(sourcePath)
expect(firstWritePath.startsWith(copyPath)).toBe(true)
expect(hostStartsAfterFailedPreflight).toBe(0)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/worlds/world-preflight.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Insert the shared gate after metadata read and before current player-data writes. Never relabel a save as conversion. The existing loadInMemorySave helper opens the original path and must not be treated as a backup. Keep copies hidden until verified.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/worlds/world-preflight.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): F4 world-preflight`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task F5: Attach an explicit session to the current local host

**Owner:** authority; exclusive write set. **Readiness:** `gated-capability`. **Hard prerequisites:** F1, F2, F3, R5.

**Files:**
- Create: src/parity/authority/hostAdapter.ts
- Create: src/parity/authority/actionChannel.ts
- Modify: src/createLocalServer.ts:5
- Modify: src/customChannels.ts:18
- Modify: src/gameUnload.ts:4
- Create: playwright.parity.config.ts
- Test: `src/parity/authority/host-session.test.ts`

**Interfaces:**
- Consumes: F1 registry, F2 transactions, F3 providers; RuntimeSession and StateEvent.
- Produces: `attachParityHost(server: unknown, graph: ResolvedGraph): Promise<RuntimeSession>; decodeAction(bytes: Uint8Array): Action.`

- [ ] **Step 1: Write the failing test named `host-session`.** Fixture setup: Two authorized local actors send duplicate/stale/unauthorized/malformed actions. A late join starts at revision 4 and converges through 6. An unloaded session rejects commands; registration cleanup returns to baseline. Required player and host scenarios: [voxel](2026-11-28-functional-review.md#voxel), [peers](2026-11-28-functional-review.md#peers). Verify the setup and pass conditions for each.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(duplicateResults[0]).toEqual(duplicateResults[1])
expect(unauthorized.accepted).toBe(false)
expect(joinedRevision).toBe(6)
expect(malformedMutationCount).toBe(0)
expect(finalListenerCount).toBe(initialListenerCount)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/authority/host-session.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Initialize authority before player actions; use typed messages in every transport context. Existing any[] channels and raw packet noops are not sufficient proof. Missing host capabilities block startup or require a reviewed pinned patch; never edit node_modules as the deliverable. Create playwright.parity.config.ts with explicit parity/**/*.spec.ts discovery and baseUrl http://localhost:8080, retaining relevant existing plugin setup. F6/F7 browser scenarios consume this config.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/authority/host-session.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): F5 host-session`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task F6: Prove a reference-confirmed processor through the full game

**Owner:** authority; exclusive write set. **Readiness:** `gated-reference`. **Hard prerequisites:** F5, P3, A3, S1, R2, A4, P4.

**Files:**
- Create: src/parity/content/referenceProcessor.ts
- Create: src/parity/authority/processorHarness.ts
- Create: e2e/parity/processor.spec.ts
- Test: `src/parity/authority/processor-slice.test.ts`

**Interfaces:**
- Consumes: F5 RuntimeSession, P3 ownership, A3 event playback, S1 resource services; sealed R2 processor fixture.
- Produces: `runProcessorFixture(session: RuntimeSession, fixture: ReferenceFixture): Promise<SimulationTrace>; registerReferenceProcessor(manifest: ModuleManifest, fixture: ReferenceFixture): OwnedHandle.`

- [ ] **Step 1: Write the failing test named `processor-slice`.** Fixture setup: Select the smallest installed processor with a sealed recipe/power/time fixture. Exercise actual slots, blocked output, transfer, GUI, sound/motion, save/reload, two clients, reconnect, disable/restore. Expected quantities/ticks come only from independent reference capture. Required player and host scenarios: [craft](2026-11-28-functional-review.md#craft). Verify the setup and pass conditions for each.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(actual.finalState).toEqual(reference.finalState)
expect(actual.events).toEqual(reference.expectedEvents)
expect(outputAfterReplayAndReload).toEqual(reference.outputOnce)
expect(afterReactivate).toEqual(beforeDisable)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/authority/processor-slice.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Complete a real vertical slice through existing host/UI/renderer, not a mocked window. Its identity is selected by sealed evidence, not a guessed source ID. Synthetic harness success does not close differential/browser acceptance.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/authority/processor-slice.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): F6 processor-slice`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task F7: Verify native-world support in real browser flows

**Owner:** worlds; exclusive write set. **Readiness:** `gated-capability`. **Hard prerequisites:** F3, F4, F5, R5.

**Files:**
- Create: e2e/parity/foundation.spec.ts
- Modify: parity/reference/host-matrix.json
- Create: src/parity/worlds/nativeWorldEvidence.ts
- Modify: src/builtinCommands.ts
- Test: `src/parity/worlds/native-world-conformance.test.ts`

**Interfaces:**
- Consumes: F3/F4/F5; R5 matrix; actual CreateWorldProvider/SingleplayerProvider paths. F5 playwright.parity.config.ts.
- Produces: `collectNativeWorldEvidence(version: string, artifacts: Record<string,string>): CapabilityReport.`

- [ ] **Step 1: Write the failing test named `native-world-conformance`.** Fixture setup: Create/open named test worlds through the real menus. Verify inventories, extra persisted dimension, player metadata, unknown bytes, interruption and copy migration. Run each intended supported version; unexecuted rows stay unsupported. Required player and host scenarios: [export](2026-11-28-functional-review.md#export). Verify the setup and pass conditions for each.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(reopenedContainers).toEqual(savedContainers)
expect(reopenedDimensions).toEqual(savedDimensions)
expect(originalDigestAfter).toBe(originalDigestBefore)
expect(unexecutedVersion.supported).toBe(false)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/worlds/native-world-conformance.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Unit-test report validation and introduce separate Playwright config so smoke-only specPattern does not hide new cases. Future browser command: pnpm exec playwright test --config playwright.parity.config.ts e2e/parity/foundation.spec.ts . Requires an authorized local server at port 8080. R5 initial matrix is not a prerequisite for its own future verification.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/worlds/native-world-conformance.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): F7 native-world-conformance`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

## Exit and self-review

Consumed signatures must match their producing task and the shared contracts. Close every Review Focus item in its owning test and retain raw evidence. Source/capability-gated acceptance cannot pass from synthetic fixtures alone. Dispatch only after real prerequisites pass, splitting broad family gates into the required leaf plans before execution.

This is a planning deliverable. No product file, asset, fixture, runtime, test harness or dependency named above was created or executed by writing it.


<!-- project-order:continue -->
> **CONTINUE — P1/P2 — Shared foundations and content support**
> Return to [PROJECT-ORDER](../PROJECT-ORDER.md#continue-from-here). Record converted/registered/accepted-in-game counts and evidence; take the next dependency-ready task or independent batch. After complete project acceptance, perform its serialized minor-version checkpoint, then continue to the next ready project. Do not push or treat this handoff as permission to implement.
<!-- project-order:continue-end -->
