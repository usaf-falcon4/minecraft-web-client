import { describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import type { ManifestAsset } from '../../scripts/modpipe/schema'
import type { ViewerPackage, ViewerSource } from './source'
import { loadPackagePreview } from './packagePreview'

const pkg = { dir: 'test-package', manifest: { assets: [], layout: 'modern-1.13+' } } as unknown as ViewerPackage
const asset = (role: string, name = 'assets/test/models/saw.obj') => ({ role, path: name, aliases: { resourceLocation: 'test:saw' } }) as ManifestAsset
const source = (text: string): ViewerSource => ({ kind: 'dev-server', packages: [pkg], file: async () => new Blob([text]), vanillaModel: async () => undefined, vanillaTexture: async () => undefined })

describe('local mod package previews', () => {
  it('loads authored OBJ triangles and explicitly labels unavailable MTL textures', async () => {
    const preview = await loadPackagePreview(source('v 0 0 0\nv 2 0 0\nv 0 1 0\nf 1 2 3\n'), pkg, asset('model-obj'), new AbortController().signal)
    const mesh = preview.object.children[0].children[0] as THREE.Mesh
    expect(mesh.geometry.getAttribute('position').count).toBe(3)
    expect(new THREE.Box3().setFromObject(preview.object).max.x).toBe(2)
    expect(mesh.material).toBeInstanceOf(THREE.MeshStandardMaterial)
    expect(preview.representation).toMatch(/MTL textures not applied/)
    const geometryDispose = vi.spyOn(mesh.geometry, 'dispose')
    const materialDispose = vi.spyOn(mesh.material as THREE.Material, 'dispose')
    preview.dispose(); preview.dispose()
    expect(geometryDispose).toHaveBeenCalledTimes(1)
    expect(materialDispose).toHaveBeenCalledTimes(1)
  })

  it('rejects conditional multipart until a state is explicitly supplied', async () => {
    const file = source(JSON.stringify({ multipart: [{ when: { north: 'true' }, apply: { model: 'test:part' } }] }))
    await expect(loadPackagePreview(file, pkg, asset('blockstate'), new AbortController().signal)).rejects.toThrow(/multipart.*state/i)
  })

  it('preserves unsupported roles as an explicit load failure', async () => {
    await expect(loadPackagePreview(source(''), pkg, asset('ponder'), new AbortController().signal)).rejects.toThrow(/ponder.*unsupported/i)
  })

  it('aborts before reading and rejects reads that finish after selection is cancelled', async () => {
    const controller = new AbortController()
    controller.abort()
    const file = source('')
    const read = vi.spyOn(file, 'file')
    await expect(loadPackagePreview(file, pkg, asset('model-obj'), controller.signal)).rejects.toThrow()
    expect(read).not.toHaveBeenCalled()
    const late = new AbortController()
    file.file = async () => { late.abort(); return new Blob(['v 0 0 0']) }
    await expect(loadPackagePreview(file, pkg, asset('model-obj'), late.signal)).rejects.toThrow()
  })

  it('rejects missing files and empty OBJ geometry', async () => {
    const missing = source('')
    missing.file = async () => undefined
    await expect(loadPackagePreview(missing, pkg, asset('model-obj'), new AbortController().signal)).rejects.toThrow(/missing/i)
    await expect(loadPackagePreview(source('# no faces'), pkg, asset('model-obj'), new AbortController().signal)).rejects.toThrow(/geometry/i)
  })
})
