import type { AssetRole, ExtractKind, Layout, PackKey } from './schema'

export const PROFILE_PREFIX: Record<PackKey, 'voltz' | 'cgb'> = {
  'voltz': 'voltz',
  'create-guns-boats': 'cgb',
}

export const PACK_LAYOUT: Record<PackKey, Layout> = {
  'voltz': 'legacy-1.7',
  'create-guns-boats': 'modern-1.13+',
}

export const PACK_MINECRAFT: Record<PackKey, string> = {
  'voltz': '1.7.10',
  'create-guns-boats': '1.19.2',
}

export interface ResourcePathInfo {
  scope: 'assets' | 'data'
  namespace: string
  role: AssetRole
  /** Path under the namespace with the role folder removed and the extension kept, e.g. `items/saw.png`. */
  subPath: string
  /** Embedded resourcepack/datapack the file lives in (`resourcepacks/legacy_palettes`); undefined for base content. */
  layer?: string
}

const KIND_ROLES: Record<ExtractKind, AssetRole[]> = {
  textures: ['texture', 'texture-mcmeta'],
  models: ['model', 'model-obj', 'model-mtl', 'model-mqo', 'model-tcn', 'model-meta'],
  blockstates: ['blockstate'],
  sounds: ['sound', 'sound-index'],
  lang: ['lang'],
  recipes: ['recipe'],
  loot: ['loot'],
  tags: ['tag'],
  animations: ['animation', 'geo-model'],
  particles: ['particle'],
  definitions: ['definition'],
  ponder: ['ponder'],
  shaders: ['shader'],
}

export const rolesForKinds = (kinds: ExtractKind[]) => new Set(kinds.flatMap(kind => KIND_ROLES[kind]))

/** Roles whose motion or effects need an animation dossier because static extraction cannot see how they behave. */
export const DOSSIER_ROLES: ReadonlySet<AssetRole> = new Set<AssetRole>(['animation', 'geo-model', 'definition', 'particle', 'ponder', 'model-mqo', 'model-tcn', 'model-meta'])

/**
 * Mod-specific definition folders whose `.txt` files describe objects (vehicles, weapons, HUDs) rather than assets.
 * MCHeli reads rotor, gear, turret and weapon parameters from these, so they are the closest static record of its motion.
 */
const DEFINITION_FOLDERS: Record<string, readonly string[]> = {
  mcheli: ['helicopters', 'planes', 'tanks', 'vehicles', 'weapons', 'throwable', 'hud'],
}

/** Pre-1.8 mods keep some PNGs outside `textures/`. They are textures too, under a prefix that keeps their ids apart from `textures/` files. */
const LEGACY_TEXTURE_FOLDERS = ['gui', 'render', 'armor'] as const

const REBASE: Array<{ pattern: RegExp, layer: (match: RegExpExecArray) => string | undefined, inner: number }> = [
  // Loose mod folders, e.g. mods/mcheli/assets/mcheli/...: their namespace is their identity, so no layer.
  { pattern: /^mods\/[^/]+\/((?:assets|data)\/.+)$/, layer: () => undefined, inner: 1 },
  // Resource packs and data packs embedded in a container: their paths mirror base content and need their own layer.
  { pattern: /^(resourcepacks|datapacks|packs)\/([^/]+)\/((?:assets|data)\/.+)$/, layer: m => `${m[1]}/${m[2]}`, inner: 3 },
]

/** Strips a loose-mod or embedded-pack prefix so the rest classifies like ordinary `assets/` or `data/` content. */
export const rebaseResourcePath = (resourcePath: string): { inner: string, layer?: string } => {
  for (const { pattern, layer, inner } of REBASE) {
    const match = pattern.exec(resourcePath)
    if (match) return { inner: match[inner]!, layer: layer(match) }
  }
  return { inner: resourcePath }
}

/** Classifies a resource path inside a container. Returns undefined for paths outside assets/ and data/ or with unknown roles. */
export const classifyResourcePath = (resourcePath: string): ResourcePathInfo | undefined => {
  const { inner, layer } = rebaseResourcePath(resourcePath)
  const info = classifyInner(inner)
  return info && layer ? { ...info, layer } : info
}

