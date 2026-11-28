import { frameRect, planAnimation, type AnimationGeneration, type McmetaAnimation } from '../../scripts/modpipe/animation'
import type { ViewerPackage, ViewerSource } from './source'

type FaceName = 'north' | 'east' | 'south' | 'west' | 'up' | 'down'
const FACES: FaceName[] = ['north', 'east', 'south', 'west', 'up', 'down']
const BUILTIN_GENERATED = new Set(['builtin/generated', 'item/generated', 'minecraft:builtin/generated', 'minecraft:item/generated'])
const MAX_DEPTH = 32

interface RawFace { texture: string, uv?: [number, number, number, number], rotation?: number, tintindex?: number, cullface?: string }
interface RawElement { from: [number, number, number], to: [number, number, number], rotation?: unknown, faces: Partial<Record<FaceName, RawFace>> }
interface RawModel { parent?: string, textures?: Record<string, string>, elements?: RawElement[], ambientocclusion?: boolean }
interface BlockstateEntry { model: string, x?: number, y?: number, uvlock?: boolean }
interface Blockstate { variants?: Record<string, BlockstateEntry | BlockstateEntry[]>, multipart?: Array<{ apply: BlockstateEntry | BlockstateEntry[] }> }

export interface AtlasSlot { u: number, v: number, su: number, sv: number }

export interface FaceUse {
  element: number
  face: FaceName
  texture: string
  /** Face UV in model units (0..16), after defaults. */
  uv: [number, number, number, number]
}

export interface ResolvedScene {
  /** Shape expected by `renderBlockThree`: parts × variants of resolved models. */
  parts: unknown[][]
  atlas: HTMLCanvasElement
  slots: Map<string, AtlasSlot>
  textures: Map<string, HTMLCanvasElement | undefined>
  faceUses: FaceUse[]
  variants: string[]
  note?: string
  /** `front` for flat item sprites, `iso` for everything with depth. */
  pose: 'iso' | 'front'
}

const splitRef = (ref: string) => {
  const clean = ref.replace(/^\//, '')
  const index = clean.indexOf(':')
  return index === -1 ? { namespace: 'minecraft', path: clean } : { namespace: clean.slice(0, index), path: clean.slice(index + 1) }
}

/** Default face UVs, as in mc-assets worldBlockProvider (from Minecraft-Overviewer). */
const defaultUv = (face: FaceName, from: number[], to: number[]): [number, number, number, number] => ({
  north: [to[0]!, 16 - to[1]!, from[0]!, 16 - from[1]!],
  east: [from[2]!, 16 - to[1]!, to[2]!, 16 - from[1]!],
  south: [from[0]!, 16 - to[1]!, to[0]!, 16 - from[1]!],
  west: [from[2]!, 16 - to[1]!, to[2]!, 16 - from[1]!],
  up: [from[0]!, from[2]!, to[0]!, to[2]!],
  down: [to[0]!, from[2]!, from[0]!, to[2]!],
} as Record<FaceName, [number, number, number, number]>)[face]

/** Decodes a texture; for animated ones (`animation` in the .mcmeta sidecar) only the first frame of the playback sequence is kept. */
const loadImage = async (blob: Blob, animation?: McmetaAnimation, generation: AnimationGeneration = 'modern-1.13+') => {
  const bitmap = await createImageBitmap(blob)
  const planned = animation ? planAnimation(bitmap.width, bitmap.height, animation, generation) : undefined
  const frame = planned?.ok ? frameRect(planned.plan.layout, planned.plan.sequence[0]!.index) : { x: 0, y: 0, width: bitmap.width, height: bitmap.height }
  const canvas = document.createElement('canvas')
  canvas.width = frame.width
  canvas.height = frame.height
  canvas.getContext('2d')!.drawImage(bitmap, frame.x, frame.y, frame.width, frame.height, 0, 0, frame.width, frame.height)
  bitmap.close()
  return canvas
}

const missingTexture = () => {
  const canvas = document.createElement('canvas')
  canvas.width = 16
  canvas.height = 16
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, 16, 16)
  ctx.fillStyle = '#f0f'
  ctx.fillRect(0, 0, 8, 8)
  ctx.fillRect(8, 8, 8, 8)
  return canvas
}

export class ModelResolver {
  issues: string[] = []
  private readonly models = new Map<string, Promise<RawModel | undefined>>()

  constructor (private readonly source: ViewerSource, private readonly pkg: ViewerPackage) {}

  private packageHas (filePath: string) {
    return this.pkg.manifest.assets.find(a => a.path.toLowerCase() === filePath.toLowerCase())
  }

