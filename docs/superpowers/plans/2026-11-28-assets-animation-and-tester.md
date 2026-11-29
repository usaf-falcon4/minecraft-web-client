<!-- project-order:start -->
> **PROJECT HANDOFF — P1/P2 — Shared foundations and content support**
> Read [PROJECT-ORDER](../PROJECT-ORDER.md) first: prioritize playable P1/P2/P3 progress, use at most two independent project branches, and preserve this document's prerequisites. This is navigation, not implementation authorization.
<!-- project-order:end -->

# Assets, Animation and Runtime Tester Implementation Plan

> **Implementation status (2026-11-29):** Not started; hard prerequisites R1/R3 and A1 onward apply. Done: R1 `1bfd350d`, F1 `4643e7d8`, F2 `10517181` (merged `fa09dc96`) on `codex/feature/p1-foundations`; see `docs/superpowers/workbenches/p1-foundations/STATE.md` for the live ledger. Test command from the worktree root: `node_modules/.bin/vitest run --config vitest.config.ts parity/<file>` (Vitest root is `src`, so filters begin `parity/`). Browser acceptance uses Playwright (`playwright.config.ts`, `testDir` `./e2e`); this repo has no `cypress/` directory.


> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prove original appearance and motion in the actual renderer.

**Architecture:** Reuse eligible renderer loaders and movement hooks; add source conversion, authority-driven events and a tester. Keep authoring/video tools outside gameplay.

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

- Every asset needs provenance, permissions and editable source (A1).
- Parsing does not prove pivots, UV, alpha or transforms (A2/A6).
- Replay/rejoin cannot repeat one-shot effects or gameplay (A3).
- Off-thread backends need their own installed handlers (A4).
- Skins, armor, attachments and passengers must compose (A5).

## File map

- **A1 — Admit assets with provenance and shared ownership:** `scripts/parity/assets/admitAsset.ts`; `src/parity/presentation/assetCatalog.ts`; `parity/catalog/assets.json`; test `src/parity/presentation/asset-provenance.test.ts`.
- **A2 — Convert geometry and verify source render semantics:** `scripts/parity/assets/convertModel.ts`; `src/parity/presentation/modelAdapters.ts`; `parity/reference/model-fixtures.json`; test `src/parity/presentation/model-conversion.test.ts`.
- **A3 — Sample state-driven poses and deduplicate effects:** `src/parity/presentation/animationState.ts`; `src/parity/presentation/effectEvents.ts`; `src/entityMovementAnimationPipeline.ts`; `src/entities.ts`; test `src/parity/presentation/animation-events.test.ts`.
- **A4 — Bridge presentation in main and worker renderers:** `src/parity/presentation/rendererBridge.ts`; `src/parity/presentation/renderMessages.ts`; `src/appViewer.ts:111`; `src/appViewerLoad.ts:10`; test `src/parity/presentation/renderer-bridge.test.ts`.
- **A5 — Compose skins, equipment, seats and moving attachments:** `src/parity/presentation/equipmentPose.ts`; `src/mountedPlayerState.ts`; `src/boatRenderHints.ts`; `src/sounds/soundsMap.ts`; test `src/parity/presentation/equipment-composition.test.ts`.
- **A6 — Build the real asset/animation conformance tester:** `src/react/ParityAssetTester.tsx`; `src/react/ParityAssetTesterProvider.tsx`; `src/parity/presentation/testerCases.ts`; `e2e/parity/assets.spec.ts`; test `src/parity/presentation/asset-tester.test.ts`.

## Tasks

### Task A1: Admit assets with provenance and shared ownership

**Owner:** presentation; exclusive write set. **Readiness:** `specified`. **Hard prerequisites:** R1, R3.

**Files:**
- Create: scripts/parity/assets/admitAsset.ts
- Create: src/parity/presentation/assetCatalog.ts
- Create: parity/catalog/assets.json
- Test: `src/parity/presentation/asset-provenance.test.ts`

**Interfaces:**
- Consumes: R1 pinned bytes; R3 rights decisions; AssetRecord.
- Produces: `admitAsset(record: AssetRecord, bytes: Uint8Array): { admitted: boolean; reasons: string[] }; deduplicateAssets(records: AssetRecord[]): { digests: string[]; owners: Record<string,string[]> }.`

