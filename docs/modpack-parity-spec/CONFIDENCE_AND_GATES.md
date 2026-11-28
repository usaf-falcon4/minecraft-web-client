# Minecraft feasibility confidence and decision gates

## Current assessment

We have a credible route to a substantial, extensible and faithful web recreation. We do not yet have evidence to promise literal 100% parity across both installed packs, every original asset/service, original Forge servers and every device. The largest uncertainty is whether the host capabilities, replacement physics, executable computers, persistence and multiplayer can reproduce the reference together at acceptable cost.

These confidence bands are engineering judgments based on static research, the inspected host architecture and two independent planning reviews on November 28, 2026. They are not calibrated probabilities, benchmark results or completion percentages. No game prototype or performance experiment has been run for this plan.

The subsequent three-part source audit narrows this assessment. Existing browser and renderer reuse is well supported, but native local gameplay readiness is lower than a generic plugin API suggests: the default chest handler is unfinished, default dimension persistence is incomplete, and inspected legacy serialization does not establish lossless mod-data round trips. Treat medium-high confidence in a faithful recreation as conditional on passing these foundation gates, not a readiness rating for the current local server. See [current-state findings](CURRENT_STATE_AND_EXTENSION_PLAN.md).

## Confidence by outcome

**High confidence: finite catalogs and standard content infrastructure.** Source indexing, coverage ledgers, package manifests, asset inspection, ordinary block/item/GUI geometry, textures and common player skins are well-understood work. Rights and source availability can still block use of particular original assets. High confidence in implementing a pipeline is not high confidence that every source format is already understood.

**Medium-high confidence: substantial industrial and building gameplay.** Recipes, storage, ordinary machines, equipment, materials, decorative catalogs and explicit dependency services have plausible implementation patterns. Breadth, historical version differences and cross-mod conditions make this a large program rather than a quick import. Confidence assumes a frozen reference and enough engineering/content/QA effort to close the resulting backlog.

**Medium confidence: shared runtime correctness and desktop capacity.** Module loading/unloading, state retention, multiplayer authority, Create kinetics/contraptions and executable OpenComputers are feasible directions that need integrated evidence. Code/closures can remain resident after a registry is removed; worker isolation or world restart boundaries may be necessary. Acceptable desktop performance applies to named scenes/devices and supported capacities, not arbitrary worlds.

**Medium-low confidence: close equivalence in the hardest simulations.** Valkyrien/Clockwork physics, contacts on moving voxel structures, large destruction events, extensive mob AI and exact world-generation equivalence have significant numerical, ordering and computational risks. Matching a few attractive scenes would not settle these risks.

**Low or undetermined confidence: literal complete parity today.** Original modded Java saves, original Forge-server interoperability, private official-server changes, inaccessible cosmetic/service catalogs, exact original shader output and full strict visuals on mobile have unresolved evidence, technical or access conditions. The accepted design places original Java saves and direct Forge-server interoperability on separate future tracks; they are not prerequisites for the current local extension release. Applicable private behavior, unavailable assets/services and strict appearance claims remain unresolved until evidenced; uncertainty does not quietly remove those requirements.

The overall confidence is therefore conditional: medium-high for a capable faithful recreation, medium for a robust integrated desktop product before prototypes, and low/undetermined for an unconditional 100% claim. Do not average those bands into a misleading single percentage.

## Assumptions supporting the assessment

- The target is the inspected minecraft-web-client checkout, now confirmed by the user. Audit current source and local changes before execution because the research commit can become stale.
- Web-native modules replace required Java/JNI behavior locally; a remote authority is not an acceptable fallback for required offline gameplay. Failed local feasibility blocks the affected claim until resolved.
- Original installations remain pinned reference fixtures. The required product is one expanded current game with combined content and explicit source-to-host mappings, not separate mandatory profiles.
- Reference access, source/asset permissions and service access are obtained where required. Alternatives must be labelled as alternatives in the relevant parity dimension.
- Time and staffing estimates follow runtime enumeration and feasibility. Adding agents improves throughput for separable work; it does not prove an unresolved architecture.

## Gates that change confidence

