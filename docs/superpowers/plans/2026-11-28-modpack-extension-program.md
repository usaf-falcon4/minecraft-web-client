<!-- project-order:start -->
> **PROJECT HANDOFF — P1/P2 — Foundations and continuing modpack content**
> Read [PROJECT-ORDER](../PROJECT-ORDER.md) first: prioritize playable P1/P2/P3 progress, use at most two independent project branches, and preserve this document's prerequisites. This is navigation, not implementation authorization.
<!-- project-order:end -->

# Offline Modpack Extension Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend the existing game with both installed collections in one offline world, with reversible feature selection and evidence for every parity claim.

**Architecture:** Retain the browser shell and renderer, adding owned content modules around explicit authority, persistence, resource, animation and physics services. Prove foundations with one complete slice before bulk conversion. The original installations supply reference behavior; their Java binaries are not browser gameplay modules.

**Tech Stack:** Existing TypeScript/React, Flying Squid adapter, minecraft-renderer, BrowserFS, workers, Vitest and Cypress. Browser physics/Lua implementations remain gated selections; no new runtime library is selected by this plan.

**Spec:** [Accepted design](../specs/2026-11-28-offline-modpack-extension-design.md); [eight-choice approval](../../modpack-parity-spec/evidence/design-approval.json).

**Acceptance:** [Agent acceptance guide](../../modpack-parity-spec/AGENT_ACCEPTANCE_GUIDE.md) specifies the evidence required for the full outcome and the first source-to-web pilots.

## Global Constraints

- This is an extension of the current game, rather than a new launcher or a separate game product.
- Complete local gameplay must be offline-capable.
- Voltz and Create machinery belong together in the same world.
- Game-level checkboxes should enable or disable feature sets.
- The work currently authorized is research, design and planning. Game implementation has not been requested.
- Preserve disabled content and world progress; apply stateful changes through a verified checkpoint/reload.
- Existing native web-game worlds are in scope; migration uses a verified separate copy and preserves original bytes.
- Original Forge saves and direct Forge-server compatibility are separate future tracks.
- Never turn unknown, blocked, inaccessible or untested requirements into passing results.
- Original content parameters come from pinned runtime fixtures. Synthetic test numbers below test contracts, not original mod formulas.

Read the [independent player and web-client review](2026-11-28-functional-review.md) for the sixteen required scenarios, source findings and pass conditions. The [scenario index](2026-11-28-functional-cases.json) and [work-package acceptance map](2026-11-28-program-task-map.json) supply the release checklist.

## Review Focus

1. Source capture interrupted or partial: refuse to seal the reference, rather than shrinking the denominator. Owned by R2/R4.
2. Quota/crash during migration: retain the original, hide incomplete copies and recover the previous committed generation. Owned by F3/F4.
3. Disable while a player is in a dimension, a passenger is moving or work is pending: relocate safely or defer, with no duplicated output. Owned by P4/S3.
4. Rejoin, worker restart or packet replay: reconstruct state without awarding an item or replaying a one-shot effect twice. Owned by F5/A3/V3.
5. An offline machine has no internet, public signaling or previously warmed browser cache: local content and applicable LAN paths still work. Owned by P6/V3/V4.

## What is approved, and what is still unknown

All eight product choices in the visual review were accepted. Approval is sufficient to write these plans; it does not authorize execution. Implementation steps below are all unchecked.

The static research is extensive, but live registries, generated formulas, private services and difficult numerical behavior have not been captured or tested. Consequently this is a complete program route with concrete foundation tasks and **gated content expansion**, not a claim that every runtime object already has a fully specified coding ticket. No finish date, person-month total or numerical probability is justified yet.

## Plan set and file ownership

Read [contracts and task rules](2026-11-28-extension-contracts.md) before any subsystem plan. These are proposed implementation interfaces, not APIs that already exist.

