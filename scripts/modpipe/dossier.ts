import { canonicalId, classifyResourcePath, DOSSIER_ROLES } from './ids'
import { parseMqo } from './mqo'
import type { AssetRole, Dossier, DossierDetected, DossierEntry, PackKey } from './schema'
import { SCHEMA_VERSION } from './schema'
import { parseLooseJson } from './util'

/**
 * Animation dossier logic. The tool reads what the files declare (parts, clips); the worker records what they mean
 * (rig, states, triggers, events) and the validator checks that judgment against the bytes. Pure: no filesystem access.
 */

export interface DossierAsset {
  id: string
  sourcePath: string
  role: AssetRole
  bytes: Buffer
}

export interface DossierProblem {
  subject: string
  message: string
}

/** Every extracted file whose role can carry motion or behavior, in stable canonical-ID order. */
export const dossierAssets = (pack: PackKey, extracted: ReadonlyMap<string, Buffer>): DossierAsset[] => {
  const assets: DossierAsset[] = []
  for (const [sourcePath, bytes] of extracted) {
    const info = classifyResourcePath(sourcePath)
    if (info && DOSSIER_ROLES.has(info.role)) assets.push({ id: canonicalId(pack, info), sourcePath, role: info.role, bytes })
  }
  return assets.sort((a, b) => (a.id < b.id ? -1 : 1))
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const unique = (items: string[]) => [...new Set(items)]

const jsonOf = (bytes: Buffer): unknown => parseLooseJson(bytes.toString('utf8'))

const boneNames = (bones: unknown): string[] => (Array.isArray(bones) ? bones.flatMap(bone => (isObject(bone) && typeof bone.name === 'string' ? [bone.name] : [])) : [])

const geoBones = (json: unknown): string[] => {
  if (!isObject(json)) return []
  const modern = Array.isArray(json['minecraft:geometry']) ? json['minecraft:geometry'].flatMap(geometry => (isObject(geometry) ? boneNames(geometry.bones) : [])) : []
  const legacy = Object.entries(json).filter(([key]) => key.startsWith('geometry.')).flatMap(([, geometry]) => (isObject(geometry) ? boneNames(geometry.bones) : []))
  return unique([...modern, ...legacy])
}

/** `AddPartRotor` and friends: MCHeli declares every moving part as one of these keys, so they are the static record of its motion. */
const definitionParts = (text: string): string[] => {
  const seen = new Map<string, string>()
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith(';') || line.startsWith('//')) continue
    const key = line.split('=')[0]!.trim()
    if (/^addpart/i.test(key) && !seen.has(key.toLowerCase())) seen.set(key.toLowerCase(), key)
  }
  return [...seen.values()]
}

export const detectStructure = (role: AssetRole, bytes: Buffer): DossierDetected => {
  switch (role) {
    case 'model-mqo': {
      return { format: 'mqo', parts: unique(parseMqo(bytes.toString('utf8')).objects.map(object => object.name)), clips: [] }
    }
    case 'geo-model': {
      return { format: 'geckolib-geo', parts: geoBones(jsonOf(bytes)), clips: [] }
    }
    case 'animation': {
      const json = jsonOf(bytes)
      const animations = isObject(json) && isObject(json.animations) ? json.animations : {}
      const animated = Object.values(animations).flatMap(clip => (isObject(clip) && isObject(clip.bones) ? Object.keys(clip.bones) : []))
      return { format: 'geckolib-animation', parts: unique(animated), clips: Object.keys(animations) }
    }
    case 'definition': {
      return { format: 'mcheli-definition', parts: definitionParts(bytes.toString('utf8')), clips: [] }
    }
    case 'model-tcn': {
      return { format: 'techne', parts: [], clips: [] }
    }
    case 'model-meta': {
      return { format: 'cgmmeta', parts: [], clips: [] }
    }
    case 'ponder': {
      return { format: 'ponder-nbt', parts: [], clips: [] }
    }
    default: {
      return { format: role, parts: [], clips: [] }
    }
  }
}

const skeletonEntry = (asset: DossierAsset): DossierEntry => ({
  assetId: asset.id,
  status: 'todo',
  detected: detectStructure(asset.role, asset.bytes),
  parts: [],
  clips: [],
  states: [],
  events: [],
  evidence: [],
})

export const sameDetected = (a: DossierDetected, b: DossierDetected) => a.format === b.format && JSON.stringify(a.parts) === JSON.stringify(b.parts) && JSON.stringify(a.clips) === JSON.stringify(b.clips)

/**
 * Creates the dossier for a job, or merges into an existing one: new assets get a todo skeleton, existing entries keep the
 * worker's judgment but get fresh tool-detected facts. Entries for assets no longer in the job are kept and reported as stale.
 */
