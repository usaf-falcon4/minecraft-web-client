<!-- project-order:start -->
> **PROJECT HANDOFF — P1/P2 — Shared foundations and content support**
> Read [PROJECT-ORDER](../PROJECT-ORDER.md) first: prioritize playable P1/P2/P3 progress, use at most two independent project branches, and preserve this document's prerequisites. This is navigation, not implementation authorization.
<!-- project-order:end -->

# Planning self-review and coverage

Date: November 28, 2026. This is the writing-plans self-review, not a new independent builder review, game test or benchmark. The earlier design received its separate fresh builder check. The user agreed to all eight visual-review choices; game implementation remains unauthorized.

## Design-to-task coverage

| Accepted design section | Owning tasks and evidence obligation |
|---|---|
| Intent and confirmed requirements | Program global constraints; P5/P6, C2/C3/C4, V3/V4 |
| Design choices accepted for planning | Approval record; P2–P5; F4/F7; R5; program scope boundary |
| Goals and limits | R4/C1 denominators; C2–C5 full catalog; V5 release closure |
| Evidence and current foundation | R1/R5 source baseline; F2/F3/F5 container/host/provider gaps |
| Approaches and recommendation | Program architecture; F5 adapter gate; no required hosted fallback |
| Runtime architecture | F1/F2/F5 public authority; P1–P3 ownership; A4 worker presentation; S3/S5 isolated runtimes |
| Feature sets and dependency behavior | R3, P1–P5; S1 recipe selection; C4 endpoint-conditioned integrations |
| Content identity and compatibility | F1 aliases; R2 effective source data; A1 digest dedup; C3 overrides |
| Persistence and feature changes | F3/F4/F7; P4/P5 dormant retention, checkpoints and relocation |
| Offline distribution and local identity | P6 closure; C5 local service dispositions; V3/V4 actual LAN/media; V5 rights-aware local package |
| Assets and animation | A1–A6; S3 transforms; F6 real slice; asset/animation tester |
| Gameplay coverage and integration | R4/C1 expansion; C2/C3 collection families; C4 mandatory combined fixtures |
| Performance and correctness | V1/V2 actual telemetry; S1–S7 preserved outcomes; F2/F3 conservation/recovery |
| Delivery sequence and gates | Program Gates A–F and task DAG; C1 before leaf dispatch; V5 final seal |
| Short-lived specialists and extension support | Program dispatch rules; task-owned write sets; V6 separate API consumer |
| What is left to the builder | Explicit capability decisions R5/S3/S5; C1 sealed object expansion; no guessed backend/formula |
| Review and next step | Plan handoff for review; execution requires a separate user instruction |

The subsequent [functional review](2026-11-28-functional-review.md) adds player journeys, corrects task dependencies and gives each historical obligation a primary owner.

## Step, type and ownership review

- Each of the 42 tasks names its future files, consumed/produced signatures, primary fixture/assertions, Vitest filter, five checkable steps and relevant real-world evidence gate.
- Future Vitest commands honor the repository's `src` root. Future browser cases use a separately owned parity configuration because the existing configuration selects smoke/performance files only.
- Shared serializable data is defined once in the contracts document. Service-specific interfaces live in their owning files. Test result variable names bind to the task's described fixture; snippets are assertion specifications, not complete runnable test files created during this planning turn.
- Effect consumers have owned session lifecycle instead of an unbounded global dedup set. A deferred lifecycle plan has an explicit status. A common family-closure evaluator belongs to C1 rather than requiring Create modules to import a Voltz implementation.
- F5 owns the parity browser configuration before F6/F7 need it. F6 consumes A4 renderer installation, P4 lifecycle and S1 transfer. V6 extension conformance precedes the final V5 seal, avoiding a release/conformance cycle.
- Repeated edits to host/channel/settings files are serialized by ownership and actual prerequisites; shared runtime contracts are never concurrent uncoordinated write sets.
- Existing local multiplayer seams are now identified: `src/localServerMultiplayer.ts` exposes `openToWanAndCopyJoinLink`, `getJoinLink`, `closeWan` and `connectToPeer`; `src/index.ts` and the pause screen consume them. Current PeerJS defaults/fallbacks do not prove offline LAN. V3 integrates local signaling into the existing local-serving process, and V4 addresses the existing LiveKit-oriented voice boundary.

## Remaining limitations, deliberately visible

The 135 program work packages and all 163 component dossiers are mapped. Their 1,467 closure steps remain expandable gates. Exact generated objects, effective formulas/configuration, per-object rig/clip states and integration conditions require original-runtime capture. It would be inaccurate to claim complete leaf-level planning for those unobserved values.

R2/R4/C1 close that gap through explicit deliverables and deterministic expansion, before dependent coding packets can dispatch. Broad family gates such as C2/C3 and S6/S7 must be split into those bounded packets; a sample object or a parent task title cannot count as full-family implementation.

Physics/Lua compatibility, source rights, inaccessible services and named-device capacity are unresolved engineering/evidence conditions. Browser secure-context and actual-device LAN/microphone constraints remain required tests. These are not reasons to drop source requirements or substitute hosted gameplay.

No product code, tester, asset converter, game fixture, runtime exporter, simulation, network service or packaging implementation has been built. No game run, dependency installation, build, runtime test or benchmark has been performed for these plans. Document integrity verification is recorded separately in `planning-verification.json`.


<!-- project-order:continue -->
> **CONTINUE — P1/P2 — Shared foundations and content support**
> Return to [PROJECT-ORDER](../PROJECT-ORDER.md#continue-from-here). Record converted/registered/accepted-in-game counts and evidence; take the next dependency-ready task or independent batch. After complete project acceptance, perform its serialized minor-version checkpoint, then continue to the next ready project. Do not push or treat this handoff as permission to implement.
<!-- project-order:continue-end -->
