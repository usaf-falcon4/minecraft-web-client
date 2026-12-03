// Adds package cubes to the block table the local server reads at startup.
// Call queueHostBlocks before the first MinecraftData(version) load. The browser
// bundle and node both read this table through minecraft-data's data module.

export type HostCube = {
  name: string
  displayName: string
  subjectId: string
  packageId: string
  textureDigest: string
}

export type PlannedHostBlock = {
  name: string
  displayName: string
  blockId: number
  stateId: number
  itemId: number
  subjectId: string
  packageId: string
  textureDigest: string
}

type BlockRow = {
  name: string
  id: number
  maxStateId: number
  defaultState?: number
  minStateId?: number
  displayName?: string
  hostSubjectId?: string
  hostPackageId?: string
  hostTextureDigest?: string
  hardness?: number
  resistance?: number
  stackSize?: number
  diggable?: boolean
  material?: string
  transparent?: boolean
  emitLight?: number
  filterLight?: number
  states?: unknown[]
  drops?: unknown[]
  boundingBox?: string
}

type ItemRow = {
  id: number
  name: string
  displayName?: string
  stackSize?: number
}

const NAME = /^[a-z0-9_]+$/
const queued = new Set<string>()

const clash = (name: string) => new Error(`host block name clashes with an existing block: ${name}`)

export function planHostBlocks (blocks: BlockRow[], items: ItemRow[], cubes: HostCube[]): PlannedHostBlock[] {
  let nextBlock = 0
  let nextState = 0
  let nextItem = 0
  for (const block of blocks) {
    if (block.id > nextBlock) nextBlock = block.id
    if (block.maxStateId > nextState) nextState = block.maxStateId
  }
  for (const item of items) {
    if (item.id > nextItem) nextItem = item.id
  }
  const planned: PlannedHostBlock[] = []
  const inBatch = new Map<string, PlannedHostBlock>()
  for (const cube of cubes) {
    if (!NAME.test(cube.name)) {
      throw new Error(`host block name must be lowercase letters, digits, and underscores: ${cube.name}`)
    }
    const repeated = inBatch.get(cube.name)
    if (repeated) {
      if (repeated.subjectId !== cube.subjectId || repeated.packageId !== cube.packageId) throw clash(cube.name)
      planned.push(repeated)
      continue
    }
    const existing = blocks.find(block => block.name === cube.name)
    if (existing) {
      if (existing.hostSubjectId !== cube.subjectId || existing.hostPackageId !== cube.packageId) throw clash(cube.name)
      const item = items.find(entry => entry.name === cube.name)
      if (!item) throw new Error(`host block ${cube.name} is already in the block table and missing from the item table`)
      const prior: PlannedHostBlock = {
        name: cube.name,
        displayName: existing.displayName ?? cube.displayName,
        blockId: existing.id,
        stateId: existing.defaultState ?? existing.maxStateId,
        itemId: item.id,
        subjectId: cube.subjectId,
        packageId: cube.packageId,
        textureDigest: existing.hostTextureDigest ?? cube.textureDigest,
      }
      inBatch.set(cube.name, prior)
      planned.push(prior)
      continue
    }
    if (items.some(entry => entry.name === cube.name)) throw clash(cube.name)
    nextBlock += 1
    nextState += 1
    nextItem += 1
    const fresh: PlannedHostBlock = {
      name: cube.name,
      displayName: cube.displayName,
      blockId: nextBlock,
      stateId: nextState,
      itemId: nextItem,
      subjectId: cube.subjectId,
      packageId: cube.packageId,
      textureDigest: cube.textureDigest,
    }
    inBatch.set(cube.name, fresh)
    planned.push(fresh)
  }
  return planned
}

type VersionTables = { blocks: BlockRow[], items: ItemRow[] }

const tablesFor = (version: string): VersionTables => {
  const mc = require('minecraft-data') as { versionsByMinecraftVersion: { pc: Record<string, { majorVersion?: string }> } }
  const data = require('minecraft-data/data') as { pc: Record<string, { blocks?: BlockRow[], items?: ItemRow[] }> }
  // Match minecraft-data: an exact version table wins over the major-version fallback.
  const major = data.pc[version] ? version : (mc.versionsByMinecraftVersion.pc[version]?.majorVersion ?? version)
  const table = data.pc[major]
  if (!table?.blocks || !table?.items) throw new Error(`no block table for ${version}`)
  return { blocks: table.blocks, items: table.items }
}

/** Append cubes to the version table. A second call with the same subject returns the same ids. */
export function queueHostBlocks (version: string, cubes: HostCube[]): PlannedHostBlock[] {
  const { blocks, items } = tablesFor(version)
  const planned = planHostBlocks(blocks, items, cubes)
  for (const plan of planned) {
    queued.add(plan.name)
    if (blocks.some(block => block.name === plan.name)) continue
    blocks.push({
      id: plan.blockId,
      name: plan.name,
      displayName: plan.displayName,
      hardness: 2,
      resistance: 2,
      stackSize: 64,
      diggable: true,
      material: 'mineable/pickaxe',
      transparent: false,
      emitLight: 0,
      filterLight: 15,
      defaultState: plan.stateId,
      minStateId: plan.stateId,
      maxStateId: plan.stateId,
      states: [],
      drops: [],
      boundingBox: 'block',
      hostSubjectId: plan.subjectId,
      hostPackageId: plan.packageId,
      hostTextureDigest: plan.textureDigest,
    })
    items.push({ id: plan.itemId, name: plan.name, displayName: plan.displayName, stackSize: 64 })
  }
  return planned
}

export function assertHostBlocksIndexed (version: string, names: string[]) {
  const mc = require('minecraft-data')(version) as { blocksByName: Record<string, unknown>, itemsByName: Record<string, unknown> }
  const missing = names.filter(name => !mc.blocksByName[name] || !mc.itemsByName[name])
  if (missing.length) {
    throw new Error(`host blocks missing from the indexed ${version} data (${missing.join(', ')}). Call queueHostBlocks before the first data load.`)
  }
}

/** Plugin on the same list as OpenCraft. It checks the queued names once the server has indexed the version. */
export const registerHostBlockCheck = () => {
  const { builtinPlugins } = require('flying-squid/dist/lib/modules') as { builtinPlugins: Record<string, { server?: (serv: any) => void }> }
  if (builtinPlugins.ingameHost) return
  builtinPlugins.ingameHost = {
    server (serv) {
      const missing = [...queued].filter(name => !serv.mcData.blocksByName[name] || !serv.mcData.itemsByName[name])
      if (missing.length) {
        throw new Error(`host blocks missing from the indexed data (${missing.join(', ')}). Call queueHostBlocks before the server starts.`)
      }
    },
  }
}