export const syncDossier = (jobId: string, assets: DossierAsset[], existing?: Dossier): { dossier: Dossier, added: string[], stale: string[] } => {
  const byId = new Map(existing?.entries.map(entry => [entry.assetId, entry]))
  const added: string[] = []
  const entries = assets.map(asset => {
    const current = byId.get(asset.id)
    if (!current) {
      added.push(asset.id)
      return skeletonEntry(asset)
    }
    return { ...current, detected: detectStructure(asset.role, asset.bytes) }
  })
  const ids = new Set(assets.map(asset => asset.id))
  const stale = existing?.entries.filter(entry => !ids.has(entry.assetId)) ?? []
  return { dossier: { schemaVersion: SCHEMA_VERSION, jobId, entries: [...entries, ...stale] }, added, stale: stale.map(entry => entry.assetId) }
}

const duplicates = (names: string[]) => names.filter((name, index) => names.indexOf(name) !== index)

/** Problems with one recorded or not-applicable entry; a `todo` entry only reports tampered tool facts. */
export const entryProblems = (entry: DossierEntry, asset: DossierAsset): string[] => {
  const problems: string[] = []
  const actual = detectStructure(asset.role, asset.bytes)
  if (!sameDetected(entry.detected, actual)) problems.push('detected facts differ from the extracted file; they are tool-owned, run `modpipe dossier sync`')
  if (entry.status === 'not-applicable' && (entry.reason?.trim().length ?? 0) < 10) problems.push('not-applicable needs a reason of at least 10 characters')
  if (entry.status !== 'recorded') return problems

  if (!entry.family) problems.push('recorded entry needs a family')
  if (!entry.motion || entry.motion === 'unknown') problems.push('recorded entry needs motion animated, static or code-driven')
  if (entry.evidence.length === 0) problems.push('recorded entry needs at least one evidence reference')
  if (entry.motion === 'animated' && entry.clips.length === 0 && entry.states.length === 0) problems.push('animated entry needs clips or states')
  if (entry.motion === 'code-driven' && !entry.evidence.some(item => item.kind === 'java-class')) problems.push('code-driven entry needs java-class evidence')

  const outsideParts = actual.parts.length > 0 ? entry.parts.filter(part => !actual.parts.includes(part)) : []
  if (outsideParts.length > 0) problems.push(`parts not declared by the file: ${outsideParts.join(', ')}`)
  const clipNames = entry.clips.map(clip => clip.name)
  const outsideClips = actual.clips.length > 0 ? clipNames.filter(name => !actual.clips.includes(name)) : []
  if (outsideClips.length > 0) problems.push(`clips not declared by the file: ${outsideClips.join(', ')}`)
  const repeatedClips = duplicates(clipNames)
  if (repeatedClips.length > 0) problems.push(`duplicate clip names: ${unique(repeatedClips).join(', ')}`)

  const stateNames = entry.states.map(state => state.name)
  const repeatedStates = duplicates(stateNames)
  if (repeatedStates.length > 0) problems.push(`duplicate state names: ${unique(repeatedStates).join(', ')}`)
  for (const state of entry.states) {
    if (state.clip && !clipNames.includes(state.clip)) problems.push(`state "${state.name}" plays clip "${state.clip}" which is not in clips`)
    const unknownNext = state.next.filter(next => !stateNames.includes(next))
    if (unknownNext.length > 0) problems.push(`state "${state.name}" moves to unknown states: ${unknownNext.join(', ')}`)
  }
  return problems
}

/** Full completeness check used by the handoff gate: every asset has a finished, valid entry and nothing is stray. */
export const dossierProblems = (dossier: Dossier, jobId: string, assets: DossierAsset[]): DossierProblem[] => {
  const problems: DossierProblem[] = []
  if (dossier.jobId !== jobId) problems.push({ subject: 'animation-dossier.json', message: `dossier is for ${dossier.jobId}, not ${jobId}` })
  const byAsset = new Map(assets.map(asset => [asset.id, asset]))
  const seen = new Set<string>()
  for (const entry of dossier.entries) {
    if (seen.has(entry.assetId)) problems.push({ subject: entry.assetId, message: 'duplicate dossier entry' })
    seen.add(entry.assetId)
    if (!byAsset.has(entry.assetId)) problems.push({ subject: entry.assetId, message: 'entry is not an animated or behavior asset in this job' })
  }
  for (const asset of assets) {
    const entry = dossier.entries.find(candidate => candidate.assetId === asset.id)
    if (!entry) {
      problems.push({ subject: asset.id, message: 'no dossier entry' })
      continue
    }
    if (entry.status === 'todo') problems.push({ subject: asset.id, message: 'entry is still a todo skeleton' })
    for (const message of entryProblems(entry, asset)) problems.push({ subject: asset.id, message })
  }
  return problems
}
