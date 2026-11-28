// The Guard tank, block for block, from the olive-and-tan reference sheet.
// Counts read from the top, side, and rear views: 10 blocks wide (2 of track, 6 of hull, 2 of track),
// 16 blocks of hull, an 8-block gun, 7 road wheels, a tan side skirt, glowing headlights, red tail lamps,
// two antennas, a roof gun, a hatch, and a glass sight. The picture is a render, so each block is the
// one those views show, at the tank's real size in the world. Nose points along -z, same as the other vehicles.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const CELL = 0.34
const TURRET_Y = 1.75
/** The mantlet sits in the front face of the turret, and the barrel grows forward from it. */
const GUN_Y = 0.34
const GUN_Z = -2.2 * CELL

type Mat = 'olive' | 'oliveDark' | 'tan' | 'tanDark' | 'track' | 'metal' | 'glass' | 'light' | 'red'
type Side = 'ally' | 'enemy' | 'wreck'
type Part = 'hull' | 'turret' | 'gun' | 'barrel'

export interface SheetBlock {
  part: Part
  mat: Mat
  x: number
  y: number
  z: number
  sx: number
  sy: number
  sz: number
}

export interface SheetTank {
  root: THREE.Group
  turret: THREE.Group
  gun: THREE.Group
  barrel: THREE.Object3D
  roll (distance: number): void
  paint (side: Side): void
  dispose (): void
  /** World-space blocks, for a picture of the sheet and for tests. */
  blocks: SheetBlock[]
}

const PALETTES: Record<Side, Record<Mat, number>> = {
  ally: {
    olive: 0x6b_7a_38,
    oliveDark: 0x3e_4a_22,
    tan: 0xc6_ae_74,
    tanDark: 0x9a_84_52,
    track: 0x2a_2c_28,
    metal: 0x3a_3c_38,
    glass: 0x7f_a8_b8,
    light: 0xff_e2_8a,
    red: 0xd2_32_2c,
  },
  enemy: {
    olive: 0x6a_40_34,
    oliveDark: 0x3e_24_20,
    tan: 0xc6_84_68,
    tanDark: 0x8a_50_40,
    track: 0x2a_24_24,
    metal: 0x3a_30_30,
    glass: 0xb8_8a_80,
    light: 0xff_c2_8a,
    red: 0xd2_32_2c,
  },
  wreck: {
    olive: 0x2a_26_22,
    oliveDark: 0x18_16_14,
    tan: 0x3a_32_28,
    tanDark: 0x2a_24_20,
    track: 0x14_12_10,
    metal: 0x22_1e_1c,
    glass: 0x2a_28_26,
    light: 0x22_20_1c,
    red: 0x3a_18_16,
  },
}

/** A box in parent-local space. Cell x is across the tank, z runs from the nose (negative) to the rear. */
const box = (part: Part, mat: Mat, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, tight = false): SheetBlock => {
  // Pull each face in so same-colored cubes stay separate. Flat merged faces were reading as big panels.
  // Track shoes stay tighter, so the belt reads as one loop with grooves, not a comb of loose bars.
  const shrink = (size: number) => {
    if (size < 0.45) return size
    return size - (tight ? 0.06 : 0.16)
  }
  const nx = shrink(sx)
  const ny = shrink(sy)
  const nz = shrink(sz)
  return {
    part,
    mat,
    x: (x + sx / 2) * CELL,
    y: (y + sy / 2) * CELL,
    z: (z + sz / 2) * CELL,
    sx: nx * CELL,
    sy: ny * CELL,
    sz: nz * CELL,
  }
}

const skirt = (z: number): Mat => (z <= -5 || z >= 5 ? 'olive' : z % 3 === 0 ? 'oliveDark' : 'tan')
const deck = (z: number): Mat => (z === 5 || z === 4 || z === 1 || z === 2 || z === -2 || z === -3 || z === -6 ? 'tan' : 'olive')