**G0 Reference and host audit.** P00-01 through P00-08 establish exact runtime objects, active conditions, configs, animation states and integration edges, plus a source-linked audit of host gaps. Raise confidence when the same fixtures are reproducible and the denominator stops changing unexpectedly. Lower confidence when crucial private behavior, code-generated content or vanilla host contracts remain unavailable. Hold only the affected branch while independent work can proceed.

**G1 Physics.** P01-01 and P01-02 compare one body, collision, buoyancy/stabilization, passenger and transformed interaction against pinned reference traces. Pass requires predeclared error tolerances and a supported workload budget. Failure means revising the backend/deployment or reporting the unresolved divergence before producing bulk vehicle assets.

**G2 Computers.** P01-03 checks a real boot program, coroutine/timer ordering, component call and persistent disk through save/resume. Pass requires source-compatible behavior for the selected Lua profile and bounded execution. Failure blocks computer-dependent progression and control integrations, not unrelated decorative content.

**G3 Authority and lifecycle.** P01-04 and P01-05 prove an authoritative custom container plus lossless checkpoint/disable/restore. Pass includes cancelled pending work, retained unknown data and owned-resource cleanup. Failure blocks large stateful content integration until transactions, isolation or restart policies are fixed.

The first container fixture must establish a real persistent vanilla container before relying on custom machine windows. Save fixtures must cover dimension/provider ownership and unknown data. Original worlds remain read-only in experiments until their relevant codec passes; 1.7.10 and modern 1.19.2 import obligations require separate evidence.

**G4 End-to-end slice.** P01-07 joins one machine, resource transfer, real UI, two clients, save/reload and disable/reactivation. This is required before committing to a large general tooling/content pipeline. Isolated subsystem demonstrations do not satisfy it.

**G5 Offline and applicable network capabilities.** P01-08 audits the complete local dependency closure and meaningful local/LAN counterparts, including disconnected-LAN world joining and proximity voice. Original Forge-server and Java-save interchange are separate future extensions. No public signaling, hosted voice, online account or CDN may be required for local play. Original service interoperability and inaccessible catalogs retain separate statuses rather than false parity claims. Combined content is mandatory and cannot receive a not-requested disposition.

**G6 Content and animation closure.** Every runtime-confirmed object, animation state and active integration edge has reference, implementation and independent acceptance evidence. New discoveries create new work. Artifacts, variant counts and accepted agent assignments cannot substitute for acceptance results.

**G7 Sustained performance and recovery.** P14-01 through P14-09 meet the device/scenario budgets, twenty lifecycle cycles, background/failure recovery and an eight-hour minimum mixed-workload soak. Soak duration/device coverage are proposed test requirements to freeze before execution, not measured guarantees. Save growth, interrupted writes and upgrade/rollback must also pass.

**G8 Release.** P15-01 through P15-08 reconcile rights, catalogs, migrations, multiplayer, extension support and evidence. A dimension claimed as 100% has zero unknown, failed or blocked entries. Independent review is mandatory for critical physics, migration, conservation and multiplayer claims.

## Earliest high-value work after implementation is authorized

Start with one host boundary audit, one exact dependency closure, one reference behavior fixture and one animation dossier. Each should fit a short evidence-oriented assignment and reveal a concrete missing contract. Then run the physics, Lua, authority/lifecycle and end-to-end experiments as bounded checkpoints. Do not begin by assigning whole mods or mass-converting thousands of models.

Research/review packets usually target 20-60 minutes of active work; detailed dossiers 45-90 minutes; bounded implementation checkpoints 45-120 minutes. A feasibility package may require several checkpoints over one or more days. These are dispatch-sizing guidelines, not estimates for an entire capability or release. Revise them from measured throughput and preserve useful partial evidence when a checkpoint stops.

## Updating the assessment

At each gate record the evidence date, exact input digests, scenario/device, observed errors/costs, remaining unknowns, affected downstream tasks and confidence movement. Explain what new evidence changed the judgment. Keep functional, visual, compatibility, service, rights and performance confidence separate. Never increase confidence merely because more code, assets or agent outputs exist.
