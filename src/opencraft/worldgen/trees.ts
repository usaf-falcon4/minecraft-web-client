// Tree and large plant shapes. Each shape is drawn block by block onto a canvas in world positions,
// so a tree that stands in one chunk can hang its branches into the next.
import type { TreeKind } from './biomes'
import { blockCode } from './blocks'

export interface Canvas {
  /** Trunks and other solid parts: replace air, leaves, water and small plants. */
  solid: (x: number, y: number, z: number, code: number) => void
  /** Leaves and other light parts: only fill empty air. */
  light: (x: number, y: number, z: number, code: number) => void
}

type Random = () => number

const code = blockCode
const wood = (name: string) => ({
  log: code(`${name}_log`),
  logX: code(`${name}_log[axis=x]`),
  logZ: code(`${name}_log[axis=z]`),
  leaves: code(`${name}_leaves`),
})

const OAK = wood('oak')
const BIRCH = wood('birch')
const SPRUCE = wood('spruce')
const JUNGLE = wood('jungle')
const ACACIA = wood('acacia')
const DARK_OAK = wood('dark_oak')
const CHERRY = wood('cherry')
const MANGROVE = wood('mangrove')
const MANGROVE_ROOTS = code('mangrove_roots')
const MUSHROOM_STEM = code('mushroom_stem')
const RED_MUSHROOM_BLOCK = code('red_mushroom_block')
const BROWN_MUSHROOM_BLOCK = code('brown_mushroom_block')
const RED_MUSHROOM = code('red_mushroom')
const BROWN_MUSHROOM = code('brown_mushroom')
const PACKED_ICE = code('packed_ice')
const MOSSY_COBBLESTONE = code('mossy_cobblestone')
const COBBLESTONE = code('cobblestone')
const BAMBOO = code('bamboo')
const COARSE_DIRT = code('coarse_dirt')
const TERRACOTTA = code('terracotta')
const VINES = [code('vine[west=true]'), code('vine[east=true]'), code('vine[north=true]'), code('vine[south=true]')]
const SIDES: Array<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]]

const between = (random: Random, low: number, high: number) => low + Math.floor(random() * (high - low + 1))

const trunk = (canvas: Canvas, x: number, y: number, z: number, height: number, log: number) => {
  for (let i = 0; i < height; i++) canvas.solid(x, y + i, z, log)
}

const wideTrunk = (canvas: Canvas, x: number, y: number, z: number, height: number, log: number) => {
  for (let i = 0; i < height; i++) {
    canvas.solid(x, y + i, z, log)
    canvas.solid(x + 1, y + i, z, log)
    canvas.solid(x, y + i, z + 1, log)
    canvas.solid(x + 1, y + i, z + 1, log)
  }
}

/** A flat square of leaves. `trim` is the chance that each corner is left out, which rounds the shape. */
const leafLayer = (canvas: Canvas, x: number, y: number, z: number, radius: number, leaves: number, trim: number, random: Random) => {
  for (let dx = -radius; dx <= radius; dx++) {
    for (let dz = -radius; dz <= radius; dz++) {
      if (radius > 0 && Math.abs(dx) === radius && Math.abs(dz) === radius && random() < trim) continue
      canvas.light(x + dx, y, z + dz, leaves)
    }
  }
}

/** A rounded blob of leaves, `radius` wide and `tall` high. */
const leafBall = (canvas: Canvas, x: number, y: number, z: number, radius: number, tall: number, leaves: number, random: Random) => {
  for (let dy = -tall; dy <= tall; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dz = -radius; dz <= radius; dz++) {
        const distance = (dx * dx + dz * dz) / (radius * radius + 0.5) + (dy * dy) / (tall * tall + 0.5)
        if (distance <= 1 - random() * 0.2) canvas.light(x + dx, y + dy, z + dz, leaves)
      }
    }
  }
}