/** The sheet, split into the parts that move: hull, turret, mantlet, and the barrel that kicks. */
export const sheetBlocks = (): SheetBlock[] => {
  const blocks: SheetBlock[] = []
  const add = (entry: SheetBlock) => {
    blocks.push(entry)
  }

  // Fenders reach out over the tracks so the belt sits on the hull, the way the sheet draws it.
  for (let z = -7; z <= 6; z++) {
    add(box('hull', skirt(z), -4.2, 2, z, 1.2, 1, 1))
    add(box('hull', skirt(z), 3, 2, z, 1.2, 1, 1))
  }
  // A closed track: dark shoes along the top and the bottom, and a block at each end so the belt wraps.
  const shoe = (x: number, y: number, z: number, sy: number, sz = 0.94) => {
    add(box('hull', 'track', x, y, z, 1.25, sy, sz, true))
  }
  for (let z = -8; z <= 6; z++) {
    for (const x of [-4.9, 3.65]) {
      shoe(x, 0, z, 0.42)
      shoe(x, 1.55, z, 0.42)
    }
  }
  for (const x of [-4.9, 3.65]) {
    shoe(x, 0.28, -8.4, 1.45, 0.7)
    shoe(x, 0.28, 6.65, 1.45, 0.7)
  }
  for (let z = -7; z <= 6; z++) {
    add(box('hull', 'track', -3.72, 0.45, z, 0.32, 1.05, 0.9, true))
    add(box('hull', 'track', 3.4, 0.45, z, 0.32, 1.05, 0.9, true))
  }

  for (let z = -6; z <= 6; z++) {
    for (let y = 2; y <= 4; y++) {
      for (let x = -3; x <= 2; x++) {
        const outer = x === -3 || x === 2
        const mat: Mat = y === 4 ? deck(z) : outer ? skirt(z) : y === 2 ? 'oliveDark' : 'olive'
        add(box('hull', mat, x, y, z))
      }
    }
  }
  for (let x = -3; x <= 2; x++) {
    add(box('hull', 'oliveDark', x, 2, -8))
    add(box('hull', x <= -1 ? 'tan' : 'olive', x, 2, -7))
    add(box('hull', x <= -1 ? 'tan' : 'olive', x, 3, -7))
  }
  add(box('hull', 'tan', -2.15, 2.7, -7.7, 1.05, 0.9, 0.45))
  add(box('hull', 'tan', 1.15, 2.7, -7.7, 1.05, 0.9, 0.45))
  add(box('hull', 'light', -2.15, 3, -8.05, 0.7, 0.55, 0.25))
  add(box('hull', 'light', 1.15, 3, -8.05, 0.7, 0.55, 0.25))
  add(box('hull', 'metal', -1.2, 1.55, -8.2, 0.55, 0.45, 0.35))
  add(box('hull', 'metal', 0.2, 1.55, -8.2, 0.55, 0.45, 0.35))
  add(box('hull', 'red', -2.6, 3, 7.15, 0.7, 0.45, 0.2))
  add(box('hull', 'red', 1.6, 3, 7.15, 0.7, 0.45, 0.2))
  add(box('hull', 'metal', -1.2, 1.7, 7.2, 0.5, 0.4, 0.3))
  add(box('hull', 'metal', 0.2, 1.7, 7.2, 0.5, 0.4, 0.3))
  for (let i = 0; i < 4; i++) add(box('hull', 'metal', -1, 4.55, 5.2 + i * 0.55, 2, 0.08, 0.16))

  // Turret coordinates: y is up from the ring, z is still the tank's nose-to-rear axis.
  add(box('turret', 'track', -2.5, 0, -2, 5, 0.35, 4))
  for (let z = -2; z <= 3; z++) {
    for (let x = -3; x <= 2; x++) add(box('turret', z <= -1 && (x === -3 || x === 2) ? 'tan' : 'olive', x, 0.35, z))
  }
  add(box('turret', 'tan', -2, 0.35, -3, 4, 1, 1))
  add(box('turret', 'oliveDark', -1, 1.35, 1, 2, 0.45, 1.4))
  add(box('turret', 'tanDark', -1.15, 1.35, 0.15, 0.9, 0.4, 0.7))
  add(box('turret', 'glass', -1.15, 1.7, -0.35, 0.7, 0.28, 0.1))
  add(box('turret', 'metal', 0.55, 1.55, 0.2, 0.45, 0.35, 0.7))
  add(box('turret', 'track', 0.55, 1.7, -1.15, 0.22, 0.22, 1.2))
  for (let i = 0; i < 4; i++) add(box('turret', 'metal', -1.2, 0.55 + i * 0.28, 3.35, 2.4, 0.08, 0.08))

  // Mantlet stays on the gun so it pitches. The barrel is a row of cubes, the way the sheet draws it.
  add(box('gun', 'metal', -0.7, -0.55, -0.35, 1.4, 1.15, 0.8))
  for (let step = 0; step < 8; step++) {
    const band = step === 2 || step === 4 || step === 6
    add(box('barrel', band ? 'tan' : 'olive', -0.5, -0.5, -1.05 - step, 1, 1, 0.88))
  }
  add(box('barrel', 'track', -0.72, -0.72, -9.15, 1.45, 1.45, 1))
  add(box('barrel', 'oliveDark', -0.26, -0.26, -9.7, 0.52, 0.52, 0.4))
  return blocks
}

