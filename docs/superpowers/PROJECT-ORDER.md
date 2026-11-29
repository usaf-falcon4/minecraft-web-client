# Project order and delivery handoff

> **P1 STATUS (2026-11-29):** implementation is authorized for local commits on `codex/feature/p1-foundations` only; push, publication and main integration are not authorized. R1, F1 and F2 are implemented; see [the P1 workbench state](workbenches/p1-foundations/STATE.md).

> **START HERE:** Read this index before dispatching a Superpowers project. Planning/continuation instructions do not authorize product implementation, deployment or a remote push. The current work is documentation only.

> **WORLD RESEARCH UPDATE:** Seeded living worlds, entity/world/audio configuration and the CLI/in-game seed explorer now have researched specs and a staged plan (170 source references; all 65 Java 1.21.4 biome declarations summarized). These remain planning-only. Keep exact-version reference and source-access gates ahead of implementation; source metadata is not complete behavior or runtime parity. The detailed documents are integrated through the separate seeded-world research branch; reconcile that accepted documentation into this planning branch before dispatch.

## Delivery priority

Show playable progress early. Priorities **P1, P2 and P3** take precedence over social features and agent infrastructure. Use bounded working releases rather than waiting for every mod or the entire collection to be complete. Full parity retains its original denominator and acceptance rules.

| Order | Project / entry plan | Why this order and expected value relative to effort | Next |
|---|---|---|---|
| P1 | **Foundations and one complete playable slice** — [authority/worlds](plans/2026-11-28-authority-and-worlds.md), [reference](plans/2026-11-28-reference-and-capabilities.md), [packages/lifecycle](plans/2026-11-28-packages-offline-lifecycle.md), [assets/tester](plans/2026-11-28-assets-animation-and-tester.md) | Highest reuse: safe saves, authority, offline loading and real asset/behavior registration. Demonstrate one usable object/processor instead of an invisible framework-only release. | P2 |
| P2 | **Voltz + Create content, delivered in batches** — [program](plans/2026-11-28-modpack-extension-program.md), [content](plans/2026-11-28-content-and-integrations.md) | Immediate recognizable game progress: working skins, objects, sounds, movement and applicable HP/stats. Repeated small batches expose gaps early and make progress visible. | P3 for dependent ship work; independent P2 batches continue |
| P3 | **Eureka / Valkyrien Skies ships** — [program](plans/2026-11-28-eureka-ships-program.md) | Distinctive playable movement, interaction and persistence. Reuse P1 contracts; prove physics/assembly gates before scaling ships. | P4 |
| P4 | **Physics effects and environment** — [program](plans/2026-11-28-physics-mod-program.md) | Visible richness; reuse proven event/simulation boundaries instead of introducing competing physics infrastructure. Cosmetic and authoritative mechanics stay distinct. | P5 |
| P5 | **Communications** — [plan](plans/2026-11-28-game-communications.md) | Teams/text/independent voice first, optional adaptive video after audio. Useful multiplayer improvement after the prioritized core-game work. | P6 |
| P6 | **Agent Society** — `plans/2026-11-28-agent-society-program.md` | Agents enter an already richer world. First release remains the bounded dedicated-host/three-agent M1, not an entire autonomous village. | Reassess backlog |

ROI is qualitative engineering/product prioritization, not measured money, dates or guaranteed effort. P6 documentation is currently being authored separately; its owner must apply this handoff policy when those files land. Do not overwrite or copy another agent's uncommitted drafts.

P2 is a continuing delivery stream: begin independent content after P1; do not wait for all P2 content to finish before P3/P4. Resume ship/physics-dependent P2 families after their prerequisites pass. P2's full-project completion/minor-version checkpoint waits for all required content and integration evidence, even if P3/P4 finish first. Project priority is not permission to ignore dependency order.

## Show progress with accepted in-game batches

### Environment and world-generation extension projects

The proposed [world ecology/generation program](plans/2026-11-28-world-ecology-program.md) adds separately owned W0 world-policy/geofences, W1 surface geography, W2 entities/population, W3 Overworld underground/caves and W4 Nether projects behind shared extension contracts. See [research and architectural boundaries](specs/2026-11-28-world-ecology-and-generation-research.md). These support P1/P2 content and P3 terrain/water consumers; they do not silently renumber priorities or authorize five concurrent projects. Underground means Overworld caves, not a new dimension. Habitat, occurrence and behavior evidence join appearance/asset counts in every relevant progress card.