- [ ] **Step 1: Write the failing test named `asset-provenance`.** Fixture setup: Two byte-identical assets have distinct owners; third same filename has changed bytes. Missing permissions/authoring source and incorrect derived digest block admission.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(dedup.digests).toHaveLength(2)
expect(sharedOwners.sort()).toEqual(['test:a','test:b'])
expect(noPermission.admitted).toBe(false)
expect(badDigest.admitted).toBe(false)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/presentation/asset-provenance.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Retain source paths, role/material/tint/alpha, conversion settings and edit sources. Deduplicate bytes, not behavior identities. Use asset-production/vendoring skills at later execution only when invoking those workflows.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/presentation/asset-provenance.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): A1 asset-provenance`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task A2: Convert geometry and verify source render semantics

**Owner:** presentation; exclusive write set. **Readiness:** `gated-reference`. **Hard prerequisites:** A1, R2.

**Files:**
- Create: scripts/parity/assets/convertModel.ts
- Create: src/parity/presentation/modelAdapters.ts
- Create: parity/reference/model-fixtures.json
- Test: `src/parity/presentation/model-conversion.test.ts`

**Interfaces:**
- Consumes: A1 admitted assets; R2 sealed view/model fixtures.
- Produces: `convertModel(record: AssetRecord, bytes: Uint8Array): Promise<{ geometryBytes: Uint8Array; metadata: Record<string,unknown> }>; validateModelFixture(actual: unknown, reference: ReferenceFixture): string[].`

- [ ] **Step 1: Write the failing test named `model-conversion`.** Fixture setup: OBJ/glTF/Bedrock, Java-generated or MCHeli geometry and unsupported format. Independent expected extents/pivots/UV samples/tints/alpha/emission, first/third-person views and source captures.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(bounds).toEqual(referenceBounds)
expect(uvSamples).toEqual(referenceUvSamples)
expect(unsupportedFormat).toThrow('unsupported-model-format')
expect(runtimeComparisonFailures).toEqual([])
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/presentation/model-conversion.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Build format-specific adapters; glTF parsing does not imply Java/Molang/GeckoLib support. Blockbench helps UV/pivot/rig inspection. Editor preview alone is not runtime acceptance.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/presentation/model-conversion.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): A2 model-conversion`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task A3: Sample state-driven poses and deduplicate effects

**Owner:** presentation; exclusive write set. **Readiness:** `specified`. **Hard prerequisites:** F5, A2.

**Files:**
- Create: src/parity/presentation/animationState.ts
- Create: src/parity/presentation/effectEvents.ts
- Modify: src/entityMovementAnimationPipeline.ts
- Modify: src/entities.ts
- Test: `src/parity/presentation/animation-events.test.ts`

**Interfaces:**
- Consumes: F5 StateEvent; A2 clips; Pose.
- Produces: `samplePose(events: StateEvent[], renderTick: number): Pose; createEffectConsumer(sessionGeneration: string): { consume(events: StateEvent[]): StateEvent[]; release(): void }.`

- [ ] **Step 1: Write the failing test named `animation-events`.** Fixture setup: Per-entity action stream aim/reload/interrupt/fire; reject mixed-entity input; duplicate fire event; new session generation; snapshot mid-reload. Compare same tick sampled at 30/144 FPS; hide/show entity during animation.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(effectIds).toEqual(['test:fire-1'])
expect(poseAt30fps).toEqual(poseAt144fps)
expect(authorityMutationCalls).toBe(0)
expect(restoredPose).toEqual(snapshotPose)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/presentation/animation-events.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Authority owns action timing and outcomes; rendering interpolates samples. Bound event dedup by session/entity ID and retain ongoing loop/procedural phase. Run existing player-movement regression tests with affected changes.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/presentation/animation-events.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): A3 animation-events`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task A4: Bridge presentation in main and worker renderers

**Owner:** presentation; exclusive write set. **Readiness:** `specified`. **Hard prerequisites:** A1, A2, A3, P3.

**Files:**
- Create: src/parity/presentation/rendererBridge.ts
- Create: src/parity/presentation/renderMessages.ts
- Modify: src/appViewer.ts:111
- Modify: src/appViewerLoad.ts:10
- Test: `src/parity/presentation/renderer-bridge.test.ts`

**Interfaces:**
- Consumes: A1/A2 catalog, A3 poses, P3 OwnedHandle; active minecraft-renderer boundaries from source ledger.
- Produces: `installPresentationBridge(backend: unknown, graph: ResolvedGraph): Promise<OwnedHandle>; encodePose(pose: Pose): Uint8Array; decodePose(bytes: Uint8Array): Pose.`

- [ ] **Step 1: Write the failing test named `renderer-bridge`.** Fixture setup: Pose with attachments round-trips worker messages. Compare install/dispose outputs in main/off-thread paths; lose/restart worker. Ensure transferred buffers do not detach still-owned state. Required player and host scenarios: [voxel](2026-11-28-functional-review.md#voxel). Verify the setup and pass conditions for each.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(decodePose(encodePose(pose))).toEqual(pose)
expect(mainIds).toEqual(workerIds)
expect(recoveredIds).toEqual(mainIds)
expect(ownedStateReadable).toBe(true)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/presentation/renderer-bridge.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Recreate handlers per context from serializable definitions. Use active renderer, not unused viewer code. Missing APIs require a durable pinned patch and both backend tests. Namespace-aware models/audio must replace hardcoded minecraft-only lookup.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/presentation/renderer-bridge.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): A4 renderer-bridge`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task A5: Compose skins, equipment, seats and moving attachments

