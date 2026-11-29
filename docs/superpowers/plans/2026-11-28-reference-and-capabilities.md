<!-- project-order:start -->
> **PROJECT HANDOFF — P1/P2 — Shared foundations and content support**
> Read [PROJECT-ORDER](../PROJECT-ORDER.md) first: prioritize playable P1/P2/P3 progress, use at most two independent project branches, and preserve this document's prerequisites. This is navigation, not implementation authorization.
<!-- project-order:end -->

# Reference and Capability Closure Implementation Plan

> **Implementation status (2026-11-29):** R1 is implemented; R2–R5 remain gated on sealed reference captures. Done: R1 `1bfd350d`, F1 `4643e7d8`, F2 `10517181` (merged `fa09dc96`) on `codex/feature/p1-foundations`; see `docs/superpowers/workbenches/p1-foundations/STATE.md` for the live ledger. Test command from the worktree root: `node_modules/.bin/vitest run --config vitest.config.ts parity/<file>` (Vitest root is `src`, so filters begin `parity/`). Browser acceptance uses Playwright (`playwright.config.ts`, `testDir` `./e2e`); this repo has no `cypress/` directory.


> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Seal exact source/host fixtures and a denominator that cannot silently lose content.

**Architecture:** Use read-only source packets and disposable reference copies. Validate captures before any fixture becomes acceptance evidence.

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

- Incomplete/changed captures cannot be sealed (R1/R2).
- Nested versions, effective overrides and dependency consumers stay traceable (R3).
- Unknown generated objects cannot disappear from closure (R4).
- A chooser entry is not local-host conformance (R5).
- Independent source output must remain distinct from implementation output (R2/R4).

## File map

- **R1 — Pin immutable source packets and shared types:** `src/parity/contracts.ts`; `scripts/parity/sourcePacket.ts`; `parity/reference/schema.md`; test `src/parity/reference/source-packet.test.ts`.
- **R2 — Validate isolated runtime reference capture:** `scripts/parity/captureReference.ts`; `scripts/parity/sealCapture.ts`; `parity/reference/capture-protocol.md`; test `src/parity/reference/sealed-capture.test.ts`.
- **R3 — Resolve dependencies and asset permissions by consumers:** `scripts/parity/resolveDependencies.ts`; `parity/catalog/dependency-decisions.json`; `parity/catalog/asset-permissions.json`; test `src/parity/reference/dependency-decisions.test.ts`.
- **R4 — Build requirement identities and non-shrinking coverage:** `scripts/parity/buildRequirements.ts`; `src/parity/reference/coverageLedger.ts`; `parity/catalog/requirements.json`; test `src/parity/reference/requirement-ledger.test.ts`.
- **R5 — Record a host/version capability matrix:** `src/parity/reference/hostCapabilities.ts`; `parity/reference/host-matrix.json`; `scripts/parity/runHostFixtures.ts`; test `src/parity/reference/host-matrix.test.ts`.

## Tasks

### Task R1: Pin immutable source packets and shared types

**Owner:** reference; exclusive write set. **Readiness:** `specified`. **Hard prerequisites:** execution authorization and recorded repository baseline.

**Files:**
- Create: src/parity/contracts.ts
- Create: scripts/parity/sourcePacket.ts
- Create: parity/reference/schema.md
- Test: `src/parity/reference/source-packet.test.ts`

**Interfaces:**
- Consumes: Existing inventory.json, source-files.jsonl and repository-source-references.json at the accepted baseline.
- Produces: `buildSourcePacket(paths: string[], readBytes: (path: string) => Promise<Uint8Array>): Promise<{ files: Record<string,string>; digest: string }>; export shared data types from extension-contracts.md.`

