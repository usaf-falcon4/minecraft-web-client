import * as THREE from 'three'
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js'
import { renderBlockThree } from 'minecraft-renderer/src/mesher-shared/standaloneRenderer'
import type { ManifestAsset } from '../../scripts/modpipe/schema'
import type { ViewerPackage, ViewerSource } from './source'
import type { ObjectPreview } from './objectPreviewTypes'
import { ModelResolver, resolveScene } from './modelResolver'

/** Read local built-package bytes through the existing source boundary. */
export async function loadPackagePreview (source: ViewerSource, pkg: ViewerPackage, asset: ManifestAsset, signal: AbortSignal): Promise<ObjectPreview> {
  signal.throwIfAborted()
  const object = new THREE.Group()
  object.name = asset.path
  const textures = new Set<THREE.Texture>()
  let disposed = false
  const dispose = () => {
    if (disposed) return
    disposed = true
    const geometries = new Set<THREE.BufferGeometry>()
    const materials = new Set<THREE.Material>()
    object.traverse(child => {
      if (!(child instanceof THREE.Mesh || child instanceof THREE.Line || child instanceof THREE.Points)) return
      geometries.add(child.geometry)
      for (const material of [child.material].flat()) materials.add(material)
    })
    for (const geometry of geometries) geometry.dispose()
    for (const material of materials) material.dispose()
    for (const texture of textures) texture.dispose()
  }
  // ViewerSource has no AbortSignal parameter. Guard completion of every pending source read.
  const read = async <T>(operation: Promise<T>) => {
    const value = await operation
    signal.throwIfAborted()
    return value
  }
  const guarded: ViewerSource = {
    ...source,
    async file (dir, file) { signal.throwIfAborted(); return read(source.file(dir, file)) },
    async vanillaModel (name) { signal.throwIfAborted(); return read(source.vanillaModel(name)) },
    async vanillaTexture (name) { signal.throwIfAborted(); return read(source.vanillaTexture(name)) },
  }
  try {
    if (!['model', 'blockstate', 'texture', 'model-obj'].includes(asset.role)) throw new Error(`${asset.role}: unsupported package preview role`)
    const blob = await guarded.file(pkg.dir, asset.path)
    if (!blob) throw new Error(`Package file missing: ${asset.path}`)
    let representation: string
    if (asset.role === 'model-obj') {
      const parsed = new OBJLoader().parse(await read(blob.text()))
      object.add(parsed)
      let triangles = 0
      const oldMaterials = new Set<THREE.Material>()
      parsed.traverse(child => {
        if (!(child instanceof THREE.Mesh)) return
        triangles += (child.geometry.index?.count ?? child.geometry.getAttribute('position')?.count ?? 0) / 3
        for (const material of [child.material].flat()) oldMaterials.add(material)
        child.material = new THREE.MeshStandardMaterial({ color: '#aaa', roughness: 0.7, side: THREE.DoubleSide })
      })
      for (const material of oldMaterials) material.dispose()
      if (!triangles) throw new Error(`${asset.path}: no authored triangle geometry`)
      representation = 'Authored package OBJ geometry; neutral gray material; MTL textures not applied; no animation supplied'
    } else if (asset.role === 'texture') {
      const bitmap = await createImageBitmap(blob)
      try {
        signal.throwIfAborted()
        const canvas = document.createElement('canvas')
        canvas.width = bitmap.width; canvas.height = bitmap.height
        canvas.getContext('2d')!.drawImage(bitmap, 0, 0)
        const map = new THREE.CanvasTexture(canvas)
        map.colorSpace = THREE.SRGBColorSpace
        map.magFilter = map.minFilter = THREE.NearestFilter
        textures.add(map)
        const aspect = canvas.width / canvas.height
        const geometry = new THREE.PlaneGeometry(Math.min(1, aspect), Math.min(1, 1 / aspect))
        object.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, alphaTest: 0.1, roughness: 0.7 })))
        representation = 'Authored package texture swatch (flat image/full texture sheet); not a block model; no texture animation playback'
      } finally { bitmap.close() }
    } else {
      const resolver = new ModelResolver(guarded, pkg)
      let inputs: Array<Array<{ ref?: string, model?: string, x?: number, y?: number }>>
      let choice = 'authored JSON model'
      if (asset.role === 'blockstate') {
        const blockstate = JSON.parse(await read(blob.text())) as {
          variants?: Record<string, { model: string, x?: number, y?: number } | Array<{ model: string, x?: number, y?: number }>>
          multipart?: Array<{ when?: unknown, apply: { model: string, x?: number, y?: number } | Array<{ model: string, x?: number, y?: number }> }>
        }
        if (blockstate.multipart?.some(part => part.when !== undefined)) throw new Error('Conditional multipart preview requires an explicit selected block state')
        if (blockstate.variants) {
          const variant = Object.keys(blockstate.variants)[0]
          if (variant === undefined) throw new Error('Blockstate supplies no variants')
          const entry = blockstate.variants[variant]
          inputs = [[(Array.isArray(entry) ? entry[0] : entry)]]
          choice = `blockstate first declared variant ${JSON.stringify(variant)}; first weighted model alternative`
        } else {
          inputs = (blockstate.multipart ?? []).map(part => [(Array.isArray(part.apply) ? part.apply[0] : part.apply)])
          choice = 'unconditional multipart state; first weighted model alternative'
        }
      } else {
        const ref = asset.aliases.resourceLocation
        if (!ref) throw new Error('Package model has no resource location')
        inputs = [[{ ref }]]
      }
      if (!inputs.length || inputs.some(part => !part[0]?.model && !part[0]?.ref)) throw new Error('Package blockstate supplies no model reference')
      // Blockstate entries use `model`; resolveScene expects `ref`.
      const modelInputs = inputs.map(part => part.map(entry => ({ ref: entry.ref ?? entry.model!, x: entry.x, y: entry.y })))
      const resolved = await resolveScene(resolver, modelInputs, [choice])
      signal.throwIfAborted()
      if (resolver.issues.length || [...resolved.textures.values()].some(texture => !texture)) throw new Error(`Package model has unresolved resources: ${resolver.issues.join('; ')}`)
      const map = new THREE.CanvasTexture(resolved.atlas)
      map.colorSpace = THREE.SRGBColorSpace
      map.magFilter = map.minFilter = THREE.NearestFilter
      map.flipY = false
      textures.add(map)
      const geometry = renderBlockThree(resolved.parts as any, undefined as any, 'plains', undefined as any, resolved.parts.map(() => 0) as any)
      if (!geometry.getAttribute('position')?.count) { geometry.dispose(); throw new Error('Package model has no authored visible geometry') }
      object.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map, vertexColors: true, alphaTest: 0.1, side: THREE.DoubleSide, roughness: 0.7 })))
      representation = `Package ${choice}${resolved.note ? `; ${resolved.note}` : ''}; textures decoded; texture animations use their first frame only`
    }
    signal.throwIfAborted()
    return { object, representation, animations: [], sampleAt () {}, dispose }
  } catch (error) {
    dispose()
    throw error
  }
}
