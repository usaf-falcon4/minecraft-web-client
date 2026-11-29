<!-- project-order:start -->
> **PROJECT HANDOFF — P1/P2 — Shared foundations and content support**
> Read [PROJECT-ORDER](../PROJECT-ORDER.md) first: prioritize playable P1/P2/P3 progress, use at most two independent project branches, and preserve this document's prerequisites. This is navigation, not implementation authorization.
<!-- project-order:end -->

# Shared contracts and task conventions

These are planning decisions for the [program](2026-11-28-modpack-extension-program.md), derived from the [accepted design](../specs/2026-11-28-offline-modpack-extension-design.md). The named files and APIs do not exist yet. Their purpose is to let implementers agree on boundaries before writing code. Freeze ABI v1 only after the first slice/capability gates; an incompatible change requires updating every consumer and its tests.

## File boundaries

- `src/parity/contracts.ts`: cross-service serializable data types only; no global singleton, renderer import, filesystem access or implementation.
- `src/parity/reference/`: capture validation, requirement identities and source/host capability evidence.
- `src/parity/authority/`: canonical content identity, action validation, transactions and revisioned state.
- `src/parity/worlds/`: snapshot/provider coordination, preflight, cloned migrations and checkpoint recovery.
- `src/parity/packages/`: manifests, dependency closure, owned registrations and staged lifecycle.
- `src/parity/offline/`: local closure checks and bounded bundle residency.
- `src/parity/presentation/`: renderer/backend bridge, poses, action/effect reconciliation and equipment composition.
- `src/parity/simulation/`: resource/kinetic networks, body queries, isolated Lua and environment/combat services.
- `src/parity/content/`: feature modules and explicit integrations consuming those services.
- `src/parity/verification/`: durable coverage/run ledgers and telemetry; never authoritatively changes game outcomes.

Tests live beside their owner under `src/parity/<area>/*.test.ts`. Browser fixtures live in `cypress/e2e/parity/`. Changes to installed `node_modules` are not durable deliverables. If the host/renderer needs a missing API, own a reviewed upstream/project patch and pin it in the package/lockfile; prove it in both relevant backends before relying on it.

## Data vocabulary

All identifiers below are strings with stable provenance. A digest is a lowercase 64-character SHA-256 of exact bytes. Test IDs beginning `test:` are synthetic contract fixtures, never source content IDs.