  async readPackageJson<T> (filePath: string) {
    const asset = this.packageHas(filePath)
    const blob = asset && await this.source.file(this.pkg.dir, asset.path)
    return blob ? JSON.parse(await blob.text()) as T : undefined
  }

  private async loadModel (ref: string) {
    const { namespace, path } = splitRef(ref)
    const key = `${namespace}:${path}`
    if (!this.models.has(key)) {
      this.models.set(key, (async () => {
        const fromPackage = await this.readPackageJson<RawModel>(`assets/${namespace}/models/${path}.json`)
        if (fromPackage) return fromPackage
        if (namespace === 'minecraft') {
          const vanilla = await this.source.vanillaModel(path) as RawModel | undefined
          if (vanilla) return vanilla
        }
        this.issues.push(`model ${key} not found in package${namespace === 'minecraft' ? ' or vanilla' : ''}`)
        return undefined
      })())
    }
    return this.models.get(key)!
  }

  /** Walks the parent chain; child textures override parent textures, first elements found win. */
  async flatten (ref: string) {
    const textures: Record<string, string> = {}
    let elements: RawElement[] | undefined
    let ao: boolean | undefined
    let generated = false
    let current: string | undefined = ref
    for (let depth = 0; current && depth < MAX_DEPTH; depth++) {
      if (BUILTIN_GENERATED.has(current)) {
        generated = true
        break
      }
      const model = await this.loadModel(current)
      if (!model) break
      for (const [name, value] of Object.entries(model.textures ?? {})) textures[name] ??= value
      elements ??= model.elements
      ao ??= model.ambientocclusion
      current = model.parent
    }
    return { textures, elements, ao, generated }
  }

  resolveTextureRef (textures: Record<string, string>, ref: string) {
    let value = ref
    for (let hops = 0; hops < MAX_DEPTH; hops++) {
      // mc-assets stores vanilla texture variables as e.g. `block/#all`.
      const variable = /^(?:[\w/]*\/)?#(.+)$/.exec(value)
      if (!variable) return value
      const next = textures[variable[1]!]
      if (!next) {
        this.issues.push(`texture variable #${variable[1]} is unbound`)
        return undefined
      }
      value = next
    }
    this.issues.push(`texture variable chain from ${ref} is cyclic`)
    return undefined
  }

  async loadTexture (ref: string) {
    const { namespace, path } = splitRef(ref)
    const packagePath = `assets/${namespace}/textures/${path}.png`
    const asset = this.packageHas(packagePath)
    const blob = asset ? await this.source.file(this.pkg.dir, asset.path) : namespace === 'minecraft' ? await this.source.vanillaTexture(path) : undefined
    if (!blob) {
      this.issues.push(`texture ${namespace}:${path} not found${namespace === 'minecraft' ? ' (vanilla needs the dev server)' : ''}`)
      return undefined
    }
    const sidecar = asset ? this.packageHas(`${packagePath}.mcmeta`) : undefined
    const sidecarBlob = sidecar ? await this.source.file(this.pkg.dir, sidecar.path) : undefined
    const animation = sidecarBlob ? (JSON.parse(await sidecarBlob.text()) as { animation?: McmetaAnimation }).animation : undefined
    return loadImage(blob, animation, this.pkg.manifest.layout)
  }

  async readBlockstate (filePath: string) {
    return this.readPackageJson<Blockstate>(filePath)
  }

  /** Entries the variant picker offers, and the entry lists that build `renderBlockThree` parts. */
  blockstateParts (blockstate: Blockstate, variant: string | undefined) {
    const asList = (entry: BlockstateEntry | BlockstateEntry[]) => (Array.isArray(entry) ? entry : [entry])
    if (blockstate.variants) {
      const keys = Object.keys(blockstate.variants)
      const chosen = variant && keys.includes(variant) ? variant : keys[0]!
      return { variants: keys, selected: chosen, parts: [asList(blockstate.variants[chosen]!)] }
    }
    const parts = (blockstate.multipart ?? []).map(part => asList(part.apply))
    return { variants: ['(all multipart parts)'], selected: '(all multipart parts)', parts }
  }
}

const buildAtlas = (textures: Map<string, HTMLCanvasElement | undefined>) => {
  const keys = [...textures.keys()].sort()
  const tile = Math.max(16, ...keys.map(k => textures.get(k)?.width ?? 16))
  const columns = Math.max(1, Math.ceil(Math.sqrt(keys.length)))
  const rows = Math.max(1, Math.ceil(keys.length / columns))
  const atlas = document.createElement('canvas')
  atlas.width = columns * tile
  atlas.height = rows * tile
  const ctx = atlas.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  const slots = new Map<string, AtlasSlot>()
  for (const [index, key] of keys.entries()) {
    const x = (index % columns) * tile
    const y = Math.floor(index / columns) * tile
    ctx.drawImage(textures.get(key) ?? missingTexture(), x, y, tile, tile)
    slots.set(key, { u: x / atlas.width, v: y / atlas.height, su: tile / atlas.width, sv: tile / atlas.height })
  }
  return { atlas, slots }
}