/** Vines hanging from the rim of a leaf layer. */
const hangVines = (canvas: Canvas, x: number, y: number, z: number, radius: number, amount: number, random: Random) => {
  for (let i = 0; i < 4; i++) {
    const [sideX, sideZ] = SIDES[i]
    for (let along = -radius; along <= radius; along++) {
      if (random() >= amount) continue
      const vineX = x + sideX * (radius + 1) + (sideX === 0 ? along : 0)
      const vineZ = z + sideZ * (radius + 1) + (sideZ === 0 ? along : 0)
      const length = between(random, 1, 4)
      for (let down = 0; down < length; down++) canvas.light(vineX, y - down, vineZ, VINES[i])
    }
  }
}

const roundTree = (canvas: Canvas, x: number, y: number, z: number, height: number, type: typeof OAK, random: Random, wide = 2) => {
  const top = y + height - 1
  trunk(canvas, x, y, z, height, type.log)
  leafLayer(canvas, x, top - 2, z, wide, type.leaves, 0.3, random)
  leafLayer(canvas, x, top - 1, z, wide, type.leaves, 0.6, random)
  leafLayer(canvas, x, top, z, 1, type.leaves, 0.2, random)
  leafLayer(canvas, x, top + 1, z, 1, type.leaves, 1, random)
}

const bigOak = (canvas: Canvas, x: number, y: number, z: number, random: Random) => {
  const height = between(random, 8, 12)
  trunk(canvas, x, y, z, height, OAK.log)
  const branches = between(random, 3, 5)
  for (let i = 0; i < branches; i++) {
    const angle = random() * Math.PI * 2
    const reach = between(random, 2, 4)
    const branchY = y + between(random, Math.floor(height * 0.5), height - 2)
    for (let step = 1; step <= reach; step++) {
      canvas.solid(x + Math.round(Math.cos(angle) * step), branchY + Math.floor(step / 2), z + Math.round(Math.sin(angle) * step), OAK.log)
    }
    leafBall(canvas, x + Math.round(Math.cos(angle) * reach), branchY + Math.floor(reach / 2) + 1, z + Math.round(Math.sin(angle) * reach), 2, 1, OAK.leaves, random)
  }
  leafBall(canvas, x, y + height, z, 3, 2, OAK.leaves, random)
}

const spruce = (canvas: Canvas, x: number, y: number, z: number, height: number, random: Random) => {
  trunk(canvas, x, y, z, height, SPRUCE.log)
  const top = y + height
  canvas.light(x, top, z, SPRUCE.leaves)
  leafLayer(canvas, x, top - 1, z, 1, SPRUCE.leaves, 1, random)
  const bare = between(random, 1, 2)
  let radius = 1
  let growing = true
  for (let layerY = top - 2; layerY > y + bare; layerY--) {
    leafLayer(canvas, x, layerY, z, radius, SPRUCE.leaves, radius > 1 ? 1 : 0, random)
    if (growing) radius++
    else radius = Math.max(1, radius - 1)
    if (radius >= 3) growing = false
    else if (radius === 1) growing = true
  }
}

const pine = (canvas: Canvas, x: number, y: number, z: number, random: Random) => {
  const height = between(random, 9, 13)
  trunk(canvas, x, y, z, height, SPRUCE.log)
  const top = y + height
  canvas.light(x, top, z, SPRUCE.leaves)
  leafLayer(canvas, x, top - 1, z, 1, SPRUCE.leaves, 1, random)
  leafLayer(canvas, x, top - 2, z, 2, SPRUCE.leaves, 1, random)
  leafLayer(canvas, x, top - 3, z, 1, SPRUCE.leaves, 1, random)
  leafLayer(canvas, x, top - 4, z, 2, SPRUCE.leaves, 0.6, random)
}

