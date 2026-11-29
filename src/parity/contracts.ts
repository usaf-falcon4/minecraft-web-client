// Shared parity data contracts (R1). Data types only: no filesystem, renderer, global or runtime code.
// Source of truth: docs/superpowers/plans/2026-11-28-extension-contracts.md ("Data vocabulary").
// A task may add fields it needs, with a test and consumer update; adapter details stay in owner files.

export type SourceId = 'voltz' | 'create-guns-boats'
export type ContentId = string
export type ModuleId = string
/** Lowercase 64-character SHA-256 of exact bytes. */
export type Digest = string
export type Bytes = Uint8Array
/** IDs beginning `test:` are synthetic contract fixtures, never source content IDs. */
export type Disposition = 'required' | 'inactive' | 'broken-reference' | 'unavailable' | 'future-track'
export type Axis = 'identity' | 'acquisition' | 'appearance' | 'behavior' | 'audio' |
  'configuration-controls' | 'persistence' | 'multiplayer' | 'lifecycle' |
  'integration' | 'rights' | 'performance' | 'motion' | 'offline' | 'native-world-compatibility'

export type Requirement = {
  id: string; componentId: string; objectId: ContentId;
  revision: Digest; required: boolean; axis: Axis; fixtureId: string | null;
  disposition: Disposition; dispositionEvidence: string[]; expectedDigest: Digest | null
}
export type CandidateScope = {
  build: Digest; referenceRevision: Digest; rules: Digest;
  registry: Digest; platform: string; configuration: Digest
}
export type ExpectedCoverage = {
  revision: Digest; subjectIds: string[]; requirementIds: string[];
  dependencyEdgeIds: string[]; occurrenceIds: string[]; programIds: string[];
  taskIds: string[]; scenarioIds: string[]
}
export type Capture = {
  schema: 1; source: SourceId; sourceDigest: Digest;
  configDigest: Digest; complete: boolean; registry: Record<string, unknown>;
  observations: Record<string, unknown>; files: Record<string, Digest>
}
export type ReferenceFixture = {
  id: string; captureDigest: Digest; input: unknown;
  expected: unknown; comparison: 'exact' | 'toleranced'; tolerance: number | null
}
export type CombinedFixture = Omit<ReferenceFixture, 'captureDigest'> & {
  endpointCaptureDigests: [Digest, Digest, ...Digest[]]; ruleDigest: Digest; oracleDigest: Digest
}
export type ResourceInput = { sourceId: string; priority: number; digest: Digest; value: unknown }
export type ResourcePolicy = 'ordered-override' | 'merge-tag-with-replace'
export type DependencyDecision = {
  occurrenceId: string; consumerIds: string[]; edgeIds: string[];
  treatment: 'web-service' | 'content-module' | 'reference-only' | 'inactive' | 'unresolved';
  providerId: string | null; evidenceIds: string[]
}
export type ModuleManifest = {
  id: ModuleId; version: string; abi: 1;
  requires: Record<ModuleId, string>; optional: Record<ModuleId, string>;
  provides: string[]; conflicts: Record<ModuleId, string>; entrypoints: Record<string, string>;
  configurationKeys: Record<string, 'gameplay-required' | 'local-cosmetic'>;
  integrations: Array<{ id: string; endpoints: ModuleId[]; bundleDigests: Digest[] }>;
  conditional: Array<{ ifCapability: string; requires: Record<ModuleId, string> }>;
  bundleDigests: Digest[]; stateSchema: number; contentIds: ContentId[]
}
export type FeatureSelection = { selected: ModuleId[]; installed: ModuleManifest[] }
export type ResolvedGraph = {
  active: ModuleId[]; order: ModuleId[];
  integrationIds: string[]; bundleDigests: Digest[]; retainedProviders: ModuleId[]
}
export type ResolveResult =
  { ok: true; graph: ResolvedGraph } |
  { ok: false; reason: string; affectedIds: string[] }
export type Stack = { id: ContentId; count: number; payload: Bytes }
export type ContainerState = { id: string; revision: number; slots: Array<Stack | null> }
export type Action = {
  id: string; actorId: string; expectedRevision: number;
  kind: string; payload: unknown
}
export type StateEvent = {
  id: string; sequence: number; tick: number;
  entityId: string; kind: string; payload: unknown
}
export type ActionResult = {
  id: string; accepted: boolean; revision: number;
  events: StateEvent[]; reason?: string
}
export type WorldSnapshot = {
  schema: 1; generation: string; baseVersion: string;
  graph: ResolvedGraph; moduleVersions: Record<ModuleId, string>;
  providerBytes: Record<string, Bytes>; opaqueBytes: Record<string, Bytes>
}
export type Checkpoint = { id: string; worldPath: string; digest: Digest; committed: boolean }
export type WorldPreflight = {
  sourcePath: string; sourceDigest: Digest;
  mode: 'direct' | 'clone-migrate' | 'blocked'; targetVersion: string | null;
  reasons: string[]
}
export type OwnedHandle = { ownerId: ModuleId; release(): Promise<void> }
export type LifecyclePlan = {
  status: 'ready' | 'deferred'; reason: string | null; from: ResolvedGraph; to: ResolvedGraph;
  affectedIds: string[]; relocationRequired: string[]; checkpointId: string
}
export type AssetRecord = {
  id: string; sourceDigest: Digest; derivedDigest: Digest;
  ownerIds: ModuleId[]; format: string; permissionEvidenceIds: string[];
  authoringSource: string; conversion: Record<string, unknown>
}
export type Pose = {
  entityId: string; sequence: number; transform: number[];
  channels: Record<string, number>; attachments: string[]
}
export type SimulationTrace = {
  fixtureId: string; inputDigest: Digest;
  events: StateEvent[]; samples: Record<string, number[]>; finalState: Bytes
}
export type CapabilityReport = {
  id: string; version: string; supported: boolean;
  fixtureIds: string[]; failures: string[]; evidenceDigests: Digest[]
}
export type RunEvidence = {
  id: string; candidate: CandidateScope; producerId: string;
  subjectIds: string[]; requirementRevisions: Record<string, Digest>; axes: Axis[];
  requirementIds: string[]; programIds: string[]; taskIds: string[]; scenarioIds: string[];
  inputDigests: Digest[];
  /** Initial state is `not-run`; a path or screenshot name alone is never acceptance. */
  result: 'pass' | 'fail' | 'blocked' | 'not-run'; artifacts: Record<string, Digest>
}
export type RuntimeSession = {
  apply(action: Action): Promise<ActionResult>;
  snapshot(): Promise<WorldSnapshot>;
  dispose(): Promise<void>
}