- [ ] **Step 1: Write the failing test named `source-packet`.** Fixture setup: Two synthetic files a/b have known bytes. Reverse input order; then change one byte. Include a Unicode/spaced path and a reader spy that cannot write.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(first.digest).toBe(reordered.digest)
expect(changed.digest).not.toBe(first.digest)
expect(writeCalls).toHaveLength(0)
expect(Object.keys(first.files)).toEqual(['a','b'])
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/reference/source-packet.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Normalize relative paths, reject duplicates/conflicts, sort and hash exact bytes. Do not copy original assets into source control. Shared contracts contain data types, no filesystem/renderer/global implementation.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/reference/source-packet.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): R1 source-packet`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task R2: Validate isolated runtime reference capture

**Owner:** reference; exclusive write set. **Readiness:** `gated-reference`. **Hard prerequisites:** R1.

**Files:**
- Create: scripts/parity/captureReference.ts
- Create: scripts/parity/sealCapture.ts
- Create: parity/reference/capture-protocol.md
- Test: `src/parity/reference/sealed-capture.test.ts`

**Interfaces:**
- Consumes: R1 buildSourcePacket(...); Capture and ReferenceFixture from contracts.ts.
- Produces: `sealCapture(capture: Capture, readBytes: (path: string) => Promise<Uint8Array>): Promise<{ digest: string; fixtureIds: string[] }>; captureReference(requestPath: string): Promise<string>.`

- [ ] **Step 1: Write the failing test named `sealed-capture`.** Fixture setup: Synthetic complete/missing-page/incomplete/hash-mismatched captures. Later capture BOTH exact installations in disposable copies, excluding original worlds/accounts. Capture active registry IDs, generated recipes/tags, config precedence, dimensions, controls, containers, animations and integrations. Required player and host scenarios: [schematics](2026-11-28-functional-review.md#schematics), [coverage](2026-11-28-functional-review.md#coverage). Verify the setup and pass conditions for each.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(complete.fixtureIds.length).toBeGreaterThan(0)
await expect(missingPage).rejects.toThrow('incomplete-capture')
await expect(changedBytes).rejects.toThrow('digest-mismatch')
expect(sourceHashesAfter).toEqual(sourceHashesBefore)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/reference/sealed-capture.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Specify source-version exporters first, then implement the minimal exporters in a disposable toolchain after execution authorization. Record failed activation. Static filenames never substitute for a live dump.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/reference/sealed-capture.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): R2 sealed-capture`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task R3: Resolve dependencies and asset permissions by consumers

**Owner:** reference; exclusive write set. **Readiness:** `gated-reference`. **Hard prerequisites:** R2.

**Files:**
- Create: scripts/parity/resolveDependencies.ts
- Create: parity/catalog/dependency-decisions.json
- Create: parity/catalog/asset-permissions.json
- Test: `src/parity/reference/dependency-decisions.test.ts`

**Interfaces:**
- Consumes: R2 sealed captures; dependency-recon.json, dependency-coverage.json; DependencyDecision and AssetRecord.
- Produces: `validateDependencyDecisions(rows: DependencyDecision[], expected: ExpectedCoverage): { complete: boolean; unresolved: string[] }; classifyAssetPermission(record: AssetRecord): "admitted" | "blocked".`

- [ ] **Step 1: Write the failing test named `dependency-decisions`.** Fixture setup: Shared library with two consumers; two nested selected versions; absent optional endpoint; code-only implementation dependency; an asset with no permission evidence. Required player and host scenarios: [coverage](2026-11-28-functional-review.md#coverage). Verify the setup and pass conditions for each.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(shared.providerId).toBe('test:inventory')
expect(unresolved.complete).toBe(false)
expect(unresolved.unresolved).toContain('test:missing-provider')
expect(noPermission).toBe('blocked')
expect(missingSecondEdge.unresolved).toContain(secondEdgeId)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/reference/dependency-decisions.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Retain occurrence IDs and consumed semantics when consolidating Java implementations into services. Explicitly classify disabled Oculus, shader/resource packs and installer caches. Unresolved rights stay blocking for applicable asset claims.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/reference/dependency-decisions.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): R3 dependency-decisions`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task R4: Build requirement identities and non-shrinking coverage

**Owner:** reference; exclusive write set. **Readiness:** `gated-reference`. **Hard prerequisites:** R2, R3.

**Files:**
- Create: scripts/parity/buildRequirements.ts
- Create: src/parity/reference/coverageLedger.ts
- Create: parity/catalog/requirements.json
- Test: `src/parity/reference/requirement-ledger.test.ts`

**Interfaces:**
- Consumes: R2 captures, R3 decisions; Requirement and RunEvidence.
- Produces: `buildRequirements(captures: Capture[], prior: Requirement[], expected: ExpectedCoverage): Requirement[]; evaluateCoverage(candidate: CandidateScope, expected: ExpectedCoverage, requirements: Requirement[], evidence: RunEvidence[]): { required: number; passed: number; openIds: string[] }.`

- [ ] **Step 1: Write the failing test named `requirement-ledger`.** Fixture setup: Two active objects, one inactive entry, broken quest data and a generated recipe. Evidence has one pass, one blocked and one not-run. Add an object to a later sealed generation. Required player and host scenarios: [coverage](2026-11-28-functional-review.md#coverage). Verify the setup and pass conditions for each.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(summary.passed).toBe(1)
expect(summary.openIds).toContain('test:blocked')
expect(summary.openIds).toContain('test:not-run')
expect(next.required).toBeGreaterThan(previous.required)
expect(twoAddedOneLost.openIds).toContain(lostId)
expect(staleEvidence.openIds).toContain(currentId)
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/reference/requirement-ledger.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Assign IDs by source/object/state/axis. Retain aliases/dispositions and reject stale or orphan evidence. Report each acceptance axis independently; never compute gameplay completion from resource file counts. Independently enumerate source subjects, edges and required axes. Reconcile the 787 nonpackage artifact records, 233 recursive nodes, 339 declarations, 587 overlap groups, 136 native paths and 14 aliases by identity. Retain old IDs with evidenced transitions.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/reference/requirement-ledger.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): R4 requirement-ledger`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