const megaSpruce = (canvas: Canvas, x: number, y: number, z: number, random: Random) => {
  const height = between(random, 14, 22)
  wideTrunk(canvas, x, y, z, height, SPRUCE.log)
  const top = y + height
  const crown = Math.floor(height * 0.6)
  for (let down = 0; down <= crown; down++) {
    const radius = Math.min(4, 1 + Math.floor(down / 3)) - (down % 3 === 2 ? 1 : 0)
    for (let dx = -radius; dx <= radius + 1; dx++) {
      for (let dz = -radius; dz <= radius + 1; dz++) {
        const edgeX = dx < 0 ? -dx : dx - 1
        const edgeZ = dz < 0 ? -dz : dz - 1
        if (edgeX === radius && edgeZ === radius && radius > 0) continue
        canvas.light(x + dx, top - down, z + dz, SPRUCE.leaves)
      }
    }
  }
  canvas.light(x, top + 1, z, SPRUCE.leaves)
}

const jungleTree = (canvas: Canvas, x: number, y: number, z: number, random: Random) => {
  const height = between(random, 8, 13)
  roundTree(canvas, x, y, z, height, JUNGLE, random)
  leafLayer(canvas, x, y + height - 3, z, 3, JUNGLE.leaves, 1, random)
  hangVines(canvas, x, y + height - 3, z, 3, 0.35, random)
}

const megaJungle = (canvas: Canvas, x: number, y: number, z: number, random: Random) => {
  const height = between(random, 18, 28)
  wideTrunk(canvas, x, y, z, height, JUNGLE.log)
  const top = y + height
  leafBall(canvas, x, top, z, 5, 2, JUNGLE.leaves, random)
  hangVines(canvas, x, top - 1, z, 4, 0.5, random)
  const branches = between(random, 2, 4)
  for (let i = 0; i < branches; i++) {
    const [sideX, sideZ] = SIDES[between(random, 0, 3)]
    const branchY = y + between(random, Math.floor(height * 0.4), height - 6)
    for (let step = 1; step <= 3; step++) canvas.solid(x + sideX * step + (sideX > 0 ? 1 : 0), branchY + step - 1, z + sideZ * step + (sideZ > 0 ? 1 : 0), JUNGLE.log)
    leafBall(canvas, x + sideX * 4, branchY + 3, z + sideZ * 4, 2, 1, JUNGLE.leaves, random)
  }
}

const acacia = (canvas: Canvas, x: number, y: number, z: number, random: Random) => {
  const straight = between(random, 2, 4)
  trunk(canvas, x, y, z, straight, ACACIA.log)
  const [leanX, leanZ] = SIDES[between(random, 0, 3)]
  let tipX = x
  let tipZ = z
  let tipY = y + straight - 1
  const lean = between(random, 2, 3)
  for (let step = 0; step < lean; step++) {
    tipX += leanX
    tipZ += leanZ
    tipY++
    canvas.solid(tipX, tipY, tipZ, ACACIA.log)
  }
  leafLayer(canvas, tipX, tipY + 1, tipZ, 3, ACACIA.leaves, 1, random)
  leafLayer(canvas, tipX, tipY + 2, tipZ, 2, ACACIA.leaves, 1, random)
  // A second, lower limb on the other side.
  if (random() < 0.6) {
    const limbX = x - leanX * 2
    const limbZ = z - leanZ * 2
    const limbY = y + straight
    canvas.solid(x - leanX, limbY - 1, z - leanZ, ACACIA.log)
    canvas.solid(limbX, limbY, limbZ, ACACIA.log)
    leafLayer(canvas, limbX, limbY + 1, limbZ, 2, ACACIA.leaves, 1, random)
  }
}