Add the following dependency-ordered workstreams within that P1/P2 environment program. Existing P1–P6 priorities remain intact; independent content batches can continue. These are separately bounded scopes, not automatic extra concurrent projects:

| Sequence | New scope / entry document | Dependency and owner boundary |
|---|---|---|
| ENV-A | Seed/version/content identity and Java reference feasibility — `plans/2026-11-28-seeded-living-worlds.md`, W0 | First: reconcile P1/S7 authority, dimension and existing save/storage owners; locate target 1.21.4 oracle/runtime and owned generator source |
| ENV-B | Seeded surface/caves/topography and world extent — same plan, W1 | After ENV-A; shared generation provider owns all terrain stages, coordinates and publication; caves remain Overworld work |
| ENV-C | Entity/world configuration contracts — `specs/2026-11-28-world-configuration-design.md` | After ENV-A; define territory/habitat, frequency/spread/speed, HP, home/town, equipment/loot and reactions. S7 owns authoritative scheduler/state; config adds schemas and admitted epochs, not another simulation |
| ENV-D | Bounded inhabitants, reactions, animation and environmental audio — seeded-world plan W2 | After ENV-B and relevant ENV-C capabilities; manual weather presentation only. Biome playlists/tracks and event sounds consume existing audio playback; hearing/vibration stays authoritative |
| ENV-E | Seed explorer CLI and in-game locator — `specs/2026-11-28-seed-explorer-package-design.md`, E0–E3 | Admission after ENV-A; query core after ENV-B. One read-only provider for CLI/game, bounded work and predicted/observed status; no live-world mutation or implicit Bedrock support |
| ENV-F | Structures/treasure/towns, natural weather/world processes, dimensions and combined packs — seeded-world W3–W6 | Expand detailed leaf plans after references/contracts close. Preserve both source-pack evidence and one original combined browser profile; apply existing underground/Nether project ownership |

Naming crosswalk: the ecology program's W0–W4 are **project IDs**; the seeded-living-world plan's W0–W6 are **delivery milestones**. They are not interchangeable dispatch IDs. Use ENV sequence plus exact entry document and contract owner in handoffs. Config and explorer specifications include subsystem roadmaps; later leaf implementation plans still require their stated gates. Resource data, completeness and agent-readiness entries live under `research/2026-11-28-seeded-living-worlds/` after documentation integration.

Freeze a bounded, homogeneous source batch, usually 10–25 assets/objects where the pipeline supports that unit. “20 working objects” is a useful delivery example, not a quota that permits cherry-picking or shrinking scope. Start with reference-supported, independently testable content.

| Delivery | Player-visible evidence |
|---|---|
| Skins / appearance | Select/equip, correct mapping/materials, reload and remote-player appearance where applicable |
| Objects / blocks / items | Registered in the game, obtain/place/use/interact as applicable, correct bounds/model and persistence |
| Sounds | Correct event, audible playback, volume/distance/stop behavior and no duplicate or orphan playback |
| Movement / animation | Triggered in-game under actual gameplay, correct lifecycle/pose and compatible authority/reconnect behavior |
| HP / stats / damage | Authoritative values, correct applicable damage/state changes, UI agreement, save/rejoin and multiplayer where relevant |

For each batch publish a small progress card: source/mod/profile, frozen selected IDs, **extracted/converted count**, **registered count**, **working-and-accepted count**, required behavior/visual axes, evidence links, blockers and next batch. Example: “20 selected; 20 converted; 14 accepted in-game; 6 blocked on movement authority.” Never report this as “20 working” or full mod completion.

Capture through the served player's normal entry point. Include the relevant skin/object/sound/movement/stat behavior, save/reload and lifecycle checks. Do not require HP for an inert texture or pretend an unknown Java behavior is passing. Acceptance applicability comes from the frozen source/reference contract, not from convenience.

JAR bytes still move exclusively through modpipe; worker and judge remain separate; restricted assets/captures remain ignored. Static extraction/build acceptance is distinct from in-game behavior acceptance. Preserve all source rights, denominators and strict-tier requirements.

## Up to two full projects at once

