import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { framePreviewObject } from './objectPreviewBounds'

describe('preview framing after skin binding', () => {
  it('frames an attached skin scaled after binding at its actual posed size', () => {
    const geometry = new THREE.BoxGeometry(16, 16, 16)
    const count = geometry.attributes.position!.count
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(count * 4), 4))
    const weights = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) weights[i * 4] = 1
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4))
    const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshStandardMaterial())
    const bone = new THREE.Bone(); mesh.add(bone); mesh.bind(new THREE.Skeleton([bone]))
    mesh.scale.setScalar(1 / 16)
    const group = framePreviewObject(mesh)
    group.updateMatrixWorld(true)
    const bounds = new THREE.Box3().setFromObject(group, true)
    const size = bounds.getSize(new THREE.Vector3())
    expect(Math.max(size.x, size.y, size.z)).toBeCloseTo(2.4)
    expect(bounds.min.y).toBeCloseTo(0.02)
  })
})