const darkOak = (canvas: Canvas, x: number, y: number, z: number, random: Random) => {
  const height = between(random, 5, 7)
  wideTrunk(canvas, x, y, z, height, DARK_OAK.log)
  const top = y + height - 1
  for (const [layerY, radius, trim] of [[top - 1, 3, 1], [top, 3, 0.5], [top + 1, 2, 0.7]] as const) {
    for (let dx = -radius; dx <= radius + 1; dx++) {
      for (let dz = -radius; dz <= radius + 1; dz++) {
        const edgeX = dx < 0 ? -dx : dx - 1
        const edgeZ = dz < 0 ? -dz : dz - 1
        if (edgeX === radius && edgeZ === radius && random() < trim) continue
        canvas.light(x + dx, layerY, z + dz, DARK_OAK.leaves)
      }
    }
  }
}

const cherry = (canvas: Canvas, x: number, y: number, z: number, random: Random) => {
  const height = between(random, 4, 6)
  trunk(canvas, x, y, z, height, CHERRY.log)
  const top = y + height
  const [sideX, sideZ] = SIDES[between(random, 0, 3)]
  canvas.solid(x + sideX, top - 2, z + sideZ, sideX === 0 ? CHERRY.logZ : CHERRY.logX)
  canvas.solid(x + sideX * 2, top - 1, z + sideZ * 2, CHERRY.log)
  leafBall(canvas, x, top + 1, z, 3, 2, CHERRY.leaves, random)
  leafBall(canvas, x + sideX * 3, top, z + sideZ * 3, 2, 1, CHERRY.leaves, random)
  leafBall(canvas, x - sideX * 2, top, z - sideZ * 2, 2, 1, CHERRY.leaves, random)
}

const mangrove = (canvas: Canvas, x: number, y: number, z: number, random: Random) => {
  const lift = between(random, 2, 3)
  for (const [sideX, sideZ] of SIDES) {
    if (random() < 0.2) continue
    for (let up = -2; up < lift; up++) canvas.solid(x + sideX, y + up, z + sideZ, MANGROVE_ROOTS)
  }
  const height = between(random, 5, 8)
  trunk(canvas, x, y + lift - 1, z, height, MANGROVE.log)
  const top = y + lift + height - 2
  leafLayer(canvas, x, top - 1, z, 3, MANGROVE.leaves, 1, random)
  leafLayer(canvas, x, top, z, 2, MANGROVE.leaves, 0.4, random)
  leafLayer(canvas, x, top + 1, z, 1, MANGROVE.leaves, 0.5, random)
  hangVines(canvas, x, top - 1, z, 3, 0.3, random)
}

const swampOak = (canvas: Canvas, x: number, y: number, z: number, random: Random) => {
  const height = between(random, 5, 7)
  const top = y + height - 1
  trunk(canvas, x, y, z, height, OAK.log)
  leafLayer(canvas, x, top - 1, z, 3, OAK.leaves, 1, random)
  leafLayer(canvas, x, top, z, 3, OAK.leaves, 1, random)
  leafLayer(canvas, x, top + 1, z, 2, OAK.leaves, 0.7, random)
  hangVines(canvas, x, top - 1, z, 3, 0.45, random)
}

const palm = (canvas: Canvas, x: number, y: number, z: number, random: Random) => {
  const height = between(random, 5, 8)
  const [leanX, leanZ] = SIDES[between(random, 0, 3)]
  const bend = Math.floor(height / 2)
  for (let i = 0; i < height; i++) canvas.solid(x + (i >= bend ? leanX : 0), y + i, z + (i >= bend ? leanZ : 0), JUNGLE.log)
  const topX = x + leanX
  const topZ = z + leanZ
  const top = y + height
  canvas.light(topX, top, topZ, JUNGLE.leaves)
  for (const [sideX, sideZ] of SIDES) {
    canvas.light(topX + sideX, top, topZ + sideZ, JUNGLE.leaves)
    canvas.light(topX + sideX * 2, top, topZ + sideZ * 2, JUNGLE.leaves)
    canvas.light(topX + sideX * 3, top - 1, topZ + sideZ * 3, JUNGLE.leaves)
    canvas.light(topX + sideX, top - 1, topZ + sideZ * (sideZ === 0 ? 0 : 1) + (sideX === 0 ? 0 : sideX), JUNGLE.leaves)
  }
  for (const [sideX, sideZ] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    canvas.light(topX + sideX, top, topZ + sideZ, JUNGLE.leaves)
    canvas.light(topX + sideX * 2, top - 1, topZ + sideZ * 2, JUNGLE.leaves)
  }
}

