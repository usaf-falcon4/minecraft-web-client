<!-- project-order:start -->
> **PROJECT HANDOFF — P1/P2 — Foundations and continuing modpack content**
> Read [PROJECT-ORDER](../PROJECT-ORDER.md) first: prioritize playable P1/P2/P3 progress, use at most two independent project branches, and preserve this document's prerequisites. This is navigation, not implementation authorization.
<!-- project-order:end -->

# Verification, Performance, Release and Future Extensions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make completion reproducible and prove upgrades and new extensions.

**Architecture:** Collect raw deterministic state/visual/performance evidence and evaluate independent acceptance. Exercise the complete local package, real devices and a separate API consumer.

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

- Predicted FPS is not measured frame/tick evidence (V1).
- Fast but changed outcomes fail optimization (V2).
- LAN joining needs no public signaling (V3).
- Permission/context failure is not working proximity voice (V4).
- Partial upgrade, missing assets and incompatible modules fail safely (V5/V6).

## File map

- **V1 — Measure real frame/tick/queue/resource traces:** `src/parity/verification/telemetry.ts`; `scripts/parity/summarizeRun.ts`; `parity/reference/workload-envelope.json`; `src/benchmark.ts:124`; `cypress/e2e/rendering_performance.spec.ts`; test `src/parity/verification/run-telemetry.test.ts`.
- **V2 — Gate performance without changing gameplay outcomes:** `src/parity/verification/performanceGate.ts`; `parity/reference/performance-budgets.json`; `cypress/e2e/parity/performance.spec.ts`; test `src/parity/verification/performance-gates.test.ts`.
- **V3 — Prove disconnected-LAN pairing and convergence:** `src/parity/authority/localPairing.ts`; `cypress/e2e/parity/local-multiplayer.spec.ts`; `src/customChannels.ts`; `src/localServerMultiplayer.ts:52`; `src/index.ts:531`; `src/react/PauseScreen.tsx:23`; `server.js`; `src/parity/verification/convergence.ts`; test `src/parity/verification/local-multiplayer.test.ts`.
- **V4 — Verify an offline proximity-voice transport:** `src/voice/localVoiceTransport.ts`; `src/voice/voiceChat.ts`; `src/voice/voiceSpatializer.ts`; `cypress/e2e/parity/local-voice.spec.ts`; test `src/parity/verification/local-voice.test.ts`.
- **V5 — Seal local release closure, upgrades and rollback:** `scripts/parity/release/sealRelease.ts`; `src/parity/verification/releaseGate.ts`; `cypress/e2e/parity/offline-release.spec.ts`; `parity/catalog/releases.json`; `parity/reference/production-offline-protocol.md`; test `src/parity/verification/release-gate.test.ts`.
- **V6 — Prove an independent extension through public APIs:** `parity/examples/independent-extension/manifest.json`; `parity/examples/independent-extension/README.md`; `src/parity/verification/extensionConformance.ts`; `cypress/e2e/parity/extension.spec.ts`; `src/parity/content/examples/independentExtension.ts`; test `src/parity/verification/extension-conformance.test.ts`.

## Tasks

### Task V1: Measure real frame/tick/queue/resource traces

**Owner:** verification; exclusive write set. **Readiness:** `specified`. **Hard prerequisites:** F6.

**Files:**
- Create: src/parity/verification/telemetry.ts
- Create: scripts/parity/summarizeRun.ts
- Create: parity/reference/workload-envelope.json
- Modify: src/benchmark.ts:124
- Modify: cypress/e2e/rendering_performance.spec.ts
- Test: `src/parity/verification/run-telemetry.test.ts`

**Interfaces:**
- Consumes: F6 slice; actual host/renderer timestamps; SimulationTrace/RunEvidence.
- Produces: `summarizeRun(frameIntervalsMs: number[], tickDurationsMs: number[]): { frameP95: number; frameP99: number; tickP95: number; tickP99: number }; recordRunEvidence(input: RunEvidence): RunEvidence.`