```ts
type SourceId = 'voltz' | 'create-guns-boats'
type ContentId = string
type ModuleId = string
type Digest = string
type Bytes = Uint8Array
type Disposition = 'required' | 'inactive' | 'broken-reference' | 'unavailable' | 'future-track'
type Axis = 'identity' | 'acquisition' | 'appearance' | 'behavior' | 'audio' |
  'configuration-controls' | 'persistence' | 'multiplayer' | 'lifecycle' |
  'integration' | 'rights' | 'performance' | 'motion' | 'offline' | 'native-world-compatibility'
type Requirement = { id: string; componentId: string; objectId: ContentId;
  revision: Digest; required: boolean; axis: Axis; fixtureId: string | null;
  disposition: Disposition; dispositionEvidence: string[]; expectedDigest: Digest | null }
type CandidateScope = { build: Digest; referenceRevision: Digest; rules: Digest;
  registry: Digest; platform: string; configuration: Digest }
type ExpectedCoverage = { revision: Digest; subjectIds: string[]; requirementIds: string[];
  dependencyEdgeIds: string[]; occurrenceIds: string[]; programIds: string[];
  taskIds: string[]; scenarioIds: string[] }
type Capture = { schema: 1; source: SourceId; sourceDigest: Digest;
  configDigest: Digest; complete: boolean; registry: Record<string, unknown>;
  observations: Record<string, unknown>; files: Record<string, Digest> }
type ReferenceFixture = { id: string; captureDigest: Digest; input: unknown;
  expected: unknown; comparison: 'exact' | 'toleranced'; tolerance: number | null }
type CombinedFixture = Omit<ReferenceFixture, 'captureDigest'> & {
  endpointCaptureDigests: [Digest, Digest, ...Digest[]]; ruleDigest: Digest; oracleDigest: Digest }
type ResourceInput = { sourceId: string; priority: number; digest: Digest; value: unknown }
type ResourcePolicy = 'ordered-override' | 'merge-tag-with-replace'
type DependencyDecision = { occurrenceId: string; consumerIds: string[]; edgeIds: string[];
  treatment: 'web-service' | 'content-module' | 'reference-only' | 'inactive' | 'unresolved';
  providerId: string | null; evidenceIds: string[] }
type ModuleManifest = { id: ModuleId; version: string; abi: 1;
  requires: Record<ModuleId, string>; optional: Record<ModuleId, string>;
  provides: string[]; conflicts: Record<ModuleId, string>; entrypoints: Record<string,string>;
  configurationKeys: Record<string, 'gameplay-required' | 'local-cosmetic'>;
  integrations: { id: string; endpoints: ModuleId[]; bundleDigests: Digest[] }[];
  conditional: { ifCapability: string; requires: Record<ModuleId,string> }[];
  bundleDigests: Digest[]; stateSchema: number; contentIds: ContentId[] }
type FeatureSelection = { selected: ModuleId[]; installed: ModuleManifest[] }
type ResolvedGraph = { active: ModuleId[]; order: ModuleId[];
  integrationIds: string[]; bundleDigests: Digest[]; retainedProviders: ModuleId[] }
type ResolveResult = { ok: true; graph: ResolvedGraph } |
  { ok: false; reason: string; affectedIds: string[] }
type Stack = { id: ContentId; count: number; payload: Bytes }
type ContainerState = { id: string; revision: number; slots: (Stack | null)[] }
type Action = { id: string; actorId: string; expectedRevision: number;
  kind: string; payload: unknown }
type ActionResult = { id: string; accepted: boolean; revision: number;
  events: StateEvent[]; reason?: string }
type StateEvent = { id: string; sequence: number; tick: number;
  entityId: string; kind: string; payload: unknown }
type WorldSnapshot = { schema: 1; generation: string; baseVersion: string;
  graph: ResolvedGraph; moduleVersions: Record<ModuleId, string>;
  providerBytes: Record<string, Bytes>; opaqueBytes: Record<string, Bytes> }
type Checkpoint = { id: string; worldPath: string; digest: Digest; committed: boolean }
type WorldPreflight = { sourcePath: string; sourceDigest: Digest;
  mode: 'direct' | 'clone-migrate' | 'blocked'; targetVersion: string | null;
  reasons: string[] }
type OwnedHandle = { ownerId: ModuleId; release(): Promise<void> }
type LifecyclePlan = { status: 'ready' | 'deferred'; reason: string | null; from: ResolvedGraph; to: ResolvedGraph;
  affectedIds: string[]; relocationRequired: string[]; checkpointId: string }
type AssetRecord = { id: string; sourceDigest: Digest; derivedDigest: Digest;
  ownerIds: ModuleId[]; format: string; permissionEvidenceIds: string[];
  authoringSource: string; conversion: Record<string, unknown> }
type Pose = { entityId: string; sequence: number; transform: number[];
  channels: Record<string, number>; attachments: string[] }
type SimulationTrace = { fixtureId: string; inputDigest: Digest;
  events: StateEvent[]; samples: Record<string, number[]>; finalState: Bytes }
type CapabilityReport = { id: string; version: string; supported: boolean;
  fixtureIds: string[]; failures: string[]; evidenceDigests: Digest[] }
type RunEvidence = { id: string; candidate: CandidateScope; producerId: string;
  subjectIds: string[]; requirementRevisions: Record<string,Digest>; axes: Axis[];
  requirementIds: string[]; programIds: string[]; taskIds: string[]; scenarioIds: string[]; inputDigests: Digest[];
  result: 'pass' | 'fail' | 'blocked' | 'not-run'; artifacts: Record<string, Digest> }
type RuntimeSession = { apply(action: Action): Promise<ActionResult>;
  snapshot(): Promise<WorldSnapshot>; dispose(): Promise<void> }
```

