import * as THREE from 'three'
import { renderBlockThree } from 'minecraft-renderer/src/mesher-shared/standaloneRenderer'
import { createItemMeshFromCanvas } from 'minecraft-renderer/src/three/itemMesh'
import type { ResolvedBlockModel } from 'mc-assets/dist/types'
import type { ObjectEntry, BlockItemModelResponse } from './objectCatalog'
import type { ObjectPreview } from './objectPreviewTypes'

type Slot = { u: number, v: number, su: number, sv: number }

export function tintSpritePixels (pixels: Uint8ClampedArray, tint: number) {
  const multiplier = new THREE.Color(tint)
  const color = new THREE.Color()
  for (let i = 0; i < pixels.length; i += 4) {
    color.setRGB(pixels[i]! / 255, pixels[i + 1]! / 255, pixels[i + 2]! / 255, THREE.SRGBColorSpace).multiply(multiplier).convertLinearToSRGB()
    pixels[i] = Math.round(color.r * 255); pixels[i + 1] = Math.round(color.g * 255); pixels[i + 2] = Math.round(color.b * 255)
  }
}

/** Transform texture references, retaining the actual elements and authored rotations. */
export function atlasModelParts (parts: ResolvedBlockModel[][], slots: ReadonlyMap<string, Slot>) {
  return parts.map(part => part.map(model => ({
    ...model,
    elements: (model.elements ?? []).map(element => ({
      ...element,
      faces: Object.fromEntries(Object.entries(element.faces).map(([direction, face]) => {
        const slot = slots.get(face.texture)
        if (!slot) throw new Error(`Missing authored texture ${face.texture}`)
        const [x, y, z] = element.from
        const [X, Y, Z] = element.to
        const defaults: Record<string, number[]> = { north: [X, 16 - Y, x, 16 - y], east: [z, 16 - Y, Z, 16 - y], south: [x, 16 - Y, X, 16 - y], west: [Z, 16 - Y, z, 16 - y], up: [x, z, X, Z], down: [X, z, x, Z] }
        const uv = face.uv ?? defaults[direction]!
        return [direction, { ...face, texture: { u: slot.u + uv[0]! / 16 * slot.su, v: slot.v + uv[1]! / 16 * slot.sv, su: (uv[2]! - uv[0]!) / 16 * slot.su, sv: (uv[3]! - uv[1]!) / 16 * slot.sv } }]
      })),
    })),
  })))
}

export async function loadBlockItemPreview (entry: ObjectEntry, signal: AbortSignal): Promise<ObjectPreview> {
  if (entry.kind !== 'block' && entry.kind !== 'item') throw new Error('This adapter requires a vanilla block or item')
  const response = await fetch(`/__graphics/model/${entry.kind}/${encodeURIComponent(entry.name)}`, { signal })
  const model = await response.json() as BlockItemModelResponse & { error?: string }
  if (!response.ok) throw new Error(model.error ?? `Model unavailable (${response.status})`)
  signal.throwIfAborted()
  const images = new Map<string, ImageBitmap>()
  const object = new THREE.Group()
  const textures: THREE.Texture[] = []
  let disposed = false
  const dispose = () => {
    if (disposed) return
    disposed = true
    object.traverse(child => {
      if (!(child instanceof THREE.Mesh)) return
      child.geometry.dispose()
      for (const material of [child.material].flat()) material.dispose()
    })
    for (const texture of textures) texture.dispose()
    for (const image of images.values()) image.close()
  }
  try {
    for (const [ref, url] of Object.entries(model.textures)) {
      const result = await fetch(url, { signal })
      images.set(ref, await createImageBitmap(await result.blob()))
      signal.throwIfAborted()
    }
    if (model.spriteLayers) {
      const layers = model.spriteLayers.map(ref => {
        const image = images.get(ref)
        if (!image) throw new Error(`Missing item layer ${ref}`)
        return image
      })
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(...layers.map(image => image.width)); canvas.height = Math.max(...layers.map(image => image.height))
      const context = canvas.getContext('2d')!
      for (const [index, image] of layers.entries()) {
        const layer = document.createElement('canvas'); layer.width = canvas.width; layer.height = canvas.height
        const layerContext = layer.getContext('2d')!
        layerContext.drawImage(image, 0, 0, layer.width, layer.height)
        const tint = model.spriteTints?.[index]
        if (tint !== undefined && tint !== null) {
          const pixels = layerContext.getImageData(0, 0, layer.width, layer.height)
          tintSpritePixels(pixels.data, tint)
          layerContext.putImageData(pixels, 0, 0)
        }
        context.drawImage(layer, 0, 0)
      }
      const mesh = createItemMeshFromCanvas(canvas, { depth: 1 / 16 })
      const map = (mesh.material as THREE.MeshStandardMaterial).map!
      map.colorSpace = THREE.SRGBColorSpace
      textures.push(map)
      object.add(mesh)
    } else if (model.parts) {
      const tile = Math.max(16, ...[...images.values()].map(image => Math.max(image.width, image.height)))
      const columns = Math.max(1, Math.ceil(Math.sqrt(images.size)))
      const canvas = document.createElement('canvas')
      canvas.width = tile * columns; canvas.height = tile * Math.max(1, Math.ceil(images.size / columns))
      const context = canvas.getContext('2d')!; context.imageSmoothingEnabled = false
      const slots = new Map<string, Slot>()
      for (const [index, [ref, image]] of [...images].entries()) {
        const x = index % columns * tile; const y = Math.floor(index / columns) * tile
        context.drawImage(image, x, y, tile, tile)
        slots.set(ref, { u: x / canvas.width, v: y / canvas.height, su: tile / canvas.width, sv: tile / canvas.height })
      }
      const map = new THREE.CanvasTexture(canvas)
      map.magFilter = map.minFilter = THREE.NearestFilter; map.flipY = false; map.colorSpace = THREE.SRGBColorSpace
      textures.push(map)
      const parts = atlasModelParts(model.parts, slots)
      const geometry = renderBlockThree(parts as any, undefined as any, 'plains', undefined as any, parts.map(() => 0) as any)
      if (!geometry.getAttribute('position')?.count) { geometry.dispose(); throw new Error('The selected object has no visible authored geometry') }
      object.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map, vertexColors: true, alphaTest: 0.1, side: THREE.DoubleSide, roughness: 0.6 })))
    } else { throw new Error('No supported authored geometry is provided') }
    signal.throwIfAborted()
    return { object, representation: model.representation, animations: [], sampleAt () {}, dispose }
  } catch (error) {
    dispose()
    throw error
  }
}