| Plan | Responsibility and future files | Entry gate | Exit evidence |
|---|---|---|---|
| [Reference R1–R5](2026-11-28-reference-and-capabilities.md) | `scripts/parity/`, `src/parity/reference/`, `parity/reference/` | Execution separately authorized | Sealed runtime/host reference; active object denominator; dependency dispositions |
| [Authority and worlds F1–F7](2026-11-28-authority-and-worlds.md) | `src/parity/authority/`, `src/parity/worlds/`; narrow existing host/save integration | R1 for synthetic contracts; R2/R5 before native support claims | Persistent containers, safe migration, dimensions, full reference-confirmed slice |
| [Packages and lifecycle P1–P6](2026-11-28-packages-offline-lifecycle.md) | `src/parity/packages/`, `src/parity/offline/`, `src/react/FeatureSets*` | R3; F3 before stateful activation | Verified local closure, consistent toggles, rollback, bounded ownership |
| [Assets and animation A1–A6](2026-11-28-assets-animation-and-tester.md) | `scripts/parity/assets/`, `src/parity/presentation/`, `src/react/ParityAssetTester*` | R2/R3; use synthetic fixtures before asset admission | Provenance, runtime render/animation fixtures, skins, tester, disposal |
| [Shared simulations S1–S7](2026-11-28-shared-simulation-gates.md) | `src/parity/simulation/`, worker adapters | Reference fixtures and authority contracts; independent probes may precede integration | Resource/kinetic/physics/Lua/projectile/environment capability evidence |
| [Content and integrations C1–C5](2026-11-28-content-and-integrations.md) | `src/parity/content/`, `parity/catalog/`, integration fixtures | Sealed references and passed service endpoints | Per-object plans and verified combined families; all 163 source dossiers reconciled |
| [Verification and release V1–V6](2026-11-28-verification-release-extension.md) | `src/parity/verification/`, `scripts/parity/release/`, Cypress parity scenarios | Instrumentation begins with first slice; release waits for all required evidence | Named supported workloads, offline/LAN proof, recovery and independent extension |

`parity/` is the proposed checked-in data/fixture namespace. `src/parity/` contains future implementation and unit tests. Neither is created by this planning turn. Private capture bundles, original game copies and generated trial output belong in ignored `.tmp/parity/` during execution; rights-cleared fixtures only enter source control.

## Start-to-finish sequence

- [ ] **Gate A — Reference and capability contract:** R1–R5. Confirm active content and exact configs. Preserve the static inventory as historical evidence. Produce a fixture for every capability that could force an architectural change.
- [ ] **Gate B — Foundation:** F1–F5, S1 and P1–P4; run A1–A4 and S2/S3/S5 as bounded independent investigations. Every unsupported host path fails before writes or registration.
- [ ] **Gate C — First integrated slice:** F6/F7 + P5/P6 + A6 + V1. One confirmed processor must transfer items/resources, present a real UI and animation, save, rejoin, disable and restore without loss. Two clients exercise authority where applicable.
- [ ] **Gate D — Shared behavior:** S1–S7, A4/A5. Freeze service ABI v1 only after differential fixtures pass. Failed physics or Lua gates block their dependent modules, while independent ready modules continue.
- [ ] **Gate E — Full collections:** C1–C5, using every component dossier and all sixteen historical program phases. Expand sealed objects into small plans; no entire mod is a single ticket. Start combined integration tests as soon as endpoints exist.
- [ ] **Gate F — Release closure:** V1–V6. Run every required lifecycle/configuration class, offline/LAN path, save migration, visual/behavior fixture and named workload. Publish failures and capacity limits. Prove a new extension through public contracts.

Gate IDs are dependency milestones, not calendar phases. Performance, recovery and integration verification start early and repeat only when affected changes justify it.

## Dispatch and short-lived agents

Use the [execution ledger](../../modpack-parity-spec/EXECUTION_LEDGER.md) to record assignments, review outcomes and the next action. Its update protocol keeps parent tasks and acceptance evidence synchronized.

Recommendation for future authorized implementation: subagent-driven work, with one integrator and at most three concurrent specialists under the current four-slot limit. Shared registries/save/protocol contracts have a single owner. Two tasks may run together only when their consumed interfaces are frozen and their write sets are disjoint.