Use [prepare-new-workbench](../../.agents/skills/prepare-new-workbench/SKILL.md) and the [execution/review protocol](WORKBENCH-WORKFLOW.md) to initialize and resume project state, task leases and all review gates. Harness → orchestrator → short-lived dedicated task agents is the execution hierarchy; this roadmap determines priority, not permission to start code.

Two active projects are allowed when independent; concurrency is an option, not a quota.

| Stage | Recommended pair | Constraint |
|---|---|---|
| Before P1 completes | P1 playable foundation + P2 reference/static asset preparation | P2 cannot claim in-game readiness before registration/authority exists |
| P1 contracts accepted | P2 independent content batches + P3 bounded ship feasibility/implementation | Separate write ownership; P3 consumes frozen P1 contracts |
| Ship/shared simulation ready | P2 content + P4 effects | No competing owner of physics/event contracts; gate dependencies first |
| Later | P5 communications + P6 dedicated-host work, if capacity permits | Shared identity/host interfaces must be frozen and changes serialized |

Each active project has its own `codex/feature/<project>` orchestrator/project branch and project-local `.worktrees/<project>/`; milestone branches derive from it and task branches derive from their milestone. A single-milestone feature may explicitly alias feature and milestone integration. Maintain durable state with owner, branch, baseline SHA, owned files, consumed contract version, next visible demo and blockers. Initially no implementation projects are marked active by this document.

Assign disjoint files/modules. Workers are not alone and must preserve others' edits. Shared registries, saves, packet/schema contracts, dependency manifests and renderer interfaces have one integrator/owner; serialize changes or land a small shared prerequisite first. Do not integrate two conflicting framework changes merely because they are on different branches. Each milestone independently passes its review/test gate before integration; the combined build gets relevant integration checks.

When a project is blocked, advance a ready independent batch on the other branch and record the blocker. Do not silently substitute an easier denominator, claim unknown behavior is working, or run beyond authorization.

## Version checkpoint after each project

After a complete project meets its full acceptance scope and the independent milestone gate accepts, advance the **actual release version** once: `X.Y.Z → X.(Y+1).0`. Record project ID, completed scope, accepted SHA, prior/new version, checks and player-visible release notes. Preserve the project's existing version source/release policy; `package.json` currently says `0.0.0-dev`, which is not evidence of an approved release baseline.

Accepted intermediate batches may receive patch releases according to the existing release policy. Do not minor-bump for documentation, extraction-only progress, an unfinished project or every task. A deliberately bounded standalone delivery project may receive its own minor only if its identity/scope was declared before work and its complete acceptance passes; never rename tasks into projects just to manufacture progress.

Concurrent projects do not reserve competing version numbers. Allocate the next minor serially at accepted release/integration time. If P3 finishes while full P2 remains open, record P3's actual release first; keep P2's remaining scope and later minor checkpoint intact. This index makes no version/package/tag change and authorizes no push or publication.

## Top and bottom instructions in project documents

Top: link to this index, identify the project, entry prerequisites and current authorization. Bottom: return to this index, record progress/acceptance/version checkpoint and select the next dependency-ready task/project. Specifications, contracts and historical reviews are supporting documents, not separate release projects.

Signed communications documents retain their original reviewed text between clearly marked navigation wrappers. Their historical acceptance covers that body, not an invented signature on later roadmap additions. Apply this convention to future owner-authored P6 documents when they are integrated.

## Continue from here

> **END / NEXT:** If implementation is authorized, start or resume P1's smallest playable slice, while optionally assigning independent P2 reference/static preparation on a separate branch. If P1 has accepted evidence, select the next ready P2 batch and/or P3 slice. Record the next owner, exact entry file, prerequisites and demo. After full-project acceptance, perform its serialized minor-version checkpoint and continue to the next ready priority above. If authorization or a hard dependency is missing, leave an explicit handoff and stop dependent execution. No remote push is authorized by this index.

> **WORLD RESEARCH NEXT:** Reconcile the accepted seeded-world documentation, then prepare ENV-A's bounded reference/identity assignment when authorized. Preserve the no-code research boundary until implementation is explicitly requested. Record config/playlist and explorer dependencies above; do not count all-biome declarations as all reactions/animations implemented, reserve extra concurrent projects, minor-bump for this documentation, or publish packages from this handoff.
