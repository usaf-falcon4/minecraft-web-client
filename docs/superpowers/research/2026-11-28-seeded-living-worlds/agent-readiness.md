# Agent readiness and confidence gates

Date: 2026-11-28. This assesses the research handoff, not implemented gameplay. Five research subagents plus the coordinating agent covered terrain/Java code, ecology, implementations, weather/reactions, animation/loot, configuration and the proposed explorer. A separate Codex context reviews the resulting documents. No numerical confidence percentage is invented.

## Assessment

**Ready to start bounded reference/contract work after authorization. Conditional for terrain/ecology implementation. Not yet ready to claim complete Java parity or complete reactions/animations for all content.** The handoff identifies concrete inputs, existing code seams, known failures, missing evidence and acceptance cases. Agents should not fill missing target-version facts with plausible guesses.

The catalog has 170 selected source records and all 65 Java 1.21.4 biome declarations were retrieved/parsed/summarized. Complete biome metadata is a useful finite base; full executable behavior, transitive resources and target traces are separate work. Generated source summaries and mapping indexes have explicitly different evidentiary status.

## Concrete environment observations

- Current code snapshot: `fdd0d9266ae23a5cf7b42dda1575226e49f78246`. Research documents live on a task branch in an existing project-local worktree based on older research commit `67a11761`; reconcile with the current code baseline before execution.
- Concurrent primary work advanced main to `b6494ea56e3b48078b02cf6f74dbf142542a122c` during final verification. Its four intervening commits add dimension-directory and save/storage completion/queue fixes. Read-only inspection found `src/storageWrites.ts` exports `replaceFile`, `createStoredHandle` and `storePendingWrites`, connected from `src/flyingSquidUtils.ts`; adjacent storage/world-saving regressions now exist. Task 2/6 must reuse/reconcile those seams and patched dependencies. This research did not implement, run or certify that concurrent work, and file-level storage completion is not automatically an atomic multi-resource simulation checkpoint.
- Installed generator/server: minecraft-worldgen 0.1.7 and Zardoy flying-squid 0.0.139, declaring generation source 26.3; current default protocol is 1.21.4. Installed renderer is 0.1.149.
- Read-only inspection of `C:/Users/parke/.cache/mc-worldgen/client.jar` found internal ID 26.3, world version 5023, protocol 777 and Java version 25. Its observed SHA-256 is `4508d006323f24fa02876310c192d739af56516eb259000ac50f0909a68c9a2d`. This is an observed file identity/self-description, not an official authenticity check or a 1.21.4 reference.
- `java -version` failed because Java is absent from this shell's PATH; javac was not found either. An existing launcher-managed runtime may still be present. Locate a matching existing runtime first; no runtime installation is authorized by this research.
- The generator's declared public source repository returned 404. Installed source/declarations permit inspection, but durable package repairs require identified source ownership/access. Do not edit node_modules or invent an inaccessible upstream workflow.
- No target Java oracle run, complete runtime registry export, gameplay capture, sound listening test, benchmark or content-rights clearance was performed.

## Readiness by work package