JSON serialization of byte arrays uses an explicit base64 codec at the boundary; retain raw bytes in memory and hash bytes, not a platform-dependent string encoding. Unknown metadata is retained as opaque bytes. A schema decoder rejects missing required fields and unsupported versions; it does not erase unknown payloads.

## Service rules

- Derive the expected sets from sealed sources and the approved program. Freeze them before reading candidate results. Compare identities and record any removed, superseded or conditionally inapplicable subject with a reason and evidence. An unresolved required subject remains open, even before a fixture or expected digest exists. A passing result requires both, a matching candidate and a verified producing run.
- A source fixture measures one installed reference. A novel combined interaction records the endpoint observations, the selected rule and an independent expected result. Report the two kinds of evidence separately. Tag overrides honor the source loader's ordered merge and replace behavior.

- R1 owns these cross-service types. A task may add only the fields it needs, with a test and consumer update. Per-service adapter details belong in the owner file, not this shared type module.
- Mutating actions carry an idempotency ID, actor and expected revision. A rejected action produces no state mutation or reward. Duplicate action IDs return the recorded result for that session/checkpoint generation.
- Snapshot/provider capture is quiescent and complete before commit. A manifest points at one committed generation. Incomplete writes are invisible and recoverable; no atomic filesystem rename assumption is made across all browser providers.
- Bundle digests refer to immutable local content. Missing assets block the intended graph before changing the active world. Required dependency resolution is deterministic; version constraints use one tested parser/solver, not lexicographic sorting.
- Module ownership covers registry entries, listeners, timers, workers, asset references and backend handles. `release()` is idempotent. Dormant save bytes and minimal safe representation belong to core retention, not a hidden ticking disabled module.
- Render sampling never determines damage, consumes items, advances jobs or grants rewards. One-shot event deduplication is scoped by entity/session generation and event ID, with bounded retention and reconnect rules.
- Physics parameters, Lua semantics, weapon timing, recipe quantities, mob AI and generation outputs come from sealed fixtures. Tolerances require a documented reference measurement and acceptance basis; no arbitrary epsilon turns a mismatch into a pass.
- Runtime/worker messages contain data and explicit command IDs. Reconstruct handlers inside each execution context; do not transfer closures or assume main-window registries exist in renderer workers.
- `RunEvidence.result='not-run'` is the initial state. A path or screenshot filename without content digest, requirement IDs and a real producing run is insufficient for acceptance.

## Test conventions and negative cases

Every task specifies a primary test name and assertions. Unit examples use synthetic identities and quantities only to pin the public contract. Differential tests compare independent reference output against the implementation. Never generate both expected and actual output with the same function.

Before implementation, add the task test and run its specified command; an absent import/export or explicit contract failure is the expected red result. A setup/runner failure is not a valid red test. Then implement, run that command and relevant existing tests, inspect outputs and commit only after execution is authorized.

Tests for stateful tasks inject write failure, duplicate action, stale revision and unknown bytes where relevant. Rendering tasks check visual results at the declared views/scale in addition to data assertions. Capability tasks return `supported:false` on unproven semantics; passing rejection tests alone does not prove support.

## Task status and readiness

- `specified`: files, signatures and contract assertions are written; implementation remains unstarted.
- `gated-reference`: source-derived expected values or live object lists are not sealed. The task can implement its harness, but cannot pass its capability/content acceptance.
- `gated-capability`: a consumed service has not passed its fixture suite.
- `verified`: future execution produced accepted evidence for every relevant requirement; no task in these plans has this status today.

The dependency index gives hard prerequisites. A prototype may run earlier using isolated interfaces, but its integration task cannot pass until prerequisites are verified. Time spent, agent completion and static inventory counts do not change readiness.


<!-- project-order:continue -->
> **CONTINUE — P1/P2 — Shared foundations and content support**
> Return to [PROJECT-ORDER](../PROJECT-ORDER.md#continue-from-here). Record converted/registered/accepted-in-game counts and evidence; take the next dependency-ready task or independent batch. After complete project acceptance, perform its serialized minor-version checkpoint, then continue to the next ready project. Do not push or treat this handoff as permission to implement.
<!-- project-order:continue-end -->