const cubeElements = (texture: string): RawElement[] => [{
  from: [0, 0, 0],
  to: [16, 16, 16],
  faces: Object.fromEntries(FACES.map(face => [face, { texture }])),
}]

/** One south-facing quad per layer; a north quad would show mirrored through the double-sided material. */
const flatItemElements = (layers: string[]): RawElement[] => layers.map((texture, i) => ({
  from: [0, 0, 8 + i * 0.01],
  to: [16, 16, 8 + i * 0.01],
  faces: { south: { texture } },
}))

interface ModelInput { ref?: string, x?: number, y?: number, texture?: string }

const isItemTexture = (ref: string) => /^(?:[^:]+:)?items?\//.test(ref)

/** Resolves models into the exact input `renderBlockThree` consumes, plus an atlas canvas and per-face UV usage for the UV panel. */
export const resolveScene = async (resolver: ModelResolver, partInputs: ModelInput[][], variants: string[], note?: string): Promise<ResolvedScene> => {
  const textures = new Map<string, HTMLCanvasElement | undefined>()
  let pose: ResolvedScene['pose'] = 'iso'
  const flattened = await Promise.all(partInputs.map(async inputs => Promise.all(inputs.map(async input => {
    if (input.texture) {
      if (isItemTexture(input.texture)) {
        pose = 'front'
        note ??= 'item texture shown as a flat sprite; not a game model'
        return { input, textures: { layer0: input.texture }, elements: flatItemElements(['#layer0']), ao: false }
      }
      note ??= 'block texture on a unit cube; not a game model'
      return { input, textures: { all: input.texture }, elements: cubeElements('#all'), ao: true }
    }
    const flat = await resolver.flatten(input.ref!)
    let { elements } = flat
    if (!elements && flat.generated) {
      pose = 'front'
      const layers = Object.keys(flat.textures).filter(k => /^layer\d+$/.test(k)).sort().map(k => `#${k}`)
      elements = flatItemElements(layers)
      note ??= 'item/generated models are shown as flat layers, not the in-game extruded item mesh'
    }
    return { input, textures: flat.textures, elements: elements ?? [], ao: flat.ao ?? true }
  }))))

  const resolvedRefs: Array<Array<Array<Record<FaceName, string | undefined>>>> = flattened.map(part => part.map(model => model.elements.map(element => {
    const out = {} as Record<FaceName, string | undefined>
    for (const face of FACES) {
      const raw = element.faces[face]
      if (raw) out[face] = resolver.resolveTextureRef(model.textures, raw.texture)
    }
    return out
  })))
  for (const ref of resolvedRefs.flat(3).flatMap(faces => Object.values(faces))) {
    if (ref && !textures.has(ref)) textures.set(ref, undefined)
  }
  await Promise.all([...textures.keys()].map(async ref => textures.set(ref, await resolver.loadTexture(ref))))
  const { atlas, slots } = buildAtlas(textures)

  const faceUses: FaceUse[] = []
  let elementCounter = 0
  const parts = flattened.map((part, p) => part.map((model, m) => ({
    x: model.input.x,
    y: model.input.y,
    ao: model.ao,
    elements: model.elements.map((element, e) => {
      const elementIndex = elementCounter++
      const faces: Record<string, unknown> = {}
      for (const face of FACES) {
        const raw = element.faces[face]
        const ref = resolvedRefs[p]![m]![e]![face]
        if (!raw) continue
        const slot = ref ? slots.get(ref) : undefined
        if (!slot || !ref) continue
        const uv = raw.uv ?? defaultUv(face, element.from, element.to)
        faceUses.push({ element: elementIndex, face, texture: ref, uv })
        faces[face] = {
          ...raw,
          texture: {
            u: slot.u + uv[0] / 16 * slot.su,
            v: slot.v + uv[1] / 16 * slot.sv,
            su: (uv[2] - uv[0]) / 16 * slot.su,
            sv: (uv[3] - uv[1]) / 16 * slot.sv,
            debugName: ref,
          },
        }
      }
      return { ...element, faces }
    }),
  })))
  return { parts, atlas, slots, textures, faceUses, variants, note, pose }
}
