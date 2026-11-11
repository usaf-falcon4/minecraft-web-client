// Small box figures of the army's units, used only for their pictures in the item list.
// Each looks like the creature that stands in for the unit in the world, on a plate in its side's colour.
// A figure faces along -z, like the vehicle models. These are placeholders until the game has its own unit art.
import * as THREE from 'three'

export interface Figure {
  root: THREE.Group
  dispose (): void
}

const SIDE_COLOURS = { ally: 0x3f_7f_d9, enemy: 0xc2_24_30 }
const SKIN = 0x93_9a_9a

type Box = (colour: number, width: number, height: number, length: number, x: number, y: number, z: number) => THREE.Mesh

/** An illager or villager: legs, body, head with a nose. Returns the height of the top of the head. */
const person = (box: Box, coat: number, legs: number, skin: number) => {
  box(legs, 0.24, 0.75, 0.25, -0.13, 0.375, 0)
  box(legs, 0.24, 0.75, 0.25, 0.13, 0.375, 0)
  box(coat, 0.5, 0.75, 0.32, 0, 1.125, 0)
  box(skin, 0.5, 0.6, 0.5, 0, 1.8, 0)
  box(skin, 0.12, 0.25, 0.12, 0, 1.65, -0.3)
  // Eyes.
  box(0x1c_2a_1c, 0.1, 0.06, 0.02, -0.12, 1.85, -0.255)
  box(0x1c_2a_1c, 0.1, 0.06, 0.02, 0.12, 1.85, -0.255)
  return 2.1
}