### Task R5: Record a host/version capability matrix

**Owner:** reference; exclusive write set. **Readiness:** `gated-reference`. **Hard prerequisites:** R1.

**Files:**
- Create: src/parity/reference/hostCapabilities.ts
- Create: parity/reference/host-matrix.json
- Create: scripts/parity/runHostFixtures.ts
- Test: `src/parity/reference/host-matrix.test.ts`

**Interfaces:**
- Consumes: R1 baseline; CapabilityReport. F7 later contributes actual native-browser reports.
- Produces: `evaluateHostVersion(version: string, reports: CapabilityReport[]): { supported: boolean; missing: string[] }; runHostFixtures(requestPath: string): Promise<CapabilityReport[]>.`

- [ ] **Step 1: Write the failing test named `host-matrix`.** Fixture setup: 1.18 with no evidence; a menu-only newer version; a synthetic version with all required reports. Axes: persistent containers, registries, player metadata, dimensions, codecs, reload and rendering paths.

Include these assertions, binding result/reference names to the described independent fixture and adapter calls:

```ts
expect(noEvidence.supported).toBe(false)
expect(menuOnly.supported).toBe(false)
expect(complete.supported).toBe(true)
expect(partial.missing).toContain('persistent-container')
```

- [ ] **Step 2: Verify the named test fails before implementation.** Run: `pnpm exec vitest run parity/reference/host-matrix.test.ts --reporter=verbose`. Expected: a named assertion/absent-export failure on the unimplemented contract. A runner/setup failure is not a valid red test. Nothing has been executed during planning.

- [ ] **Step 3: Implement the produced interface in the listed owner files.** Keep the source default, dropdown suggestions and host declarations separate. Preserve visible choices with accurate support state. Initial matrix is unverified; F7 can add results later, avoiding a dependency cycle.

- [ ] **Step 4: Verify the deliverable.** Run `pnpm exec vitest run parity/reference/host-matrix.test.ts --reporter=verbose` again; expected: every case in this file PASS, with raw output retained. Run the stated real browser/reference checks where applicable and affected existing regressions. A missing independent fixture, capability or actual-device result keeps that acceptance axis blocked even if the unit harness passes.

- [ ] **Step 5: Review, record and commit only after execution is authorized.** Retain input digests, changed files, assertions/capture results, open requirement IDs and owned-resource counts. Stage only listed files and the task test; use commit subject `feat(parity): R5 host-matrix`. Critical state/physics/network results require independent acceptance before dependents dispatch. No commit is performed in planning.

## Exit and self-review

Consumed signatures must match their producing task and the shared contracts. Close every Review Focus item in its owning test and retain raw evidence. Source/capability-gated acceptance cannot pass from synthetic fixtures alone. Dispatch only after real prerequisites pass, splitting broad family gates into the required leaf plans before execution.

This is a planning deliverable. No product file, asset, fixture, runtime, test harness or dependency named above was created or executed by writing it.


<!-- project-order:continue -->
> **CONTINUE — P1/P2 — Shared foundations and content support**
> Return to [PROJECT-ORDER](../PROJECT-ORDER.md#continue-from-here). Record converted/registered/accepted-in-game counts and evidence; take the next dependency-ready task or independent batch. After complete project acceptance, perform its serialized minor-version checkpoint, then continue to the next ready project. Do not push or treat this handoff as permission to implement.
<!-- project-order:continue-end -->
