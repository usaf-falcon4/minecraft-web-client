# Independent planning review

Date: 2026-11-28. Status: **ACCEPT FOR RESEARCH/PLANNING ONLY**.

Reviewer: independent Codex subagent acting as software/domain reviewer and builder-check reviewer. This is an independent review context within the same Codex task, not a signature from a named external model or person.

## Scope and evidence

Initially reviewed the design, implementation plan, research README, resource inventory and the then-70 records in `sources.json`; the expanded-scope review below supersedes that inventory count. Checked the linked shared-simulation plan and accepted offline extension design for integration constraints. Read relevant current primary-checkout code at `fdd0d9266ae23a5cf7b42dda1575226e49f78246`; independently recomputed all ten cataloged local SHA-256 hashes, which match. Spot checks confirm the protocol/source-version distinction, globally selected extra datapack, unconditional custom life-plugin registration and coordinate packing expression described in the research. The coordinate finding remains source analysis, not a reproduced corrupt-world result.

Independently checked the [official 1.21.4 release notes](https://www.minecraft.net/en-us/article/minecraft-java-edition-1-21-4) and [target WorldOptions mapping index](https://mappings.dev/1.21.4/net/minecraft/world/level/levelgen/WorldOptions.html). They support the block-driven Pale Garden ambience distinction and the catalog's classification of target parser signatures as signatures rather than inspected method bodies. Attempts to refetch the pinned GitHub parser and mcmeta version files returned tool cache misses; this review does not claim to have independently re-fetched every external source. Immutable URL provenance and evidence classifications were inspected throughout the catalog.

No implementation, test files, dependencies, source assets or product changes were made by this reviewer. No Java oracle, gameplay, performance, browser audio or runtime parity test was run.

## Material findings and resolution

1. **W2 weather ownership — resolved after revision and reread.** The initial plan required a weather journey before allocating the weather implementation. Revised design WG-12 and delivery gates, plan Task 6 and Task 8 now assign W2 authoritative clocks, persisted manually selected clear/rain/thunder states and local precipitation/presentation. Natural scheduling, lightning and gameplay effects remain explicitly unsupported/unverified until W4. The controlled W2 fixtures cannot pass the natural-weather axis or inherit OpenCraft storms.

2. **Combined-game delivery requirement — resolved after revision and reread.** The initial separate historical-profile roadmap omitted the accepted requirement for Voltz and Create content together. Revised design “Intent and success” and W6, the README recommendation and plan W6c retain one original combined browser profile with declared runtime/protocol, per-dimension generator identity and locked content/configuration. The existing offline program owns feature controls, reversible retained state, shared authority and cross-family integration. Separate historical profiles remain source-version evidence; the combined world is not labeled exact vanilla or expected to run incompatible Java loaders together.

No material finding remains open in this research/planning scope.

## Builder check

The two high-impact ownership/architecture questions now have explicit answers. No additional important unanswered design question was identified beyond the proposal's named future feasibility gates: obtaining the exact authorized 1.21.4 oracle, adapting the installed 26.3 generator without a silent version switch, identifying owned upstream source, complete reachable codec coverage, content rights and sealed device budgets. Those need evidence during W0 rather than invented answers in a research document. Exact selected AI actions and the water species can be narrowed during their reference-discovery task if the frozen capability denominator remains honest. W3–W6 deliberately require later detailed subplans; this review does not certify them as executable leaf tasks.

The plan otherwise gives useful ownership, lifecycle and negative-case acceptance for seeds, content mismatches, old saves, publication, inhabitants, sound and authority. Its future implementation instructions are explicitly disabled by the user's current no-code scope. Research review is not a milestone merge gate or permission to execute the plan.

## Verdict boundary

**Accepted for research/planning only after both revisions were independently reread.** The deliverable is suitable for presenting the proposed direction, evidence inventory and staged plan to the user. It does not authorize implementation. Java fidelity, complete ecology, save correctness under failures, audio behavior, mobile budgets, distribution rights and product implementation remain unverified. This is not product approval, runtime parity certification or milestone merge acceptance.

## Final expanded-scope addendum

Date: 2026-11-28. Final status: **ACCEPT FOR RESEARCH/PLANNING ONLY** after the additional revisions below were reread.

### Final reviewed inventory

The final review covers 14 companion artifacts, excluding this review itself:

- `specs/2026-11-28-seeded-living-worlds-design.md` and `plans/2026-11-28-seeded-living-worlds.md`.
- `specs/2026-11-28-world-configuration-design.md` and `specs/2026-11-28-seed-explorer-package-design.md`.
- Research `README.md`, `resource-inventory.md`, `sources.json`, `agent-readiness.md`, `coverage-ledger.md`, `coverage-index.json`, `biome-research.json`, `seed-map-reference.md`, `runtime-rules-recon.md` and `animation-loot-recon.md` in this directory.

This includes the requested entity space, frequency/spread/speed, HP, home/town, equipment/treasure and noise controls; biome music/sound-file configuration; world-size and completeness statements; and a shared CLI/in-game explorer proposal. These remain specifications and source research, with no configuration engine, product files or package implemented.

### Expanded findings and resolution

3. **Gameplay configuration identity and authority — resolved.** The initial configuration proposal froze all gameplay settings in creation identity while allowing later template updates for newly spawned instances. Revised configuration “Identity, inheritance and validation” and “Changes and persistence,” main design WG-03/WG-21, and plan Task 6 now separate immutable generation/initial identity from authority-admitted simulation-config epochs. They define revision history, admission tick, per-instance template references, global-versus-instance change scopes, atomic rules/state save and restore, rollback and custom-fidelity classification. Only the world authority may admit gameplay overrides; client presentation edits cannot change health, spawning or AI. Audio mute/decode failures are explicitly independent of authoritative hearing/vibration stimuli. No high-impact builder guess remains in this contract.

4. **Bedrock reference observation — resolved.** The animation/loot supplement originally described the supplied map as selecting Bedrock 26.50. It now correctly says the URL requests that token and the site's actual selection is unverified, agreeing with `seed-map-reference.md`. The exact decimal seed is retained separately from the proposed Java 1.21.4 target. No Bedrock implementation or cross-edition equivalence is implied.

No material issue remains open for this research handoff. The explorer design has useful read-only provider boundaries, distinct original-generation and observed-world results, stage/Y/resolution semantics, candidate-versus-confirmed structure status, finite request defaults and mandatory provider work/time/memory/cancellation budgets. Missing providers and remote seed/content remain explicit capability failures. These are admission requirements, not measured query performance or existing API functionality.

### Independent evidence checks and limits

- Parsed the final catalog: **170 records, 170 unique IDs and 170 unique URLs**. Parsed both biome/index documents: **65 unique biome rows**, exact matching identifier sets, and a matching catalog source ID/URL for every row. This validates the handoff's internal coverage/provenance links; it does not independently reproduce the author's retrieval of every raw biome declaration.
- Independently fetched the [registry summary](https://github.com/misode/mcmeta/blob/1.21.4-summary/registries/data.json) through the GitHub connector. All 14 stated registry cardinalities and the complete 65-biome identifier set match `coverage-index.json`. Its version tag still needs the documented commit/artifact lock before implementation; identifier counts do not certify behavior.
- The connector successfully fetched [pinned target version metadata](https://github.com/misode/mcmeta/blob/277751c76153ac1a084813188ac7ceea2028b625/version.json), resolving the earlier web-fetch coverage limitation for that file. It matches the declared 1.21.4 version numbers. Independently fetched [Pale Garden](https://github.com/misode/mcmeta/blob/277751c76153ac1a084813188ac7ceea2028b625/data/minecraft/worldgen/biome/pale_garden.json) and [lush-caves](https://github.com/misode/mcmeta/blob/277751c76153ac1a084813188ac7ceea2028b625/data/minecraft/worldgen/biome/lush_caves.json) declarations as spot checks. They retain the distinction between declarative candidates/music and runtime behavior. The other raw biome declarations were not individually re-fetched by this reviewer.
- Independently fetched the pinned older [GoalSelector](https://github.com/Soumeh/1.21.1-Deobfuscated/blob/414d16968de22d168f6b636a9e8d1f80401161d7/minecraft/src/net/minecraft/entity/ai/goal/GoalSelector.java) and [LootContext](https://github.com/Soumeh/1.21.1-Deobfuscated/blob/414d16968de22d168f6b636a9e8d1f80401161d7/minecraft/src/net/minecraft/loot/context/LootContext.java) bodies. Their control-arbitration and zero-seed/named-stream distinctions agree with the supplements. These are **1.21.1 evidence**, not 1.21.4 parity; this review does not claim every supplementary external method was independently re-fetched.
- Read the installed generator query declaration seams and independently verified the three additional renderer/application hashes. Read-only ZIP metadata and SHA-256 checks reproduce the cached JAR's declared 26.3 ID, world version 5023, protocol 777, Java version 25 and recorded hash. These self-descriptions are not official authenticity validation. `Get-Command` found neither java nor javac on this PATH; it does not establish that launcher-managed runtimes are absent.

The approximately 60-million-block horizontal extent and dimension storage/logical heights are clearly proposed/source-derived bounds. They are not tested browser capacity. The far-coordinate key defect, renderer precision, active-work budgets and persistent-storage quota remain explicit gates. All-biome declaration coverage is now materially stronger; complete species reactions, weather callbacks, loot execution, animation/effects, asset closure and runtime verification remain openly incomplete.

At final handoff the primary checkout independently reports `b6494ea56e3b48078b02cf6f74dbf142542a122c`, four commits after the inspected `fdd0d926` evidence snapshot, with a clean working tree. These concurrent commits concern dimension directories, queued chunk saves, browser-storage save completion and saving-screen behavior. This reviewer checked the commit/file inventory, not their implementation. The research's original source snapshot remains explicit; future seed/save work must reconcile and reuse the newer persistence seams rather than assume those capabilities are absent or implement a duplicate backend.

### Final builder assessment

The handoff is sufficient to assign **bounded W0 reference/contract reconnaissance after separate implementation authorization**, beginning with actual target artifact/runtime and owned generator-source discovery. Tasks 2–3 depend on that evidence and can stop/replan; research acceptance does not mean the installed 26.3 generator can already produce exact 1.21.4 worlds. Missing Java on PATH and unavailable upstream source are concrete acquisition gates, not hidden implementation prerequisites.

W1–W2 have staged interfaces and named acceptance cases, conditional on target fixtures. W3–W6, configuration delivery slices and Explorer E stages are **reviewed roadmaps requiring later finite leaf plans**, capability/resource scopes and target fixtures before dispatch. No numerical confidence score or claim that every Minecraft behavior is ready to build is justified. No further important unanswered design question was identified beyond those explicitly named feasibility/admission gates; minor implementation choices can remain with their future owners.

Final acceptance covers the research, specification, proposed architecture and staged planning only. No code, dependencies, runtime installation, Java server run, gameplay/audio benchmark, content redistribution, publication or milestone/project merge is authorized or certified by this review.
