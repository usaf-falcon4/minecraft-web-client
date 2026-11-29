import { describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { PlayerObject } from 'skinview3d'
import { createPlayerPoseSampler, loadEntityPreview } from './entityPreview'

const factory = vi.hoisted(() => ({ object: undefined as unknown }))
vi.mock('minecraft-renderer/src/three/entity/EntityMesh', () => ({
  EntityMesh: class { mesh = factory.object },
}))

function snapshot (player: PlayerObject) {
  const transforms: number[][] = []
  player.traverse(node => transforms.push([...node.position, ...node.quaternion, ...node.scale]))
  return transforms
}

describe('absolute entity preview animation sampling', () => {
  it('seeks to exactly the same pose regardless of the preceding clip and time', () => {
    const player = new PlayerObject()
    player.position.y = 16
    const sample = createPlayerPoseSampler(player)
    sample('walk', 0.37)
    const expected = snapshot(player)
    sample('run', 1.8)
    sample('wave', 0.9)
    sample('walk', 0.37)
    expect(snapshot(player)).toEqual(expected)
    expect(player.skin.leftLeg.rotation.x).toBeCloseTo(Math.sin(0.37 * 8) * 0.5)
  })

  it('keeps the player factory height offset when running and restores rest on static selection', () => {
    const player = new PlayerObject()
    player.position.y = 16
    const initial = snapshot(player)
    const sample = createPlayerPoseSampler(player)
    sample('run', 0)
    expect(player.position.y).toBeCloseTo(15)
    sample('', 0)
    expect(snapshot(player)).toEqual(initial)
  })

  it('rejects invalid time and unknown clips without leaving a partial pose', () => {
    const player = new PlayerObject()
    const sample = createPlayerPoseSampler(player)
    sample('idle', 0.2)
    const initial = snapshot(player)
    expect(() => sample('walk', NaN)).toThrow(/time/i)
    expect(() => sample('missing', 0)).toThrow(/animation/i)
    expect(snapshot(player)).toEqual(initial)
  })
})

describe('entity preview representation and resource ownership', () => {
  const entry = { kind: 'entity' as const, name: 'cow', displayName: 'Cow' }

  it('rejects missing geometry instead of returning a placeholder', async () => {
    factory.object = undefined
    await expect(loadEntityPreview(entry, new AbortController().signal)).rejects.toThrow(/no bundled entity model/i)
    factory.object = new THREE.Group()
    await expect(loadEntityPreview(entry, new AbortController().signal)).rejects.toThrow(/no visible textured geometry/i)
  })

  it('disposes every owned material once and preserves cached texture ownership', async () => {
    const map = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
    const materials = [new THREE.MeshLambertMaterial({ map }), new THREE.MeshLambertMaterial({ map })]
    const geometry = new THREE.BoxGeometry()
    factory.object = new THREE.Mesh(geometry, materials)
    const releases = materials.map(material => vi.spyOn(material, 'dispose'))
    const releaseGeometry = vi.spyOn(geometry, 'dispose')
    const releaseMap = vi.spyOn(map, 'dispose')
    const preview = await loadEntityPreview(entry, new AbortController().signal)
    expect(preview.animations).toEqual([])
    preview.dispose()
    preview.dispose()
    expect(releaseGeometry).toHaveBeenCalledTimes(1)
    for (const release of releases) expect(release).toHaveBeenCalledTimes(1)
    expect(releaseMap).not.toHaveBeenCalled()
  })

  it('cancels waiting for an undecoded texture and releases the abandoned mesh', async () => {
    const geometry = new THREE.BoxGeometry()
    const material = new THREE.MeshLambertMaterial({ map: new THREE.Texture() })
    factory.object = new THREE.Mesh(geometry, material)
    const releaseGeometry = vi.spyOn(geometry, 'dispose')
    const releaseMaterial = vi.spyOn(material, 'dispose')
    const controller = new AbortController()
    const loading = loadEntityPreview(entry, controller.signal)
    const rejected = expect(loading).rejects.toMatchObject({ name: 'AbortError' })
    await new Promise(resolve => {
      setTimeout(resolve, 0)
    })
    controller.abort()
    await rejected
    expect(releaseGeometry).toHaveBeenCalledTimes(1)
    expect(releaseMaterial).toHaveBeenCalledTimes(1)
  })
})
