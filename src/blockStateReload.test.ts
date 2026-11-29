// A saved chunk names each block with its properties. Reading it back must give the same state numbers,
// or every reload of a world changes its blocks.
import MinecraftData from 'minecraft-data'
import PrismarineBlock from 'prismarine-block'
import { describe, expect, it } from 'vitest'

describe('block states saved and read back', () => {
  for (const version of ['1.18.2', '1.20.4', '1.21.4']) {
    it(`keeps every state of every block on ${version}`, () => {
      const data = MinecraftData(version) as any
      const Block = PrismarineBlock(version) as any
      const changed: string[] = []
      for (const block of data.blocksArray) {
        for (let state = block.minStateId; state <= block.maxStateId; state++) {
          // As region files do: the properties are written as text.
          const properties = Object.fromEntries(Object.entries(Block.fromStateId(state).getProperties()).map(([key, value]) => [key, String(value)]))
          const read = Block.fromProperties(block.name, properties, 0).stateId
          if (read !== state) changed.push(`${block.name} ${state} -> ${read}`)
        }
      }
      expect(changed.slice(0, 10)).toEqual([])
    })
  }
})