const classifyInner = (resourcePath: string): ResourcePathInfo | undefined => {
  const match = /^(assets|data)\/([^/]+)\/(.+)$/.exec(resourcePath)
  if (!match) return undefined
  const [, scope, namespace, rest] = match as unknown as [string, 'assets' | 'data', string, string]
  const lower = rest.toLowerCase()
  const strip = (folder: string) => rest.slice(folder.length + 1)

  if (scope === 'assets') {
    if (lower === 'sounds.json') return { scope, namespace, role: 'sound-index', subPath: rest }
    if (lower.startsWith('textures/')) {
      if (lower.endsWith('.png.mcmeta')) return { scope, namespace, role: 'texture-mcmeta', subPath: strip('textures') }
      if (lower.endsWith('.png')) return { scope, namespace, role: 'texture', subPath: strip('textures') }
    }
    for (const folder of LEGACY_TEXTURE_FOLDERS) {
      if (lower.startsWith(`${folder}/`) && lower.endsWith('.png')) return { scope, namespace, role: 'texture', subPath: `legacy-${folder}/${strip(folder)}` }
    }
    if (lower.startsWith('models/')) {
      if (lower.endsWith('.json')) return { scope, namespace, role: 'model', subPath: strip('models') }
      if (lower.endsWith('.obj')) return { scope, namespace, role: 'model-obj', subPath: strip('models') }
      if (lower.endsWith('.mtl')) return { scope, namespace, role: 'model-mtl', subPath: strip('models') }
      if (lower.endsWith('.mqo')) return { scope, namespace, role: 'model-mqo', subPath: strip('models') }
      if (lower.endsWith('.tcn')) return { scope, namespace, role: 'model-tcn', subPath: strip('models') }
      if (lower.endsWith('.cgmmeta')) return { scope, namespace, role: 'model-meta', subPath: strip('models') }
    }
    if (lower.startsWith('blockstates/') && lower.endsWith('.json')) return { scope, namespace, role: 'blockstate', subPath: strip('blockstates') }
    if (lower.startsWith('sounds/') && lower.endsWith('.ogg')) return { scope, namespace, role: 'sound', subPath: strip('sounds') }
    if (lower.startsWith('lang/') && (lower.endsWith('.lang') || lower.endsWith('.json'))) return { scope, namespace, role: 'lang', subPath: strip('lang') }
    if (lower.startsWith('language/') && lower.endsWith('.lang')) return { scope, namespace, role: 'lang', subPath: strip('language') }
    if (lower.startsWith('particles/') && lower.endsWith('.json')) return { scope, namespace, role: 'particle', subPath: strip('particles') }
    if (lower.startsWith('animations/') && lower.endsWith('.json')) return { scope, namespace, role: 'animation', subPath: strip('animations') }
    if (lower.startsWith('geo/') && lower.endsWith('.json')) return { scope, namespace, role: 'geo-model', subPath: strip('geo') }
    if (lower.startsWith('ponder/') && lower.endsWith('.nbt')) return { scope, namespace, role: 'ponder', subPath: strip('ponder') }
    if (lower.startsWith('shaders/') && /\.(json|fsh|vsh|glsl)$/.test(lower)) return { scope, namespace, role: 'shader', subPath: strip('shaders') }
    const definitionFolder = DEFINITION_FOLDERS[namespace.toLowerCase()]?.find(folder => lower.startsWith(`${folder}/`))
    if (definitionFolder && lower.endsWith('.txt')) return { scope, namespace, role: 'definition', subPath: rest }
    return undefined
  }
  if (lower.startsWith('recipes/') && lower.endsWith('.json')) return { scope, namespace, role: 'recipe', subPath: strip('recipes') }
  if (lower.startsWith('loot_tables/') && lower.endsWith('.json')) return { scope, namespace, role: 'loot', subPath: strip('loot_tables') }
  if (lower.startsWith('tags/') && lower.endsWith('.json')) return { scope, namespace, role: 'tag', subPath: strip('tags') }
  return undefined
}

const stripExtension = (subPath: string) => subPath.replace(/\.png\.mcmeta$/i, '.mcmeta').replaceAll(/\.[^./]+$/g, '')

export const canonicalNamespace = (namespace: string) => namespace.toLowerCase().replaceAll(/[^\d_a-z-]/g, '_')

const layerSegment = (layer: string) => `layer-${layer.replaceAll('/', '-').replaceAll(/[^\w.-]/g, '_')}`

/** `<profile>:<namespace>/<role>/[layer-<kind>-<pack>/]<path-without-extension>`; derived from the resource path, never from labels. */
export const canonicalId = (pack: PackKey, info: ResourcePathInfo) => `${PROFILE_PREFIX[pack]}:${canonicalNamespace(info.namespace)}/${info.role}/${info.layer ? `${layerSegment(info.layer)}/` : ''}${stripExtension(info.subPath)}`

export const resourceLocation = (info: ResourcePathInfo) => `${info.namespace}:${stripExtension(info.subPath)}`

/** Model/texture reference such as `ns:block/stone` or `block/stone` resolved to a container path. */
export const referenceToPath = (ref: string, folder: 'models' | 'textures', extension: string) => {
  const [namespace, refPath] = ref.includes(':') ? ref.split(':', 2) as [string, string] : ['minecraft', ref]
  return { namespace, path: `assets/${namespace}/${folder}/${refPath}${extension}` }
}
