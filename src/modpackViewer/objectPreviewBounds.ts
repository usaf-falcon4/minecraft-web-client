import * as THREE from 'three'

export function framePreviewObject (object: THREE.Object3D) {
  // SkinnedMesh's override refreshes bindMatrixInverse after factory scaling.
  object.updateMatrixWorld(true)
  const bounds = new THREE.Box3().setFromObject(object, true)
  const size = bounds.getSize(new THREE.Vector3())
  const maximum = Math.max(size.x, size.y, size.z)
  if (!Number.isFinite(maximum) || maximum <= 0) throw new Error('The selected model has no finite visible bounds')
  const scale = 2.4 / maximum
  const center = bounds.getCenter(new THREE.Vector3())
  const group = new THREE.Group()
  group.add(object); group.scale.setScalar(scale)
  group.position.set(-center.x * scale, -bounds.min.y * scale + 0.02, -center.z * scale)
  group.updateMatrixWorld(true)
  return group
}