- [ ] **Step 1: Write the failing test named `run-telemetry`.** Fixture setup: Hand-computed nearest-rank arrays, empty/truncated samples and worker-loss gaps. Later collect 10-minute warmed named workloads with actual device/browser/viewport/digests and raw traces. Required player and host scenarios: [capacity](2026-11-28-functional-review.md#capacity), [soak](2026-11-28-functional-review.md#soak). Verify the setup and pass conditions for each.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(summarizeRun([10,20,30,40,50],[1,2,3,4,5])).toEqual({frameP95:50,frameP99:50,tickP95:5,tickP99:5})
expect(emptyTrace).toThrow('insufficient-samples')
expect(predictedFpsOnly.result).not.toBe('pass')
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/verification/run-telemetry.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Instrument real frame intervals, ticks, queues, animation and memory ownership. Account worker/WASM/audio/GPU/native separately. Existing predicted FPS/no-threshold checks remain baseline tools, not acceptance. Fix delayed sample scheduling so the measured window is real elapsed gameplay, with timestamps retained rather than a loop of end-of-delay samples.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/verification/run-telemetry.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): V1 run-telemetry`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task V2: Gate performance without changing gameplay outcomes

**Owner:** verification; exclusive write set. **Readiness:** `gated-capability`. **Hard prerequisites:** V1, C4, P6.

**Files:**
- Create: src/parity/verification/performanceGate.ts
- Create: parity/reference/performance-budgets.json
- Create: cypress/e2e/parity/performance.spec.ts
- Test: `src/parity/verification/performance-gates.test.ts`

**Interfaces:**
- Consumes: V1 telemetry, C4 combined fixtures, P6 streaming/P3 ownership.
- Produces: `evaluatePerformance(metrics: Record<string,number>, budgets: Record<string,number>, stateMatchesReference: boolean): { pass: boolean; failures: string[] }.`

- [ ] **Step 1: Write the failing test named `performance-gates`.** Fixture setup: Provisional desktop frame p95 <=20ms/p99 <=33.3ms; applicable simulation 20Hz and tick p95 <40ms/p99 <50ms over a 10-minute warmed scenario. Run same outcomes before/after optimization and 20 lifecycle cycles; test frameP95=20/frameP99=33.3 with tickP95=39/tickP99=49 passes, while tickP95=40 fails. Metric keys are frameP95, frameP99, tickP95 and tickP99. Required player and host scenarios: [capacity](2026-11-28-functional-review.md#capacity), [soak](2026-11-28-functional-review.md#soak). Verify the setup and pass conditions for each.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(fastButWrong.pass).toBe(false)
expect(overBudget.failures).toContain('frameP95')
expect(atFrameLimit.pass).toBe(true)
expect(atStrictTickLimit.pass).toBe(false)
expect(afterOptimizationState).toEqual(beforeOptimizationState)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/verification/performance-gates.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Copy every provisional budget/operator/unit/device assumption from performance research into the budget file, then calibrate on named devices. Include factory/ships/destruction/computers/ecology/inventory/combined scenes. Use performance skill only after reproducible adapters exist; publish capacity/preset limits.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/verification/performance-gates.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): V2 performance-gates`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task V3: Prove disconnected-LAN pairing and convergence

**Owner:** verification; exclusive write set. **Readiness:** `gated-capability`. **Hard prerequisites:** F5, P6.

**Files:**
- Create: src/parity/authority/localPairing.ts
- Create: cypress/e2e/parity/local-multiplayer.spec.ts
- Modify: src/customChannels.ts
- Modify: src/localServerMultiplayer.ts:52
- Modify: src/index.ts:531
- Modify: src/react/PauseScreen.tsx:23
- Modify: server.js
- Create: src/parity/verification/convergence.ts
- Test: `src/parity/verification/local-multiplayer.test.ts`

**Interfaces:**
- Consumes: F5 RuntimeSession, P6 closure; existing openToWanAndCopyJoinLink(writeText, doCopy), getJoinLink(), closeWan(), connectToPeer(peerId, options) in src/localServerMultiplayer.ts.
- Produces: `createLocalPairing(sessionId: string): Promise<{ localAddress: string; close(): Promise<void> }>; verifyConvergence(traces: SimulationTrace[]): boolean.`

