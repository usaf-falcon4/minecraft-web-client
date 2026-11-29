# Seed explorer CLI and in-game package design

> **START / PROJECT ORDER:** CLI/in-game explorer; consume W0 profile admission and W1 generation/session contracts. Consult `docs/superpowers/PROJECT-ORDER.md` on the project-order planning branch until integrated, and the [research index](../research/2026-11-28-seeded-living-worlds/README.md). Authorization remains research/planning and local documentation integration only; no product implementation or publication.

Date: 2026-11-28. Proposed specification only. The user suggested a Chunkbase-like CLI/package for in-game use; the standing task remains **recon, research, spec, plan and review only, with no implementation or installation**.

Companion contracts: [seeded living worlds](2026-11-28-seeded-living-worlds-design.md), [world/entity/audio configuration](2026-11-28-world-configuration-design.md), [user seed-map reference](../research/2026-11-28-seeded-living-worlds/seed-map-reference.md), [agent readiness](../research/2026-11-28-seeded-living-worlds/agent-readiness.md).

## Outcome and approaches

Produce a reusable seed-query engine consumed by a Node CLI and an in-game map/locator. Queries identify biomes, climate, terrain heights and candidate/confirmed generated structures for a declared seed/profile. The engine must distinguish predictions of original generation from observations of the player's saved, edited world.

Considered routes: automate a hosted map service; introduce a separate native/WASM seed library; expose query adapters around the existing browser generator. Recommend the third route initially. No public supported Chunkbase API/package was established in this recon, so it is a reference, not a runtime dependency. Cubiomes remains a potentially useful later provider for supported biome/structure queries; its version coverage and approximate terrain checks require admission, and C/WASM would be new build/dependency work. Do not copy a hosted site's assets or proprietary implementation to create this package.

Working name: **seed explorer**. Package/namespace availability has not been established; no publication or project scaffolding is performed. Start as a bounded repository module with package-ready boundaries, then decide external packaging only after its API and provenance are stable. The existing `minecraft-worldgen-pack` executable packages data; it is not the proposed query CLI.

## Observed reuse seams and limitations

Installed `minecraft-worldgen@0.1.7` exposes a ChunkGenerator with BiomeStore/source, RandomState, noise-height queries, structure starts, terrain/full generation and spawn position. Its declaration files include `biome/source.d.ts` with quart sampling/batch filling, `biome/store.d.ts`, `structure/starts.d.ts` and `chunk/generator.d.ts`. The current public worker ChunkSource primarily generates chunks and queries spawn/strongholds; a lightweight map protocol is new adapter work, not an existing application feature.

The installed generator targets 26.3 and its source repository was unavailable via the declared public URL. Query exposure does not cure the version gap for Java 1.21.4. Official target oracle, owned source access and complete profile admission are W0 prerequisites. Reuse internal methods only behind one adapter with compatibility tests; do not make deep package paths the external consumer API.

## Package boundaries

| Boundary | Responsibility | Must not own |
|---|---|---|
| Query core | Validated request/result types, profile admission, query budgets, provider dispatch, semantic result identity | Browser globals, filesystem, UI, network downloads, live world mutations |
| Generation provider | Original-world biome/climate/height and structures from admitted generator/content profile | Claim observed player edits or actual loot from seed alone |
| Observed-world provider | Read-only loaded/saved chunk observations and actual discovered structures when supplied by host | Generate missing terrain or fabricate unseen state |
| Worker adapter | Bounded query scheduling/cancellation through existing worker infrastructure | Create another uncontrolled worker pool or commit live chunks |
| Node CLI | Parse flags/config, call core, serialize outputs and explicit output-file handling | Hidden profile downloads, arbitrary scripts or unbounded seed search |
| In-game adapter | Read world identity/capabilities, request map tiles/locators, show result status, coordinate navigation/markers as supported | Become simulation authority or bypass unavailable server seed/content |

No new framework is approved. Node-specific and browser-specific exports remain separate. The browser bundle cannot transitively pull Node filesystem/crypto/server-only entry points without the existing intentional shims/adapters. Package consumers receive a resolved descriptor/provider rather than guessing version from the protocol.

## Query and result contract

Every request carries API version, profile/content identity, exact decimal seed when generation prediction is available, dimension, coordinate bounds, query type, sampling/stage mode, result/work limits and cancellation/session identity. Every result returns the same identity plus evidence status, coordinate units, generation stage, resolution, provider/version and warnings for unsupported/approximate outputs.

Initial operations:

- **profiles / inspect:** enumerate admitted profiles and per-operation capabilities; inspect effective content/config provenance. Unknown profiles fail explicitly.
- **biome at / tile:** query actual biome-access semantics at a specified Y, or an explicitly defined surface view. Quart-noise biome sampling and block-position biome access are separate modes.
- **climate tile:** named target climate channels with their documented sampling coordinates; visual color mapping belongs to the consumer.
- **height tile:** explicitly choose raw-noise/terrain height or finished surface height. Define first-free Y versus highest-block Y and heightmap type; never present an approximate height as a fully generated block surface.
- **locate / structures:** bounded candidate search with biome/terrain validation status. Distinguish placement candidate, generated-valid start and observed existing structure; no unsupported Y coordinate is invented.
- **spawn / explain:** return proposed/reference spawn or explain why a query/profile/feature cannot be answered. A predicted safe spawn needs the actual safe-position rules, not only a climate optimum.

Seed input never passes through JavaScript Number. Negative X/Z and signed seeds remain intact. Cache keys include complete descriptor, dimension, query/stage/sampling mode, Y, full signed coordinates and resolution. Raw registry palette IDs are internal; consumers receive canonical names with compact palettes where useful.

Proposed initial limits: tiles at most 256 by 256 samples; resolution choices 1, 4, 16 or 64 blocks with explicitly supported semantics; default locate radius 2,048 blocks and at most 32 results. A provider must additionally declare work/candidate/time/memory budgets and cancellation granularity before admission. “No limit” is not a default, and no feature searches all seeds or allocates the logical world. These are design defaults, not performance measurements.

CLI outputs canonical JSON for machine use and an optional concise human view. Batch result ordering is stable; diagnostics go separately from data. Exit outcomes distinguish success, invalid input, unsupported profile/operation, resource/budget failure and cancellation. Partial searches return visited bounds/work, truncation reason and evidence status rather than implying completeness. An optional image exporter uses admitted existing tooling and is a separate capability; no image library is added by this spec.

## In-game use

Player-visible layers may show biomes, elevation, declared climate views, structures, explored areas and user markers. Show whether data is predicted, observed, approximate or unavailable. Original generation and edited-world observations are separately selectable; a seed prediction cannot erase or impersonate an explored map. The host supplies the authoritative descriptor; a remote world without the required raw seed/content/query capability remains observed-only. Do not infer the full seed from its hashed network representation.

Panning, zooming and dimension/Y changes cancel stale requests. Map workloads have lower priority than active gameplay and bounded caches, sharing the established memory/device policy. Closing the map or world releases timers/listeners/requests. Merely looking at a map does not create saved chunks, spawn inhabitants, open treasure or advance weather/RNG in the live world.

The user's Bedrock-requested seed `1950660612351580634` is preserved as a separate reference case. It does not automatically enable Bedrock support or change the Java baseline. Each provider declares edition and exact tested version; unsupported Bedrock operations return unavailable rather than silently using Java algorithms.

## Future delivery plan and gates

1. **Explorer E0 — admission/contract:** lock profile/provider/API, source access and outputs/stage semantics. Test wrong version/content, unsupported operation, signed/large seeds, full coordinate key domain and resolution/Y distinctions. Use W0 references; no exact label without them.
2. **Explorer E1 — shared read-only core:** expose bounded biome/climate/height/structure queries through the existing generator/worker seam. Compare query output with full generated chunks under the same controlled profile/history. Prove query cancellation and no live world/RNG/save mutation.
3. **Explorer E2 — CLI:** add argument/config/JSON serialization and deterministic batch outputs; test large/negative values, unsupported versions, output-path failures, truncation and cancellation. Required content is supplied explicitly; no implicit download. Publish nothing without a separate request.
4. **Explorer E3 — in-game adapter:** connect the same operations to observed/generated layers, location search and markers. Test stale panning, dimension/Y changes, reopening, saved edits, remote observed-only mode and gameplay load on desktop/mobile. Verify player-visible behavior in the served build.
5. **Explorer E4 — advanced search/providers:** after benchmarks and version fixtures, consider richer predicates, image export and an admitted Cubiomes/WASM or Bedrock-specific provider. Each is a separate dependency/source/version decision, not implied initial scope.

Proposed file ownership: shared engine/types/provider adapter under `src/worldgen/explorer/`; browser worker bridge alongside current worldgen workers; Node executable under `scripts/seedExplorer/`; game adapter in existing map/UI ownership after recon. If external packaging is later approved, relocate the core behind stable exports rather than duplicate implementations. Detailed leaf tests/files are expanded after E0 fixes the provider source and API; this is a reviewed subsystem roadmap, not a claim that all E stages can dispatch now.

Accept only when CLI and browser agree for identical query inputs, original and observed modes remain distinct, budgets/cancellation/cleanup pass, exact/approximate statuses are honest and declared profiles meet their independent references. This package helps inspect and author worlds; it does not substitute for the creature, weather, animation or loot runtimes in the living-world plan.

> **END / HANDOFF:** Return to the project-order index and [research index](../research/2026-11-28-seeded-living-worlds/README.md). Record owner, exact entry document, dependency-ready scope, evidence gaps and next visible acceptance target. Implementation requires its own authorization and gates; only full accepted projects receive a serialized release checkpoint. This documentation makes no version bump or push.
