import * as THREE from 'three'
import { IdleAnimation, RunningAnimation, WalkingAnimation, WaveAnimation, type PlayerObject } from 'skinview3d'
import { applyLegRig, createLegRig } from 'minecraft-renderer/src/three/entity/legWalkAnimation'
import type { EntityDebugFlags } from 'minecraft-renderer/src/three/entity/EntityMesh'
import type { ObjectEntry } from './objectCatalog'
import type { ObjectPreview } from './objectPreviewTypes'

const PLAYER_ANIMATIONS = [
  { id: 'idle', label: 'Idle (procedural)', duration: 4 },
  { id: 'walk', label: 'Walk (procedural)', duration: 4 },
  { id: 'run', label: 'Run (procedural)', duration: 4 },
  { id: 'wave', label: 'Wave (procedural)', duration: 2 },
] as const

function validateTime (seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) throw new Error('Animation time must be a finite, nonnegative number')
}

/** Evaluate an absolute time, restoring every joint before switching procedural scenarios. */
export function createPlayerPoseSampler (player: PlayerObject): ObjectPreview['sampleAt'] {
  const rest: Array<{ node: THREE.Object3D, position: THREE.Vector3, quaternion: THREE.Quaternion, scale: THREE.Vector3 }> = []
  player.traverse(node => rest.push({ node, position: node.position.clone(), quaternion: node.quaternion.clone(), scale: node.scale.clone() }))
  const animations = { idle: new IdleAnimation(), walk: new WalkingAnimation(), run: new RunningAnimation(), wave: new WaveAnimation() }
  const restY = player.position.y
  return (clipId, seconds) => {
    validateTime(seconds)
    if (clipId && !Object.hasOwn(animations, clipId)) throw new Error(`Unsupported player animation: ${clipId}`)
    for (const { node, position, quaternion, scale } of rest) {
      node.position.copy(position)
      node.quaternion.copy(quaternion)
      node.scale.copy(scale)
    }
    if (clipId) {
      const animation = animations[clipId as keyof typeof animations]
      animation.progress = seconds
      animation.update(player, 0)
      // skinview3d writes a zero-centered run bounce, while the renderer factory starts at Y=16.
      if (clipId === 'run') player.position.y += restY
    }
    player.updateMatrixWorld(true)
  }
}

function disposeGeometryAndMaterials (object: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>()
  const materials = new Set<THREE.Material>()
  const skeletons = new Set<THREE.Skeleton>()
  object.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return
    geometries.add(node.geometry)
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) materials.add(material)
    if (node instanceof THREE.SkinnedMesh) skeletons.add(node.skeleton)
  })
  for (const geometry of geometries) geometry.dispose()
  for (const material of materials) material.dispose()
  for (const skeleton of skeletons) skeleton.dispose()
}

function visibleTextureMaps (object: THREE.Object3D): THREE.Texture[] {
  const maps: THREE.Texture[] = []
  object.traverseVisible(node => {
    if (!(node instanceof THREE.Mesh)) return
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      const { map } = (material as THREE.MeshBasicMaterial)
      if (!map) throw new Error(`Entity mesh ${node.name || '(unnamed)'} has no texture representation`)
      maps.push(map)
    }
  })
  if (!maps.length) throw new Error('The entity factory returned no visible textured geometry')
  return maps
}

/** Factory textures use fetch/ImageBitmap rather than THREE.DefaultLoadingManager. */
async function waitForImages (ready: () => boolean, signal: AbortSignal, label: string): Promise<void> {
  return new Promise((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const deadline = Date.now() + 15_000
    const finish = (error?: unknown) => {
      clearTimeout(timer)
      signal.removeEventListener('abort', aborted)
      if (error) reject(error)
      else resolve()
    }
    const aborted = () => finish(new DOMException('Entity preview load aborted', 'AbortError'))
    const check = () => {
      if (signal.aborted) { aborted(); return }
      try {
        if (ready()) { finish(); return }
        if (Date.now() >= deadline) { finish(new Error(`Timed out loading textures for ${label}`)); return }
        timer = setTimeout(check, 25)
      } catch (error) {
        finish(error)
      }
    }
    signal.addEventListener('abort', aborted, { once: true })
    check()
  })
}

function imagesReady (object: THREE.Object3D) {
  return visibleTextureMaps(object).every(texture => {
    const image = texture.image as { width?: number, height?: number } | undefined
    return (image?.width ?? 0) > 0 && (image?.height ?? 0) > 0
  })
}