- [ ] **Step 1: Write the failing test named `local-multiplayer`.** Fixture setup: Two actual local clients with internet/public signaling blocked; duplicate/stale actions, late join, reconnect and mixed machine/ship state. Record actual local-network browser policy on named devices. Required player and host scenarios: [peers](2026-11-28-functional-review.md#peers). Verify the setup and pass conditions for each.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(externalSignalingRequests).toHaveLength(0)
expect(verifyConvergence(traces)).toBe(true)
expect(duplicateOutputCount).toBe(1)
expect(listenersAfterClose).toBe(0)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/verification/local-multiplayer.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Integrate local signaling into the existing Node local-serving process in server.js and the current pause/join flow. Replace default/public PeerJS signaling and ICE dependencies in the required LAN path; preserve optional remote behavior separately. Bind session ownership/cleanup to F5. No extra service launcher is permitted. Verify secure-context and local-network behavior on named devices before support claims.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/verification/local-multiplayer.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): V3 local-multiplayer`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task V4: Verify an offline proximity-voice transport

**Owner:** verification; exclusive write set. **Readiness:** `gated-reference`. **Hard prerequisites:** V3, R2.

**Files:**
- Create: src/voice/localVoiceTransport.ts
- Modify: src/voice/voiceChat.ts
- Modify: src/voice/voiceSpatializer.ts
- Create: cypress/e2e/parity/local-voice.spec.ts
- Test: `src/parity/verification/local-voice.test.ts`

**Interfaces:**
- Consumes: V3 pairing; existing LiveKit-oriented voice/spatializer and microphone-consent flow; R2 source audibility.
- Produces: `createLocalVoiceTransport(pairingAddress: string): Promise<{ connect(): Promise<void>; setMuted(muted: boolean): void; close(): Promise<void> }> .`

- [ ] **Step 1: Write the failing test named `local-voice`.** Fixture setup: Two LAN peers: source positional/distance/occlusion behavior, mute/PTT, permission denied, no microphone, reconnect/teardown with public media blocked. Verify secure-context/local-network constraints on real devices. Required player and host scenarios: [sound](2026-11-28-functional-review.md#sound). Verify the setup and pass conditions for each.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(publicMediaRequests).toHaveLength(0)
expect(deniedState).toBe('unavailable-permission')
expect(mutedOutgoingTracks).toBe(0)
expect(activeTracksAfterClose).toBe(0)
expect(audibility).toEqual(referenceAudibility)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/verification/local-voice.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Add a local transport adapter preserving consent/spatialization and optional remote route separation. No mandatory extra service launch. A synthetic audio/UI test cannot establish actual microphone acceptance.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/verification/local-voice.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): V4 local-voice`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task V5: Seal local release closure, upgrades and rollback

**Owner:** verification; exclusive write set. **Readiness:** `gated-capability`. **Hard prerequisites:** R4, P6, F4, C2, C3, C4, C5, V2, V3, V4, V6, F7, S2, S6, S7.

**Files:**
- Create: scripts/parity/release/sealRelease.ts
- Create: src/parity/verification/releaseGate.ts
- Create: cypress/e2e/parity/offline-release.spec.ts
- Create: parity/catalog/releases.json
- Create: parity/reference/production-offline-protocol.md
- Test: `src/parity/verification/release-gate.test.ts`

**Interfaces:**
- Consumes: R4 coverage, P6 offline, F4 migration, C2–C5 content, V2–V4 real workload/network evidence. V6 independent extension conformance is required before final sealing.
- Produces: `sealRelease(candidate: CandidateScope, expected: ExpectedCoverage, requirements: Requirement[], evidence: RunEvidence[], graph: ResolvedGraph): { publishable: boolean; blockers: string[]; digest: string | null }.`

