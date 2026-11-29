import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { buildMeshPreviewBvh, MAX_PREVIEW_TRIANGLES, snapshotMeshPreview, traceAlphaPolicy } from './meshPreviewTracer'

const triangle = () => new THREE.BufferGeometry()
  .setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 2, 0], 3))
  .setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2))

describe('real mesh tracing snapshot', () => {
  it('honors authored alpha test and refuses surviving fractional blending', () => {
    const material = new THREE.MeshStandardMaterial({ transparent: true, alphaTest: 0.1 })
    expect(traceAlphaPolicy(material, [0, 0, 0, 0, 255, 255, 255, 255])).toEqual({ cutoff: 0.1, transparent: true })
    expect(() => traceAlphaPolicy(material, [255, 255, 255, 128])).toThrow(/fractional/i)
    expect(traceAlphaPolicy(new THREE.MeshStandardMaterial(), [0, 0, 0, 0])).toEqual({ cutoff: 0, transparent: false })
  })
  it('keeps transformed non-box triangles, authored UVs and group material identity', () => {
    const geometry = triangle().toNonIndexed()
    geometry.setIndex([0, 1, 2, 2, 1, 0])
    geometry.addGroup(0, 3, 1)
    geometry.addGroup(3, 3, 0)
    geometry.setDrawRange(0, 3)
    const materials = [new THREE.MeshBasicMaterial({ color: 'red' }), new THREE.MeshStandardMaterial({ color: 'blue' })]
    const mesh = new THREE.Mesh(geometry, materials)
    mesh.rotation.y = Math.PI / 2
    mesh.position.set(3, 4, 5)
    const snapshot = snapshotMeshPreview(mesh)
    expect(snapshot.triangles).toHaveLength(1)
    const face = snapshot.triangles[0]
    expect(face.positions[1].distanceTo(new THREE.Vector3(3, 4, 4))).toBeLessThan(1e-6)
    expect(face.uvs.map(uv => uv.toArray())).toEqual([[0, 0], [1, 0], [0, 1]])
    expect(snapshot.materials[face.materialIndex]).toBe(materials[1])
    expect(face.normals[0].distanceTo(new THREE.Vector3(1, 0, 0))).toBeLessThan(1e-6)
  })

  it('samples the evaluated skeleton and morph pose without advancing time', () => {
    const geometry = triangle()
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(12), 4))
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4))
    geometry.morphAttributes.position = [new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)]
    geometry.morphTargetsRelative = true
    const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshBasicMaterial())
    const bone = new THREE.Bone()
    mesh.add(bone)
    mesh.bind(new THREE.Skeleton([bone]))
    mesh.morphTargetInfluences![0] = 0.5
    bone.position.x = 2
    expect(snapshotMeshPreview(mesh).triangles[0].positions[0].toArray()).toEqual([2, 0.5, 0])
    bone.position.x = 3
    expect(snapshotMeshPreview(mesh).triangles[0].positions[0].toArray()).toEqual([3, 0.5, 0])
  })

  it('refuses capacity and unsupported material effects instead of replacing the object', () => {
    const geometry = triangle()
    geometry.setIndex(Array.from({ length: (MAX_PREVIEW_TRIANGLES + 1) * 3 }, () => 0))
    expect(() => snapshotMeshPreview(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()))).toThrow(/8192 triangles/)
    expect(() => snapshotMeshPreview(new THREE.Mesh(triangle(), new THREE.ShaderMaterial()))).toThrow(/ShaderMaterial/)
    expect(() => snapshotMeshPreview(new THREE.InstancedMesh(triangle(), new THREE.MeshBasicMaterial(), 1))).toThrow(/InstancedMesh/)
  })

  it('bounds every actual triangle in a balanced acceleration tree', () => {
    const group = new THREE.Group()
    for (let i = 0; i < 33; i++) {
      const mesh = new THREE.Mesh(triangle(), new THREE.MeshBasicMaterial())
      mesh.position.x = i * 2
      group.add(mesh)
    }
    const { triangles } = snapshotMeshPreview(group)
    const bvh = buildMeshPreviewBvh(triangles)
    expect(bvh.triangles).toHaveLength(33)
    expect(bvh.nodes[0].bounds.min.toArray()).toEqual([0, 0, 0])
    expect(bvh.nodes[0].bounds.max.toArray()).toEqual([65, 2, 0])
    const covered = bvh.nodes.filter(node => node.count > 0).flatMap(node => bvh.triangles.slice(node.start, node.start + node.count))
    expect(new Set(covered).size).toBe(33)
    expect(bvh.depth).toBeLessThan(32)
  })
})
