import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import { inventoryArchive } from '../sourceInventory'

describe('read-only source inventory', () => {
  it('reports matching assets and hashes, including sidecars, without treating absence as parity', async () => {
    const zip = new JSZip()
    zip.file('assets/minecraft/textures/entity/wolf/wolf.png', 'wolf texture')
    zip.file('assets/minecraft/textures/entity/wolf/wolf.png.mcmeta', '{}')
    zip.file('assets/minecraft/textures/entity/cow/cow.png', 'cow')
    zip.file('some/WolfModel.class', 'code')
    const report = await inventoryArchive(await zip.generateAsync({ type: 'nodebuffer' }), 'wolf')
    expect(report.matches.map(m => m.path)).toEqual([
      'assets/minecraft/textures/entity/wolf/wolf.png',
      'assets/minecraft/textures/entity/wolf/wolf.png.mcmeta',
      'some/WolfModel.class',
    ])
    expect(report.matches.every(m => /^[a-f0-9]{64}$/.test(m.sha256))).toBe(true)
    expect(report.archiveSha256).toMatch(/^[a-f0-9]{64}$/)
    expect(report.runtimeBehavior).toBe('unknown')
  })
  it('rejects empty or path-like selectors', async () => {
    const zip = await new JSZip().generateAsync({ type: 'nodebuffer' })
    await expect(inventoryArchive(zip, '')).rejects.toThrow()
    await expect(inventoryArchive(zip, '../wolf')).rejects.toThrow()
  })
})
