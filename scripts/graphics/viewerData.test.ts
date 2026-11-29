import { describe, expect, it } from 'vitest'
import minecraftData from 'minecraft-data'
import { getObjectCatalog, getObjectModel, graphicsViewerMiddleware } from './viewerData'
import { filterObjectCatalog } from '../../src/modpackViewer/objectCatalog'

describe('complete graphics registry', () => {
  it('preserves every pinned registry identity, including unsupported entries', () => {
    const catalog = getObjectCatalog()
    const registry = minecraftData('1.21.4')
    expect(catalog.version).toBe('1.21.4')
    for (const [kind, rows] of [['block', registry.blocksArray], ['item', registry.itemsArray], ['entity', registry.entitiesArray]] as const) {
      expect(catalog.entries.filter(entry => entry.kind === kind).map(entry => entry.name).sort()).toEqual(rows.map(row => row.name).sort())
    }
    expect(new Set(catalog.entries.map(entry => `${entry.kind}/${entry.name}`)).size).toBe(catalog.entries.length)
    const original = catalog.entries.map(entry => `${entry.kind}/${entry.name}`)
    expect(filterObjectCatalog(catalog.entries, { kind: 'block', query: 'Oak Stairs' }).map(entry => entry.name)).toContain('oak_stairs')
    expect(catalog.entries.map(entry => `${entry.kind}/${entry.name}`)).toEqual(original)
  })
})

describe('actual default-state models', () => {
  it('resolves stair elements and evaluates fence multipart conditions', async () => {
    const stair = await getObjectModel('block', 'oak_stairs')
    expect(stair.parts?.[0]?.[0]?.elements?.length).toBe(2)
    expect(stair.properties).toMatchObject({ half: 'bottom', shape: 'straight' })
    const fence = await getObjectModel('block', 'oak_fence')
    expect(fence.parts).toHaveLength(1)
    expect(fence.parts?.[0]?.[0]?.elements).toHaveLength(1)
    expect(Object.values(fence.textures)[0]).toMatch(/^data:image\/png;base64,/)
  })

  it('keeps sprite provenance and refuses special model substitution', async () => {
    const sword = await getObjectModel('item', 'diamond_sword')
    expect(sword.spriteLayers?.length).toBeGreaterThan(0)
    expect(sword.representation).toContain('extruded')
    await expect(getObjectModel('item', 'shield')).rejects.toThrow(/special/i)
    await expect(getObjectModel('block', 'not_a_registry_entry')).rejects.toThrow(/unknown/i)
    await expect(getObjectModel('block', 'air')).rejects.toThrow(/invisible|geometry/i)
  })

  it('retains authored default tint semantics for potion previews', async () => {
    const potion = await getObjectModel('item', 'potion')
    expect(potion.representation).toMatch(/tint/i)
    expect(potion.spriteTints?.[0]).toBe((-13083194) & 0xff_ff_ff)
  })

  it('never rate-limits the entity textures the game itself loads, and passes on the ones it lacks', async () => {
    const middleware = graphicsViewerMiddleware()
    const request = async (url: string) => new Promise<number | 'next'>(resolve => {
      const response = { statusCode: 0, setHeader () {}, end () { resolve(response.statusCode) } }
      middleware({ url, method: 'GET' } as any, response as any, () => resolve('next'))
    })

    const burst = await Promise.all(Array.from({ length: 24 }, async () => request('/textures/entity/creeper/creeper.png')))
    expect(burst).toEqual(Array.from({ length: 24 }, () => 200))
    expect(await request('/textures/entity/not_a_creature.png')).toBe('next')
    expect(await request('/textures/entity/..%2F..%2Fpackage.png')).toBe(422)
  })

  it('ignores unrelated requests and refuses non-GET graphics requests', async () => {
    const middleware = graphicsViewerMiddleware()
    let next = false
    const response = { setHeader () {}, end () {}, statusCode: 0 }
    middleware({ url: '/other', method: 'GET' } as any, response as any, () => { next = true })
    expect(next).toBe(true)
    middleware({ url: '/__graphics/catalog', method: 'POST' } as any, response as any, () => {})
    expect(response.statusCode).toBe(405)
  })
})