const deadTree = (canvas: Canvas, x: number, y: number, z: number, random: Random, type: typeof OAK) => {
  const height = between(random, 3, 6)
  trunk(canvas, x, y, z, height, type.log)
  const stubs = between(random, 0, 2)
  for (let i = 0; i < stubs; i++) {
    const [sideX, sideZ] = SIDES[between(random, 0, 3)]
    const stubY = y + between(random, 1, height - 1)
    canvas.solid(x + sideX, stubY, z + sideZ, sideX === 0 ? type.logZ : type.logX)
    if (random() < 0.5) canvas.solid(x + sideX * 2, stubY + 1, z + sideZ * 2, type.log)
  }
}

const hugeRedMushroom = (canvas: Canvas, x: number, y: number, z: number, random: Random) => {
  const height = between(random, 5, 7)
  trunk(canvas, x, y, z, height, MUSHROOM_STEM)
  const top = y + height
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) canvas.light(x + dx, top, z + dz, RED_MUSHROOM_BLOCK)
  for (let down = 1; down <= 3; down++) {
    for (let along = -1; along <= 1; along++) {
      canvas.light(x + 2, top - down, z + along, RED_MUSHROOM_BLOCK)
      canvas.light(x - 2, top - down, z + along, RED_MUSHROOM_BLOCK)
      canvas.light(x + along, top - down, z + 2, RED_MUSHROOM_BLOCK)
      canvas.light(x + along, top - down, z - 2, RED_MUSHROOM_BLOCK)
    }
  }
}

const hugeBrownMushroom = (canvas: Canvas, x: number, y: number, z: number, random: Random) => {
  const height = between(random, 5, 8)
  trunk(canvas, x, y, z, height, MUSHROOM_STEM)
  for (let dx = -3; dx <= 3; dx++) {
    for (let dz = -3; dz <= 3; dz++) {
      if (Math.abs(dx) === 3 && Math.abs(dz) === 3) continue
      canvas.light(x + dx, y + height, z + dz, BROWN_MUSHROOM_BLOCK)
    }
  }
}

const iceSpike = (canvas: Canvas, x: number, y: number, z: number, random: Random) => {
  const tall = random() < 0.12
  const height = tall ? between(random, 20, 34) : between(random, 4, 9)
  const base = tall ? 3 : between(random, 1, 2)
  for (let up = -2; up < height; up++) {
    const radius = Math.max(0, Math.round(base * (1 - up / height)))
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dz = -radius; dz <= radius; dz++) {
        if (dx * dx + dz * dz <= radius * radius + 1) canvas.solid(x + dx, y + up, z + dz, PACKED_ICE)
      }
    }
  }
}

const boulder = (canvas: Canvas, x: number, y: number, z: number, random: Random) => {
  const radius = between(random, 1, 2)
  for (let dx = -radius; dx <= radius; dx++) {
    for (let dy = -1; dy <= radius; dy++) {
      for (let dz = -radius; dz <= radius; dz++) {
        if (dx * dx + dy * dy + dz * dz <= radius * radius + random()) canvas.solid(x + dx, y + dy, z + dz, random() < 0.6 ? MOSSY_COBBLESTONE : COBBLESTONE)
      }
    }
  }
}

const fallenLog = (canvas: Canvas, x: number, y: number, z: number, random: Random, type: typeof OAK) => {
  const alongX = random() < 0.5
  const length = between(random, 3, 6)
  for (let i = 0; i < length; i++) {
    const logX = x + (alongX ? i : 0)
    const logZ = z + (alongX ? 0 : i)
    canvas.light(logX, y, logZ, alongX ? type.logX : type.logZ)
    if (random() < 0.15) canvas.light(logX, y + 1, logZ, random() < 0.5 ? RED_MUSHROOM : BROWN_MUSHROOM)
  }
}

