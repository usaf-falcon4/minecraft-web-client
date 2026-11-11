// A fast, read-only look at the blocks of a running world, for creature bodies and brains.
// Only loaded chunks are read. Anything else counts as solid, so nothing walks off into the unknown.
import { Cell, type Blocks, type CellKind } from './body'

const HARMFUL = new Set(['cactus', 'fire', 'soul_fire', 'sweet_berry_bush', 'campfire', 'soul_campfire', 'magma_block', 'wither_rose'])
const WATERY = new Set(['water', 'seagrass', 'tall_seagrass', 'kelp', 'kelp_plant', 'bubble_column'])
/** Blocks with a box that a creature should still walk through or over as if they were not there. */
const THIN = /^(snow|.*carpet|lily_pad|.*_pressure_plate|.*rail|.*_button|lever|.*sign|.*banner|ladder|vine|scaffolding|cobweb|.*torch)$/

export interface WorldLike {
  getLoadedColumn (chunkX: number, chunkZ: number): any
}

export class WorldView implements Blocks {
  private readonly cellOfState: Uint8Array
  private readonly minY: number
  private readonly maxY: number
  private column: any
  private columnX = Number.NaN
  private columnZ = Number.NaN
  private readonly scratch = { x: 0, y: 0, z: 0 }

  constructor (private readonly world: WorldLike, mcData: any) {
    const blocks: any[] = mcData.blocksArray
    let highest = 0
    for (const block of blocks) highest = Math.max(highest, block.maxStateId ?? block.id)
    this.cellOfState = new Uint8Array(highest + 1)
    for (const block of blocks) {
      let cell: CellKind = Cell.Open
      if (WATERY.has(block.name)) cell = Cell.Water
      else if (block.name === 'lava') cell = Cell.Lava
      else if (HARMFUL.has(block.name)) cell = block.name === 'magma_block' ? Cell.Solid : Cell.Harm
      else if (block.boundingBox === 'block' && !THIN.test(block.name)) cell = Cell.Solid
      for (let state = block.minStateId ?? block.id; state <= (block.maxStateId ?? block.id); state++) this.cellOfState[state] = cell
    }
    const tall = mcData.supportFeature?.('tallWorld')
    this.minY = tall ? -64 : 0
    this.maxY = tall ? 320 : 256
  }

  /** Forget the chunk in hand. Call once a tick, because chunks come and go. */
  reset () {
    this.columnX = Number.NaN
    this.column = undefined
  }

  private columnAt (x: number, z: number) {
    const chunkX = x >> 4
    const chunkZ = z >> 4
    if (chunkX !== this.columnX || chunkZ !== this.columnZ) {
      this.columnX = chunkX
      this.columnZ = chunkZ
      this.column = this.world.getLoadedColumn(chunkX, chunkZ)
    }
    return this.column
  }

  loaded (x: number, z: number) {
    return this.columnAt(Math.floor(x), Math.floor(z)) !== undefined
  }

  stateAt (x: number, y: number, z: number): number | undefined {
    if (y < this.minY || y >= this.maxY) return undefined
    const column = this.columnAt(x, z)
    if (!column) return undefined
    const { scratch } = this
    scratch.x = x & 15
    scratch.y = y
    scratch.z = z & 15
    return column.getBlockStateId(scratch)
  }

  cell (x: number, y: number, z: number): CellKind {
    if (y >= this.maxY) return Cell.Open
    const state = this.stateAt(x, y, z)
    return state === undefined ? Cell.Solid : this.cellOfState[state] as CellKind
  }

  /** 0 to 15. Unknown places are dark. */
  skyLight (x: number, y: number, z: number) {
    if (y >= this.maxY) return 15
    if (y < this.minY) return 0
    const column = this.columnAt(x, z)
    if (!column) return 0
    const { scratch } = this
    scratch.x = x & 15
    scratch.y = y
    scratch.z = z & 15
    return column.getSkyLight(scratch) as number
  }

  biomeId (x: number, y: number, z: number): number | undefined {
    const column = this.columnAt(x, z)
    if (!column) return undefined
    const { scratch } = this
    scratch.x = x & 15
    scratch.y = Math.max(this.minY, Math.min(this.maxY - 1, y))
    scratch.z = z & 15
    return column.getBiome(scratch)
  }

  /** The y to stand at on the highest ground of a column, searching down from `fromY`. Water and lava count as "no ground". */
  surfaceY (x: number, z: number, fromY: number, floorY = this.minY): { y: number, on: CellKind } | undefined {
    for (let y = Math.min(fromY, this.maxY - 1); y > floorY; y--) {
      const here = this.cell(x, y, z)
      if (here !== Cell.Open) return { y: y + 1, on: here }
    }
    return undefined
  }
}
