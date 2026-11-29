# Minecraft modpack parity research and plan

Research and reference capture, November 28, 2026. Start with the [agent handoff](REFERENCE_CAPTURE_HANDOFF.md) for the latest observed results, reproduction commands and open assignments.

The project extends the web Minecraft client with the installed Voltz Community Modpack and Create Guns and Boats, including appearance, mechanics, configuration, persistence, multiplayer and modular loading. The original planning records below describe the evidence available before the disposable reference runs. The handoff adds the subsequent run evidence and its limits. Web implementation and asset conversion remain future work.

## Read the plan

The [independent functional review](../superpowers/plans/2026-11-28-functional-review.md) traces player journeys, world recovery, native controls, offline distribution and combined-pack behavior into the release checks.

Start with the [detailed Superpowers program plan](../superpowers/plans/2026-11-28-modpack-extension-program.md): seven subsystem plans, 42 defined contract/gate tasks, exact future file/API/test boundaries and complete program/component mappings. Source-derived object leaf tickets remain gated on runtime reference capture; no game implementation has started.

- [Superpowers offline extension design](../superpowers/specs/2026-11-28-offline-modpack-extension-design.md): builder-checked design with all eight product choices accepted for detailed planning.
- [Formatted project plan](PROJECT_PLAN.md): the current objective, repository baseline, scope, decisions, first extension slice and delivery structure.
- [Current state and extension assessment](CURRENT_STATE_AND_EXTENSION_PLAN.md): verified existing capabilities, concrete foundation gaps, and what to retain, modify or add.
- [Future reference catalog](REFERENCE_CATALOG.md) and [repository source ledger](SOURCE_REFERENCES.md): installed project/file links and code anchors with version/digest evidence.
- [Superpowers workflow assessment](SUPERPOWERS_WORKFLOW.md): recommended brainstorming, spec and implementation-plan sequence, with current installation status.
- [Phased execution backlog](EXECUTION_BACKLOG.md): 135 program tasks/work packages with owners, prerequisites and acceptance criteria, plus expansion rules and nine closure steps for every observed component.
- [Confidence and decision gates](CONFIDENCE_AND_GATES.md): engineering confidence by outcome, critical uncertainties, earliest experiments and evidence required before stronger commitments.
- [Animation and subagent execution](ANIMATION_AND_AGENT_PLAN.md): in-game motion, applicable skills, short-lived specialist packets, ownership and independent review.
- [Parity specification](PARITY_SPEC.md): product requirements, architecture, extension contract, loading and unloading, compatibility boundaries, and completion rules.
- [Every installed component](MOD_COVERAGE.md): one dossier per physical package and the unpacked MCHeli mod, with feature requirements, versions, asset counts, sources, and dependency treatment.
- [Dependencies and performance](DEPENDENCIES_AND_PERFORMANCE.md): what capabilities to retain, which Java dependencies to replace, nested dependencies, external services, budgets, and benchmark scenarios.
- [Verification and delivery roadmap](VERIFICATION_AND_ROADMAP.md): all implementation stages, acceptance tests, an asset tester specification, evidence requirements, and release gates.
- [Research findings and evidence guide](RESEARCH_FINDINGS.md): exact installation findings, source reconciliation, known uncertainties, and inventory field definitions.

## Scope established by the installed files

Voltz is pinned to Minecraft 1.7.10, Forge 10.13.4.1614, and pack manifest 1.5.8. Its installation contains 66 JARs, an unpacked MCHeli 1.0.3 mod, a Carpenter's Blocks resource cache, 208 configuration files, and three custom menu images. The manifest lists 58 projects; the launcher lists 61. All 61 launcher entries were matched to installed archives. The five other JARs are also included in the plan.

Create Guns and Boats is pinned to Minecraft 1.19.2, Forge 43.4.0, and the manifest name Create Guns & Boats 3.0. It contains 89 active JAR filenames, one disabled Oculus JAR, four shader packs, Quark Programmer Art, 212 configuration files, four schematic files, and 360 files under saved-world serverconfig directories. Its 94 manifest projects match the launcher project list. Filename activation is a static observation; successful runtime activation has not been established.

The read-only archive inventory contains **108,043 non-class resource records**, including nested archives and loose resources. These are file entries, not 108,043 distinct game objects. There are **77 nested JAR occurrences**, **339 dependency declarations**, and **136 native-library paths** in the recursive dependency inventory. Fourteen Essential bootstrap binaries match bytes already found inside the inventoried archives.

## What coverage means

Every observed package has a planning entry. Every observed non-class archive resource has a path and SHA-256 record. This establishes a finite static scope; it does not establish a complete live registry or a verified behavioral specification. Java-rendered geometry, generated recipes, conditional integrations, effective configuration, and server-only customizations require the reference-capture stages in the roadmap.

No percentage of gameplay parity is claimed. A final 100% claim requires all reference behavior to be enumerated, implemented, and verified, and all unresolved exclusions to be closed. Disabled content, broken quest references, unavailable services, and rights restrictions stay visible rather than disappearing from the denominator.

The target repository is `C:\Users\parke\Documents\github\minecraft-web-client`, inspected at commit `4f5243c245c96aac44bbe147c61a4ea5612338f9`. This directory, `docs/modpack-parity-spec`, is now the canonical home for the research and plan. Its source explicitly filters out Minecraft 1.7 versions, and its integrated server is Flying Squid rather than Forge. The detailed source audit identifies reusable renderer/animation/worker hooks and significant container, registry, save/dimension and lifecycle gaps. Existing extension entry points do not establish Forge mod compatibility.

## Research data

The `evidence` directory provides the source inventory, resource hashes, content candidates, dependency graph declarations, overlapping resource paths, quest and weapon observations, published source retrieval status, and the coverage ledger. No original textures, sounds, model files, JARs, world data, credentials, or account files were copied into this deliverable.

The November 28 planning update adds an explicit execution backlog and confidence/animation/delegation workstreams. It instantiates 1,467 component closure steps across 163 components; these are expandable work-package gates, not equally sized engineering tickets. Object-level tasks still require runtime enumeration. Two independent subagents reviewed confidence and animation/delegation without changing the game or installed packs.

Three additional read-only explorers re-evaluated the actual client extension layer, authority/saves and renderer/performance. Their findings are reflected in the current-state assessment and source ledger. The master plan now places persistent-container, unknown-data, dimension and ownership checks ahead of broad content work. Existing test files were inspected but no tests or benchmarks were run.

Start with the formatted project plan and current-state assessment, then use the execution backlog, confidence gates, parity specification and component dossiers for detail. The ZIP at `../../.zip/modpack-parity-spec.zip` is a generated convenience copy. The roadmap is not authorization to start implementing.

The subsequent brainstorming conversation settled complete offline local play, the current launch flow, both collections together and game-level feature sets. The new design supersedes earlier separate-profile/server-assisted assumptions. Data-preserving disable behavior and default checkbox grouping remain proposed builder calls. Recovery state and builder-check decisions are saved in `evidence/brainstorming-state.json` so interruptions do not reopen settled requirements.