const bambooClump = (canvas: Canvas, x: number, y: number, z: number, random: Random) => {
  const stalks = between(random, 3, 7)
  for (let i = 0; i < stalks; i++) {
    const stalkX = x + between(random, -1, 2)
    const stalkZ = z + between(random, -1, 2)
    const height = between(random, 5, 12)
    for (let up = 0; up < height; up++) canvas.light(stalkX, y + up, stalkZ, BAMBOO)
  }
}

const termiteMound = (canvas: Canvas, x: number, y: number, z: number, random: Random) => {
  const height = between(random, 2, 4)
  for (let up = 0; up < height; up++) {
    canvas.solid(x, y + up, z, up === height - 1 ? TERRACOTTA : COARSE_DIRT)
    if (up < height - 1) {
      const [sideX, sideZ] = SIDES[between(random, 0, 3)]
      canvas.solid(x + sideX, y + up, z + sideZ, COARSE_DIRT)
    }
  }
}

/** How far a tree's branches can reach from its trunk, so chunks know which neighbours to ask. */
export const TREE_REACH = 7

/** Trees that can stand in shallow water. */
export const growsInWater = (kind: TreeKind) => kind === 'mangrove' || kind === 'swamp_oak'

/** Draws one tree with its foot on the block at `y`. `fallenWood` picks the wood of fallen and dead trees. */
export const growTree = (kind: TreeKind, canvas: Canvas, x: number, y: number, z: number, random: Random, cold = false) => {
  switch (kind) {
    case 'oak': roundTree(canvas, x, y, z, between(random, 4, 6), OAK, random); break
    case 'birch': roundTree(canvas, x, y, z, between(random, 5, 7), BIRCH, random); break
    case 'tall_birch': roundTree(canvas, x, y, z, between(random, 8, 11), BIRCH, random); break
    case 'big_oak': bigOak(canvas, x, y, z, random); break
    case 'spruce': spruce(canvas, x, y, z, between(random, 6, 9), random); break
    case 'pine': pine(canvas, x, y, z, random); break
    case 'mega_spruce': megaSpruce(canvas, x, y, z, random); break
    case 'jungle': jungleTree(canvas, x, y, z, random); break
    case 'mega_jungle': megaJungle(canvas, x, y, z, random); break
    case 'jungle_bush':
      canvas.solid(x, y, z, JUNGLE.log)
      leafBall(canvas, x, y + 1, z, 2, 1, JUNGLE.leaves, random)
      break
    case 'acacia': acacia(canvas, x, y, z, random); break
    case 'dark_oak': darkOak(canvas, x, y, z, random); break
    case 'cherry': cherry(canvas, x, y, z, random); break
    case 'mangrove': mangrove(canvas, x, y, z, random); break
    case 'swamp_oak': swampOak(canvas, x, y, z, random); break
    case 'palm': palm(canvas, x, y, z, random); break
    case 'dead': deadTree(canvas, x, y, z, random, cold ? SPRUCE : OAK); break
    case 'burnt': deadTree(canvas, x, y, z, random, DARK_OAK); break
    case 'red_mushroom': hugeRedMushroom(canvas, x, y, z, random); break
    case 'brown_mushroom': hugeBrownMushroom(canvas, x, y, z, random); break
    case 'ice_spike': iceSpike(canvas, x, y, z, random); break
    case 'boulder': boulder(canvas, x, y, z, random); break
    case 'fallen_log': fallenLog(canvas, x, y, z, random, cold ? SPRUCE : OAK); break
    case 'bamboo_clump': bambooClump(canvas, x, y, z, random); break
    case 'termite_mound': termiteMound(canvas, x, y, z, random); break
  }
}
