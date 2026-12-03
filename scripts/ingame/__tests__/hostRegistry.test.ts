import { describe, expect, it } from 'vitest'
import { planHostBlocks, queueHostBlocks, registerHostBlockCheck, assertHostBlocksIndexed, type HostCube } from '../../../src/ingame/hostRegistry'

const probe: HostCube = {
  name: 'host_probe_cube',
  displayName: 'Host Probe Cube',
  subjectId: 'voltz:cube/host-probe',
  packageId: 'fixture:voltz-slice',
  textureDigest: 'abc',
}

describe('planHostBlocks', () => {
  it('gives a cube the next block, state, and item ids', () => {
    const planned = planHostBlocks(
      [{ name: 'stone', id: 1, maxStateId: 1 }],
      [{ name: 'stone', id: 1 }],
      [probe],
    )
    expect(planned).toEqual([{
      name: 'host_probe_cube',
      displayName: 'Host Probe Cube',
      blockId: 2,
      stateId: 2,
      itemId: 2,
      subjectId: 'voltz:cube/host-probe',
      packageId: 'fixture:voltz-slice',
      textureDigest: 'abc',
    }])
  })

  it('rejects a vanilla name and a name with a colon', () => {
    expect(() => planHostBlocks([{ name: 'stone', id: 1, maxStateId: 1 }], [{ name: 'stone', id: 1 }], [{ ...probe, name: 'stone' }])).toThrow(/clashes/)
    expect(() => planHostBlocks([], [], [{ ...probe, name: 'voltz:copper_chest' }])).toThrow(/underscores/)
  })
})

describe('queueHostBlocks', () => {
  it('is visible to a data load that happens after the queue, and the plugin checks that load', () => {
    expect(() => queueHostBlocks('1.19.4', [{ ...probe, name: 'stone' }])).toThrow(/clashes/)
    const first = queueHostBlocks('1.19.4', [probe])
    const second = queueHostBlocks('1.19.4', [probe])
    expect(second[0].stateId).toBe(first[0].stateId)
    assertHostBlocksIndexed('1.19.4', ['host_probe_cube'])
    const mc = require('minecraft-data')('1.19.4')
    expect(mc.blocksByName.host_probe_cube.defaultState).toBe(first[0].stateId)
    expect(mc.blocksByName.host_probe_cube.hostTextureDigest).toBe('abc')
    expect(mc.itemsByName.host_probe_cube.id).toBe(first[0].itemId)

    registerHostBlockCheck()
    const { builtinPlugins } = require('flying-squid/dist/lib/modules')
    expect(() => builtinPlugins.ingameHost.server({ mcData: { blocksByName: {}, itemsByName: {} } })).toThrow(/host_probe_cube/)
    builtinPlugins.ingameHost.server({
      mcData: {
        blocksByName: { host_probe_cube: mc.blocksByName.host_probe_cube },
        itemsByName: { host_probe_cube: mc.itemsByName.host_probe_cube },
      },
    })
  })

  it('stays invisible when the version was already indexed', () => {
    require('minecraft-data')('1.8')
    queueHostBlocks('1.8', [{ ...probe, name: 'host_probe_late' }])
    expect(() => assertHostBlocksIndexed('1.8', ['host_probe_late'])).toThrow(/before the first data load/)
  })
})