| Work | What the agent has | Required input/gate before the next claim | Readiness |
|---|---|---|---|
| W0 reference identity | Artifact acquisition strategy, source/class routes, catalog, local hashes, profile/version mismatch evidence | Authorized exact 1.21.4 artifacts/mappings, usable runtime/approved tooling, official digest validation, frozen probe protocol | Ready for bounded recon; parity evidence absent |
| Seed/save identity | Actual UI/server parser seams, older Java parser behavior, legacy-save regressions and proposed descriptor | Target parser fixtures, actual persistence seam, migration/crash/quota scenarios | Contract design ready; parser fix conditional |
| Terrain/caves/topography | Actual staged Java methods, density/surface/aquifer/carver architecture, target settings, installed generator seam | Exact target climate table/numeric rules, owned generator source, independent density/chunk fixtures, supported codec closure | Strong architecture evidence; target adaptation conditional |
| Large worlds | Proposed border/domain, target dimension sizes, concrete coordinate-key collision, GPU/storage acceptance cases | Actual scheduler fix at source, border oracle, far-coordinate render/movement and device/storage results | Specification ready; full extent unverified |
| Animals/reactions | Every biome's declared candidates, spawn/goal/panic/special-spawner examples, source routes and finite scenarios | Per-species registration/inheritance/Brain closure, predicates/RNG/persistence, exact target traces | Bounded species research ready; full ecology incomplete |
| Weather/environment | Actual timer/gradient/precipitation/fire/lightning patterns and persistent fields | Target method/callback closure and reference traces; W2 manual state must not pass W4 natural effects | Manual-state contract ready; full weather conditional |
| Treasure | Target sample, Java execution/context/deferred inventory/map lookup examples and current app subset | Complete selected loot graph/codecs/functions/context, source RNG semantics, once-only materialization/slot fixtures | Bounded treasure recon ready; complete loot incomplete |
| Animation/effects | Actual renderer seams, procedural/keyed/action timeline examples, target RenderState route | Species/action/rig/layer/particle closure, target curves/triggers, motion/audio references and admitted assets | Adapter planning ready; full animation incomplete |
| Config authoring | Versioned section/units/provenance, authority-admitted persisted simulation epochs and per-instance revisions, entity-space/spawn/home/HP/inventory and audio contract | Implemented field capabilities/default source, atomic epoch/migration/restore, validation cases and canonical resolution | Schema planning ready; no runtime config system produced |
| Biome music | Playlist/rule/precedence/transition/offline specification and existing sound-map/playback seams | Admitted actual files/events, target/fallback policy, cancellation/gesture/mute/offline tests and listening evidence | Design ready; no media imported or verified |
| CLI/in-game explorer | Existing query-related generator declarations, bounded operations/result-status design, user seed reference | Provider/version/source admission, new worker-query seam, query-vs-chunk fixtures, budgets/cancellation | Feasibility/design ready; no CLI/package built |
| Combined packs | Existing combined-game plan, source-profile separation, combined browser identity contract | Effective pack/loader/config registrations, modpipe assets, source behavior dossiers and original integration tests | Program direction retained; separate detailed gates required |

## Minimum assignment packet

Every future implementation agent receives: the accepted spec and relevant plan task; exact baseline branch/paths and file ownership; profile/content/artifact lock; finite registry/rule/action scope with unresolved rows; source references classified by evidence type; actual target expected fixtures; consumed/produced interface and authority/lifecycle contract; asset rights/admission route; scoped verification commands; player-visible evidence required; performance/device preset; and explicit stop/replan conditions.

If any required oracle, asset, source repository or runtime input is absent, the assignment is reference discovery or a bounded compatibility task. It is not an exact-feature implementation assignment with hidden blockers. No agent may promote unverified to passed, silently change game version or discard difficult cases to make progress percentages look complete.

## Next recon gates, in order

1. Locate an authorized target runtime/artifact and owning generator source; verify actual versions/digests. Existing 26.3 cache cannot stand in for 1.21.4.
2. Close target seed/climate/noise and selected generated-chunk reference cases before committing to the adaptation cost. Record a revised proposal if the browser baseline cannot meet the target.
3. Freeze per-slice species/action/weather/loot/animation denominators and exact fixtures. Use the two deeper runtime reports, not just biome metadata.
4. Inventory actual supported config capabilities and admitted audio/model/particle resources. Keep optional custom controls separate from exact source defaults.
5. Admit the explorer provider and bounded query protocol; validate original-generation versus observed-world semantics. Bedrock-requested Chunkbase data remains a separate reference case.
6. Expand W3–W6 and Explorer E stages into detailed leaf plans only after their predecessors fix the contracts. Apply independent milestone gates during future integration.

The current task ends with documentation and research review. No agent is authorized here to create product/config code, install tools, run a new game runtime, modify source installs or publish packages.