const materialFor = (name: Mat) => {
  if (name === 'light' || name === 'red') return new THREE.MeshBasicMaterial()
  if (name === 'glass') return new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.8 })
  return new THREE.MeshLambertMaterial()
}

export const buildSheetTank = (): SheetTank => {
  const blocks = sheetBlocks()
  const root = new THREE.Group()
  const turret = new THREE.Group()
  turret.position.y = TURRET_Y
  root.add(turret)
  const gun = new THREE.Group()
  gun.position.set(0, GUN_Y, GUN_Z)
  turret.add(gun)
  const barrel = new THREE.Group()
  gun.add(barrel)

  const geometries: THREE.BufferGeometry[] = []
  const materials = {
    olive: materialFor('olive'),
    oliveDark: materialFor('oliveDark'),
    tan: materialFor('tan'),
    tanDark: materialFor('tanDark'),
    track: materialFor('track'),
    metal: materialFor('metal'),
    glass: materialFor('glass'),
    light: materialFor('light'),
    red: materialFor('red'),
  } satisfies Record<Mat, THREE.Material>

  const flush = (parent: THREE.Object3D, part: Part) => {
    const groups = new Map<Mat, THREE.BufferGeometry[]>()
    for (const entry of blocks) {
      if (entry.part !== part) continue
      const geometry = new THREE.BoxGeometry(entry.sx, entry.sy, entry.sz)
      geometry.translate(entry.x, entry.y, entry.z)
      const list = groups.get(entry.mat) ?? []
      list.push(geometry)
      groups.set(entry.mat, list)
    }
    for (const [mat, parts] of groups) {
      const merged = mergeGeometries(parts)
      for (const geometry of parts) geometry.dispose()
      if (!merged) continue
      geometries.push(merged)
      parent.add(new THREE.Mesh(merged, materials[mat]))
    }
  }
  flush(root, 'hull')
  flush(turret, 'turret')
  flush(gun, 'gun')
  flush(barrel, 'barrel')

  const antennas: THREE.Mesh[] = []
  for (const x of [-2, 1]) {
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.15, 0.06), materials.oliveDark)
    geometries.push(mast.geometry)
    mast.position.set((x + 0.5) * CELL, 1.15, 2.6 * CELL)
    turret.add(mast)
    antennas.push(mast)
  }

  const wheels: THREE.Mesh[] = []
  const wheelGeo = new THREE.CylinderGeometry(CELL * 0.5, CELL * 0.5, CELL * 0.62, 12)
  wheelGeo.rotateZ(Math.PI / 2)
  geometries.push(wheelGeo)
  for (const x of [-4.275, 4.275]) {
    for (const z of [-7, -5, -3, -1, 1, 3, 5]) {
      const wheel = new THREE.Mesh(wheelGeo, materials.tanDark)
      wheel.position.set(x * CELL, 0.98 * CELL, (z + 0.5) * CELL)
      root.add(wheel)
      wheels.push(wheel)
    }
  }

  const paint = (side: Side) => {
    const palette = PALETTES[side]
    const names: Mat[] = ['olive', 'oliveDark', 'tan', 'tanDark', 'track', 'metal', 'glass', 'light', 'red']
    for (const name of names) materials[name].color.setHex(palette[name])
    if (materials.glass instanceof THREE.MeshLambertMaterial) materials.glass.opacity = side === 'wreck' ? 0.15 : 0.8
  }
  paint('ally')

  return {
    root,
    turret,
    gun,
    barrel,
    blocks,
    roll (distance) {
      const spin = -distance / (CELL * 0.5)
      for (const wheel of wheels) wheel.rotation.x = spin
      for (const antenna of antennas) antenna.rotation.z = Math.sin(distance * 3) * 0.04
    },
    paint,
    dispose () {
      for (const geometry of geometries) geometry.dispose()
      for (const material of Object.values(materials)) material.dispose()
    },
  }
}

/** World position of a sheet block, after the turret and gun are mounted. */
export const blockWorld = (entry: SheetBlock): SheetBlock => {
  if (entry.part === 'hull') return entry
  const y = entry.y + TURRET_Y
  if (entry.part === 'turret') return { ...entry, y }
  return { ...entry, y: y + GUN_Y, z: entry.z + GUN_Z }
}