- [ ] **Step 1: Write the failing test named `release-gate`.** Fixture setup: Complete fixture versus missing font/WASM, rights block, untested animation, failed combined gate, corrupted upgrade and cache eviction. Cold/warm launch uses complete local installation with internet disconnected before start. Missing independent extension-conformance evidence must also block final seal. Required player and host scenarios: [survival](2026-11-28-functional-review.md#survival), [recovery](2026-11-28-functional-review.md#recovery), [navigation](2026-11-28-functional-review.md#navigation), [schematics](2026-11-28-functional-review.md#schematics), [circuit](2026-11-28-functional-review.md#circuit), [voxel](2026-11-28-functional-review.md#voxel), [export](2026-11-28-functional-review.md#export), [cold](2026-11-28-functional-review.md#cold), [peers](2026-11-28-functional-review.md#peers), [sound](2026-11-28-functional-review.md#sound), [coverage](2026-11-28-functional-review.md#coverage), [merge](2026-11-28-functional-review.md#merge), [capacity](2026-11-28-functional-review.md#capacity), [writers](2026-11-28-functional-review.md#writers), [craft](2026-11-28-functional-review.md#craft), [soak](2026-11-28-functional-review.md#soak). Verify the setup and pass conditions for each.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(notRun.publishable).toBe(false)
expect(rightsBlocked.publishable).toBe(false)
expect(missingBundle.publishable).toBe(false)
expect(originalAfterFailedUpgrade).toEqual(beforeUpgrade)
expect(allRequiredEvidence.publishable).toBe(true)
expect(missingExtensionEvidence.publishable).toBe(false)
expect(missingProgramReceipt.publishable).toBe(false)
expect(wrongBuildReceipt.publishable).toBe(false)
expect(missingScenario.publishable).toBe(false)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/verification/release-gate.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Seal receipts with source/code/data/asset/tool digests and version/device limits. Publishable means internally eligible, not permission to publish/share/deploy. Public delivery remains separately authorized and rights-dependent. Compare the independent expected task, program, requirement and functional scenario ID sets against signed-off results for this candidate. Include all 135 original work-package acceptance statements. Record a disposition with evidence for every conditional axis. Check production distribution in a separate real-browser session outside Cypress.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/verification/release-gate.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): V5 release-gate`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task V6: Prove an independent extension through public APIs

**Owner:** verification; exclusive write set. **Readiness:** `gated-capability`. **Hard prerequisites:** F5, P6, A4, F4, F6, P4, P5.

**Files:**
- Create: parity/examples/independent-extension/manifest.json
- Create: parity/examples/independent-extension/README.md
- Create: src/parity/verification/extensionConformance.ts
- Create: cypress/e2e/parity/extension.spec.ts
- Create: src/parity/content/examples/independentExtension.ts
- Test: `src/parity/verification/extension-conformance.test.ts`

**Interfaces:**
- Consumes: F1–F5 authority/providers; P1–P6 packages; A4 presentation; accepted ABI v1 after first slice.
- Produces: `verifyExtensionConformance(manifest: ModuleManifest, evidence: RunEvidence[]): { conformant: boolean; failures: string[] }.`

- [ ] **Step 1: Write the failing test named `extension-conformance`.** Fixture setup: Independent implementer makes synthetic block/item, persistent container/processor, event/pose and config only through public interfaces. Test ABI mismatch, save/rejoin/two clients, 20 lifecycle cycles, missing provider and rollback.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(baseGameLoopEdits).toHaveLength(0)
expect(afterReenable).toEqual(beforeDisable)
expect(incompatibleAbi.conformant).toBe(false)
expect(finalOwnedCounts).toEqual(baselineOwnedCounts)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/verification/extension-conformance.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Use synthetic original artwork. Capture author friction and fix contract gaps before claiming extensibility. No private globals/test-only mutation paths. Final release closure must include this conformance evidence.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/verification/extension-conformance.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): V6 extension-conformance`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

## Exit and self-review

Consumed signatures must match their producing task and the shared contracts. Close every Review Focus item in its owning test and retain raw evidence. Source/capability-gated acceptance cannot pass from synthetic fixtures alone. Dispatch only after real prerequisites pass, splitting broad family gates into the required leaf plans before execution.

This is a planning deliverable. No product file, asset, fixture, runtime, test harness or dependency named above was created or executed by writing it.


<!-- project-order:continue -->
> **CONTINUE — P1/P2 — Foundations and continuing modpack content**
> Return to [PROJECT-ORDER](../PROJECT-ORDER.md#continue-from-here). Record converted/registered/accepted-in-game counts and evidence; take the next dependency-ready task or independent batch. After complete project acceptance, perform its serialized minor-version checkpoint, then continue to the next ready project. Do not push or treat this handoff as permission to implement.
<!-- project-order:continue-end -->