async function loadPlayerPreview (signal: AbortSignal, skinUrl?: string): Promise<ObjectPreview> {
  const [{ createPlayerObject, applySkinToPlayerObject }, { stevePngUrl }] = await Promise.all([
    import('minecraft-renderer/src/lib/createPlayerObject'),
    import('minecraft-renderer/src/lib/utils/skins'),
  ])
  signal.throwIfAborted()
  const { wrapper, playerObject } = createPlayerObject({})
  // The default skin has no cape, ears or elytra sheet.
  playerObject.backEquipment = null
  playerObject.ears.visible = false
  let disposed = false
  const dispose = () => {
    if (disposed) return
    disposed = true
    disposeGeometryAndMaterials(wrapper)
    playerObject.skin.map?.dispose()
  }
  let skinApplied = false
  // This installed helper catches its own failures. Image checks below must still reject a missing skin.
  void applySkinToPlayerObject(playerObject, skinUrl ?? stevePngUrl).then(() => {
    skinApplied = true
    if (disposed) playerObject.skin.map?.dispose()
  })
  try {
    await waitForImages(() => skinApplied && imagesReady(wrapper), signal, 'player skin')
    return {
      object: wrapper,
      representation: `minecraft-renderer player geometry; ${skinUrl ? 'selected local PNG skin' : 'bundled mc-assets default Steve skin'}; procedural skinview3d scenarios`,
      animations: PLAYER_ANIMATIONS,
      sampleAt: createPlayerPoseSampler(playerObject as unknown as PlayerObject),
      dispose,
    }
  } catch (error) {
    dispose()
    throw error
  }
}

export async function loadEntityPreview (entry: ObjectEntry, signal: AbortSignal, wolfTexture?: string): Promise<ObjectPreview> {
  signal.throwIfAborted()
  if (entry.kind !== 'entity') throw new Error('The entity adapter requires an entity registry entry')
  if (entry.name === 'player') return loadPlayerPreview(signal, entry.skinUrl)
  if (['item', 'item_frame', 'glow_item_frame'].includes(entry.name)) {
    throw new Error(`${entry.displayName} requires entity item state that this object preview does not provide`)
  }
  const { EntityMesh } = await import('minecraft-renderer/src/three/entity/EntityMesh')
  signal.throwIfAborted()
  const debug: EntityDebugFlags = {}
  const object = new EntityMesh('1.21.4', entry.name, undefined, {}, debug).mesh
  if (!object) throw new Error(`No bundled entity model is available for ${entry.displayName} (${entry.name})`)
  let hdTexture: THREE.Texture | undefined
  let disposed = false
  const dispose = () => {
    if (disposed) return
    disposed = true
    // Bedrock maps belong to the renderer cache; OBJ maps are allocated by this factory invocation.
    const ownedMaps = debug.type === 'obj' ? new Set<THREE.Texture>() : undefined
    if (ownedMaps) {
      object.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return
        for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
          const { map } = (material as THREE.MeshBasicMaterial)
          if (map) ownedMaps.add(map)
        }
      })
    }
    disposeGeometryAndMaterials(object)
    for (const texture of ownedMaps ?? []) texture.dispose()
    hdTexture?.dispose()
  }
  try {
    await waitForImages(() => imagesReady(object), signal, entry.displayName)
    if (entry.name === 'wolf' && wolfTexture) {
      const response = await fetch(wolfTexture, { signal })
      if (!response.ok) throw new Error('HD wolf texture is unavailable')
      const bitmap = await createImageBitmap(await response.blob())
      const canvas = document.createElement('canvas'); canvas.width = bitmap.width; canvas.height = bitmap.height
      canvas.getContext('2d')!.drawImage(bitmap, 0, 0); bitmap.close()
      signal.throwIfAborted()
      hdTexture = new THREE.CanvasTexture(canvas)
      hdTexture.colorSpace = THREE.SRGBColorSpace
      hdTexture.magFilter = hdTexture.minFilter = THREE.NearestFilter
      object.traverse(child => {
        if (!(child instanceof THREE.Mesh)) return
        for (const material of [child.material].flat()) {
          const mapped = material as THREE.MeshBasicMaterial
          if (mapped.map) { mapped.map = hdTexture!; mapped.needsUpdate = true }
        }
      })
    }
    const rig = createLegRig(object, entry.name)
    return {
      object,
      representation: `minecraft-renderer bundled ${debug.type ?? 'entity'} model${wolfTexture && entry.name === 'wolf' ? '; Faithful 32x wolf texture (128×64)' : ''}; registry 1.21.4, bundled model version varies`,
      animations: rig ? [{ id: 'walk', label: 'Walk (procedural leg rig)', duration: 4 }] : [],
      sampleAt (clipId, seconds) {
        validateTime(seconds)
        if (clipId && (clipId !== 'walk' || !rig)) throw new Error(`Unsupported ${entry.name} animation: ${clipId}`)
        if (rig) applyLegRig(rig, seconds * 8, clipId ? 0.65 : 0)
        object.updateMatrixWorld(true)
        object.traverse(node => { if (node instanceof THREE.SkinnedMesh) node.skeleton.update() })
      },
      dispose,
    }
  } catch (error) {
    dispose()
    throw error
  }
}