- A useful task packet carries one task ID, plan/spec links, input digests, exact owned files, consumed/produced signatures, assertions, command and expected result.
- Each worker is told it is not alone and must preserve others' changes. Stop at an interface conflict and return an evidence-backed proposal to the integrator.
- Planning estimate: a discovery/review packet is usually 20–45 minutes; a focused implementation packet 45–120 minutes. These are sizing guides, not promises. Split a task if it needs multiple independently rejectable deliverables.
- Reference batches, homogeneous assets, one animation family, one adapter or a regression fixture are parallel candidates. Foundation migrations, ID allocation and message schemas are coordinated serial work.
- Each completed packet returns changed files, input versions, command/output evidence, unresolved requirements and next owner. Critical state/physics/multiplayer work gets independent review.
- Any future skill that requires additional permissions is handled at execution time, within the user's actual authorization. No skill invocation installs, generates, deploys or runs a reference game during planning.

## Traceability and full-scope closure

[Program mapping](2026-11-28-program-task-map.json) assigns all 135 existing work packages to these subsystem tasks. [Component dispatch index](2026-11-28-component-dispatch-index.json) retains all 163 physical components and their 1,467 existing closure steps. It is a dispatch index, not 1,467 ready-to-run implementation tickets.

R4 and C1 require runtime-confirmed object/config/animation/integration IDs before creating leaf plans. Every leaf retains its component, source fixture, dependency services, asset provenance, expected outcomes and all relevant acceptance axes. Inactive and broken data receive explicit dispositions; they are never silently removed or used to import unrelated modpacks.

Completion requires all required IDs and active integration edges to have accepted evidence. Static coverage, behavior, appearance, motion, distribution rights, lifecycle, offline operation, native saves and supported capacity are separate statuses. A blocker in any required axis prevents the corresponding parity claim.

## Verification conventions

Commands in subsystem tasks are **future commands**, not reports of checks already run. Vitest's configured root is `src`, so filters use `parity/...` rather than `src/parity/...`. Existing source tests use Vitest `test`/`expect`; retain that pattern. Run a named failing test, implement the narrow deliverable, then run that test and affected existing regression checks.

Future Cypress parity cases use a separate `cypress.parity.config.ts`, because the existing configuration selects only smoke or performance specs. Name explicit scenario files and use an already running local test server at `http://localhost:8080`; do not assume an arbitrary dev port or a public service. Actual offline distribution tests use the packaged local build, not a dev server that fetches dependencies.

At future integration checkpoints run `pnpm exec tsc --noEmit`, relevant lint and affected unit/e2e checks. Compare baseline failures at the recorded commit; do not claim an unrelated existing failure was introduced or silently waive a new failure. No dependency install, build or game test has been run for this plan.

## Planning verification

The [self-review](2026-11-28-plan-self-review.md) maps every design section to task ownership and records remaining discovery limits. [Document integrity verification](planning-verification.json) checks task dependencies, write-set sequencing, source anchors, local links and complete program/component mapping. These are planning checks, not game validation.

## Handoff

The subsequent [reference-capture handoff](../../modpack-parity-spec/REFERENCE_CAPTURE_HANDOFF.md) records observations from disposable Forge worlds and maps unfinished capture work to the next agents. Consult it before dispatching R2, R3, R4 or C1. Authorization for these runs covered reference research.

The design has been approved for planning. Read the individual plans and the mapping/evidence limitations before authorizing execution. The recommended execution method is recorded above; implementation still waits for an explicit new instruction. A planning approval cannot be interpreted as permission to build the first slice.


<!-- project-order:continue -->
> **CONTINUE — P1/P2 — Foundations and continuing modpack content**
> Return to [PROJECT-ORDER](../PROJECT-ORDER.md#continue-from-here). Record converted/registered/accepted-in-game counts and evidence; take the next dependency-ready task or independent batch. After complete project acceptance, perform its serialized minor-version checkpoint, then continue to the next ready project. Do not push or treat this handoff as permission to implement.
<!-- project-order:continue-end -->