const SHAPES: Record<string, (box: Box) => number> = {
  // Snow golem with a Guard scarf.
  rifleman (box) {
    box(0xf2_f6_f6, 0.8, 0.75, 0.8, 0, 0.375, 0)
    box(0xf2_f6_f6, 0.64, 0.6, 0.64, 0, 1.05, 0)
    box(SIDE_COLOURS.ally, 0.7, 0.12, 0.7, 0, 1.36, 0)
    box(0xd9_80_1a, 0.5, 0.5, 0.5, 0, 1.66, 0)
    box(0x3a_22_08, 0.1, 0.1, 0.02, -0.12, 1.74, -0.255)
    box(0x3a_22_08, 0.1, 0.1, 0.02, 0.12, 1.74, -0.255)
    box(0x3a_22_08, 0.26, 0.07, 0.02, 0, 1.56, -0.255)
    box(0x6b_4a_26, 0.6, 0.08, 0.08, -0.6, 1.15, 0)
    box(0x6b_4a_26, 0.6, 0.08, 0.08, 0.6, 1.15, 0)
    return 1.95
  },
  // Wolf with a Guard collar.
  dog (box) {
    const fur = 0xd6_d0_ca
    for (const [x, z] of [[-0.14, -0.3], [0.14, -0.3], [-0.14, 0.32], [0.14, 0.32]]) box(fur, 0.13, 0.4, 0.13, x, 0.2, z)
    box(fur, 0.42, 0.4, 0.95, 0, 0.58, 0.05)
    box(0xe6_e1_dc, 0.5, 0.44, 0.4, 0, 0.62, -0.38)
    box(fur, 0.4, 0.4, 0.3, 0, 0.72, -0.72)
    box(0xbf_b6_ad, 0.2, 0.2, 0.22, 0, 0.62, -0.96)
    box(0x1a_1a_1a, 0.08, 0.07, 0.03, 0, 0.7, -1.08)
    box(fur, 0.12, 0.14, 0.06, -0.13, 0.98, -0.66)
    box(fur, 0.12, 0.14, 0.06, 0.13, 0.98, -0.66)
    box(fur, 0.12, 0.12, 0.45, 0, 0.72, 0.7)
    box(SIDE_COLOURS.ally, 0.46, 0.44, 0.1, 0, 0.7, -0.53)
    return 1.05
  },
  // Iron golem with a Guard chest plate and a lamp for an eye.
  mech (box) {
    const iron = 0xc9_c4_bb
    box(iron, 0.36, 0.95, 0.4, -0.26, 0.475, 0)
    box(iron, 0.36, 0.95, 0.4, 0.26, 0.475, 0)
    box(0xa9_a4_9b, 0.62, 0.3, 0.42, 0, 1.05, 0)
    box(iron, 1.15, 0.8, 0.7, 0, 1.6, 0)
    box(SIDE_COLOURS.ally, 0.5, 0.36, 0.04, 0, 1.62, -0.36)
    box(iron, 0.3, 1.6, 0.4, -0.75, 1.2, 0)
    box(iron, 0.3, 1.6, 0.4, 0.75, 1.2, 0)
    box(iron, 0.52, 0.62, 0.52, 0, 2.3, -0.05)
    box(0xa9_a4_9b, 0.14, 0.26, 0.14, 0, 2.16, -0.36)
    box(0xff_d9_5a, 0.34, 0.08, 0.03, 0, 2.42, -0.32)
    return 2.65
  },
  // Villager in a hard hat.
  engineer (box) {
    const top = person(box, 0x7a_5a_3c, 0x4a_3a_2c, 0xbd_8b_72)
    box(0x7a_5a_3c, 0.78, 0.26, 0.26, 0, 1.15, -0.22)
    box(0xf2_c2_1e, 0.58, 0.2, 0.58, 0, top + 0.06, 0)
    box(0xf2_c2_1e, 0.3, 0.05, 0.16, 0, top - 0.02, -0.36)
    return top + 0.2
  },
  // Pillager aiming a crossbow.
  conscript (box) {
    const top = person(box, 0x3c_4a_4c, 0x2a_33_36, SKIN)
    box(0x3c_4a_4c, 0.2, 0.22, 0.6, -0.34, 1.25, -0.22)
    box(0x3c_4a_4c, 0.2, 0.22, 0.6, 0.34, 1.25, -0.22)
    box(0x6b_4a_26, 0.1, 0.1, 0.62, 0, 1.25, -0.68)
    box(0x6b_4a_26, 0.62, 0.07, 0.08, 0, 1.25, -0.92)
    box(SIDE_COLOURS.enemy, 0.54, 0.14, 0.54, 0, top + 0.02, 0)
    return top + 0.1
  },
  // Vindicator with its axe up.
  trooper (box) {
    const top = person(box, 0x34_38_44, 0x24_26_30, SKIN)
    box(0x34_38_44, 0.2, 0.6, 0.22, -0.36, 1.2, 0)
    box(0x34_38_44, 0.2, 0.22, 0.6, 0.36, 1.4, -0.22)
    box(0x6b_4a_26, 0.07, 0.9, 0.07, 0.36, 1.75, -0.52)
    box(0xc8_cc_d0, 0.07, 0.34, 0.36, 0.36, 2.1, -0.68)
    box(SIDE_COLOURS.enemy, 0.52, 0.1, 0.34, 0, 1.4, 0)
    return 2.3
  },
  // Evoker in a long coat and a peaked cap.
  commander (box) {
    const top = person(box, 0x26_26_2c, 0x26_26_2c, SKIN)
    box(0x26_26_2c, 0.56, 0.5, 0.36, 0, 0.7, 0)
    box(0xd8_b2_3a, 0.08, 0.7, 0.04, 0, 1.1, -0.17)
    box(0x26_26_2c, 0.78, 0.26, 0.26, 0, 1.15, -0.22)
    box(SIDE_COLOURS.enemy, 0.56, 0.2, 0.56, 0, top + 0.08, 0)
    box(0x1a_1a_1e, 0.5, 0.05, 0.2, 0, top - 0.01, -0.36)
    box(0xd8_b2_3a, 0.14, 0.1, 0.03, 0, top + 0.08, -0.29)
    return top + 0.2
  },
  // Ravager with a Legion saddle cloth.
  mammoth (box) {
    const hide = 0x5c_58_54
    for (const [x, z] of [[-0.5, -0.6], [0.5, -0.6], [-0.5, 0.75], [0.5, 0.75]]) box(0x48_44_40, 0.45, 0.9, 0.45, x, 0.45, z)
    box(hide, 1.5, 1.15, 2.1, 0, 1.45, 0.1)
    box(SIDE_COLOURS.enemy, 1.56, 0.5, 0.9, 0, 1.82, 0.3)
    box(0x6a_66_60, 1.05, 1.1, 0.85, 0, 1.45, -1.35)
    box(0x3a_36_34, 0.5, 0.36, 0.3, 0, 1.15, -1.85)
    box(0xe8_e2_d0, 0.14, 0.14, 0.5, -0.46, 1.95, -1.75)
    box(0xe8_e2_d0, 0.14, 0.14, 0.5, 0.46, 1.95, -1.75)
    box(0x1c_10_10, 0.14, 0.1, 0.03, -0.26, 1.7, -1.785)
    box(0x1c_10_10, 0.14, 0.1, 0.03, 0.26, 1.7, -1.785)
    return 2.1
  },
}

export const FIGURES = Object.keys(SHAPES)

export const createFigure = (key: string, side: 'ally' | 'enemy'): Figure | undefined => {
  const shape = SHAPES[key]
  if (!shape) return undefined
  const root = new THREE.Group()
  const geometries: THREE.BufferGeometry[] = []
  const materials = new Map<number, THREE.MeshLambertMaterial>()
  const box: Box = (colour, width, height, length, x, y, z) => {
    const geometry = new THREE.BoxGeometry(width, height, length)
    geometries.push(geometry)
    let material = materials.get(colour)
    if (!material) {
      material = new THREE.MeshLambertMaterial({ color: colour })
      materials.set(colour, material)
    }
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    root.add(mesh)
    return mesh
  }
  shape(box)
  // The plate it stands on shows which side it fights for.
  const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3())
  const centre = new THREE.Box3().setFromObject(root).getCenter(new THREE.Vector3())
  box(SIDE_COLOURS[side], size.x + 0.3, 0.1, size.z + 0.3, centre.x, -0.05, centre.z)
  return {
    root,
    dispose () {
      for (const geometry of geometries) geometry.dispose()
      for (const material of materials.values()) material.dispose()
    },
  }
}