**Owner:** presentation; exclusive write set. **Readiness:** `gated-reference`. **Hard prerequisites:** A3, A4, S3.

**Files:**
- Create: src/parity/presentation/equipmentPose.ts
- Modify: src/mountedPlayerState.ts
- Modify: src/boatRenderHints.ts
- Modify: src/sounds/soundsMap.ts
- Test: `src/parity/presentation/equipment-composition.test.ts`

**Interfaces:**
- Consumes: A3/A4 presentation; S3 coordinate transforms; source equipment/skin fixtures.
- Produces: `composeEquipmentPose(base: Pose, equipmentIds: string[], bodyKind: "classic" | "slim"): Pose; composeMountedPose(player: Pose, bodyTransform: number[], seatTransform: number[]): Pose.`

- [ ] **Step 1: Write the failing test named `equipment-composition`.** Fixture setup: Classic/slim bodies wear armor/accessories and hold a weapon on a rotated moving seat. Test reload/unequip, skin change, death, dimension transfer, disable and rejoin. Expected transforms use independently computed matrices.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(worldTransform).toEqual(expectedMatrixProduct)
expect(slimPose.attachments).toEqual(expectedAttachments)
expect(unequippedEffectCount).toBe(0)
expect(rejoinedEquipment).toEqual(savedEquipment)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/presentation/equipment-composition.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Compose authoritative seat/equipment transforms once; retain tints and source view differences. Matrix tests complement actual renders; neither substitutes for the other.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/presentation/equipment-composition.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): A5 equipment-composition`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task A6: Build the real asset/animation conformance tester

**Owner:** presentation; exclusive write set. **Readiness:** `gated-capability`. **Hard prerequisites:** A4, A5, R4.

**Files:**
- Create: src/react/ParityAssetTester.tsx
- Create: src/react/ParityAssetTesterProvider.tsx
- Create: src/parity/presentation/testerCases.ts
- Create: e2e/parity/assets.spec.ts
- Test: `src/parity/presentation/asset-tester.test.ts`

**Interfaces:**
- Consumes: A1–A5 adapters; R4 Requirement/RunEvidence; existing UI and renderer.
- Produces: `buildTesterCases(requirements: Requirement[]): { id: string; fixtureId: string; views: string[] }[]; recordTesterEvidence(caseId: string, artifacts: Record<string,string>): RunEvidence.`

- [ ] **Step 1: Write the failing test named `asset-tester`.** Fixture setup: Block variants/items, gun interruption, mob blends, machinery phase, rotor/turret, passenger, skins/armor, sounds/particles and GUI. Missing required view/asset or uncaptured comparison cannot pass.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(missingView.result).not.toBe('pass')
expect(missingAsset.result).toBe('blocked')
expect(noCapture.result).toBe('not-run')
expect(complete.requirementIds).toContain(expectedId)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/presentation/asset-tester.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Use real previews, pose scrubbing, source comparison and bounds/pivots, with captured evidence. No fake renderer. Impeccable applies to later tester/settings UI; optional Remotion/infographic/caption tools present real captures without proving game animation.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/presentation/asset-tester.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): A6 asset-tester`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

## Exit and self-review

Consumed signatures must match their producing task and the shared contracts. Close every Review Focus item in its owning test and retain raw evidence. Source/capability-gated acceptance cannot pass from synthetic fixtures alone. Dispatch only after real prerequisites pass, splitting broad family gates into the required leaf plans before execution.

This is a planning deliverable. No product file, asset, fixture, runtime, test harness or dependency named above was created or executed by writing it.


<!-- project-order:continue -->
> **CONTINUE — P1/P2 — Shared foundations and content support**
> Return to [PROJECT-ORDER](../PROJECT-ORDER.md#continue-from-here). Record converted/registered/accepted-in-game counts and evidence; take the next dependency-ready task or independent batch. After complete project acceptance, perform its serialized minor-version checkpoint, then continue to the next ready project. Do not push or treat this handoff as permission to implement.
<!-- project-order:continue-end -->
