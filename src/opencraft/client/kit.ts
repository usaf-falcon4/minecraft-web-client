// The screen side of the OpenCraft item list: which entries the list shows, and the picture for each.
import * as THREE from 'three'
import { KIT, kitNbt } from '../kit/kit'
import { vehicleDef } from '../vehicles/catalog'
import { createFigure } from './figures'
import { createVehicleModel } from './models'

/** Pictures are drawn at this size and shrunk by the list. */
const SIZE = 64

let icons: Map<string, string> | undefined

/** Fits the camera round a model, seen from the front, a little to the right and from above. */
const frame = (camera: THREE.OrthographicCamera, root: THREE.Object3D) => {
  const box = new THREE.Box3().setFromObject(root)
  const centre = box.getCenter(new THREE.Vector3())
  camera.position.copy(centre).add(new THREE.Vector3(0.9, 0.7, -1.2).normalize().multiplyScalar(40))
  camera.lookAt(centre)
  camera.updateMatrixWorld(true)
  let left = Number.POSITIVE_INFINITY
  let right = Number.NEGATIVE_INFINITY
  let bottom = Number.POSITIVE_INFINITY
  let top = Number.NEGATIVE_INFINITY
  const corner = new THREE.Vector3()
  for (const x of [box.min.x, box.max.x]) {
    for (const y of [box.min.y, box.max.y]) {
      for (const z of [box.min.z, box.max.z]) {
        corner.set(x, y, z).applyMatrix4(camera.matrixWorldInverse)
        left = Math.min(left, corner.x)
        right = Math.max(right, corner.x)
        bottom = Math.min(bottom, corner.y)
        top = Math.max(top, corner.y)
      }
    }
  }
  const half = Math.max(right - left, top - bottom) / 2 * 1.04
  const midX = (left + right) / 2
  const midY = (bottom + top) / 2
  camera.left = midX - half
  camera.right = midX + half
  camera.bottom = midY - half
  camera.top = midY + half
  camera.near = 1
  camera.far = 90
  camera.updateProjectionMatrix()
}

/** Draws every picture once, from the same box models the game uses. A weapon keeps its own item picture. */
const draw = () => {
  const made = new Map<string, string>()
  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
  } catch {
    // No spare graphics context: the list falls back to the carrier item's picture.
    return made
  }
  try {
    renderer.setPixelRatio(1)
    renderer.setSize(SIZE, SIZE, false)
    renderer.setClearColor(0x00_00_00, 0)
    const scene = new THREE.Scene()
    scene.add(new THREE.AmbientLight(0xff_ff_ff, 1.5))
    const sun = new THREE.DirectionalLight(0xff_ff_ff, 1.6)
    sun.position.set(0.5, 1, -0.4)
    scene.add(sun)
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 90)
    for (const entry of KIT) {
      let model: { root: THREE.Object3D, dispose (): void } | undefined
      if (entry.kind === 'vehicle') {
        const def = vehicleDef(entry.key)
        const vehicle = def && createVehicleModel(def)
        vehicle?.paint(entry.side)
        model = vehicle
      } else if (entry.kind === 'soldier') {
        model = createFigure(entry.key, entry.side)
      }
      if (!model) continue
      scene.add(model.root)
      frame(camera, model.root)
      renderer.render(scene, camera)
      made.set(entry.key, renderer.domElement.toDataURL('image/png'))
      scene.remove(model.root)
      model.dispose()
    }
  } catch (error) {
    console.warn('[opencraft] could not draw the item pictures', error)
  }
  renderer.dispose()
  renderer.forceContextLoss()
  return made
}

/** The picture for an entry, as an image address. Undefined when it has none of its own. */
export const kitIcon = (key: string) => {
  icons ??= draw()
  return icons.get(key)
}

export interface KitListItem {
  type: number
  name: string
  displayName: string
  nbt: ReturnType<typeof kitNbt>
}

/** The entries to show at the top of the item list. Empty outside an OpenCraft single-player world. */
export const kitListItems = (): KitListItem[] => {
  const { bot, loadedData, localServer } = globalThis as any
  // Newer game versions store item data another way, which the carrier items here do not use yet.
  if (!localServer?.openCraftDepot || !loadedData?.itemsByName || bot?.supportFeature?.('itemsWithComponents')) return []
  const items: KitListItem[] = []
  for (const entry of KIT) {
    const carrier = loadedData.itemsByName[entry.carrier]
    if (carrier) items.push({ type: carrier.id, name: carrier.name, displayName: entry.label, nbt: kitNbt(entry) })
  }
  return items
}
