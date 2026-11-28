// What vehicles look like. The Field Tank is the olive-and-tan sheet. The others are plain boxes.
// Each model points its nose along -z, so turning it by the vehicle's heading just works.
import * as THREE from 'three'
import type { VehicleDef } from '../vehicles/catalog'
import { buildSheetTank } from './tankSheet'

interface Paint {
  body: number
  dark: number
  trim: number
  /** The band of colour that says whose it is. */
  mark: number
}

const PAINTS: Record<'ally' | 'enemy' | 'wreck', Paint> = {
  ally: { body: 0x5f_6f_3c, dark: 0x3c_47_28, trim: 0x7d_8b_52, mark: 0x3f_7f_d9 },
  enemy: { body: 0x4a_44_44, dark: 0x2c_28_28, trim: 0x62_58_58, mark: 0xc2_24_30 },
  wreck: { body: 0x1c_1a_18, dark: 0x10_0f_0e, trim: 0x26_22_1f, mark: 0x2a_1c_18 },
}

export interface VehicleModel {
  root: THREE.Group
  /** Turns with the turret. */
  turret: THREE.Group
  /** Tilts with the gun. */
  gun: THREE.Group
  /** Slides back when the gun fires. */
  barrel: THREE.Object3D
  /** Parts that roll with the ground: wheels turn, track ridges slide. */
  roll (distance: number): void
  paint (side: 'ally' | 'enemy' | 'wreck'): void
  dispose (): void
}

type Part = keyof Paint | 'tyre' | 'glass' | 'lamp'

const builder = () => {
  const materials: Record<Part, THREE.MeshLambertMaterial | THREE.MeshBasicMaterial> = {
    body: new THREE.MeshLambertMaterial(),
    dark: new THREE.MeshLambertMaterial(),
    trim: new THREE.MeshLambertMaterial(),
    mark: new THREE.MeshLambertMaterial(),
    tyre: new THREE.MeshLambertMaterial({ color: 0x1a_1a_1a }),
    glass: new THREE.MeshLambertMaterial({ color: 0x9f_c8_d8, transparent: true, opacity: 0.45 }),
    lamp: new THREE.MeshBasicMaterial({ color: 0xff_e9_a0 }),
  }
  const geometries: THREE.BufferGeometry[] = []
  const box = (parent: THREE.Object3D, part: Part, width: number, height: number, length: number, x: number, y: number, z: number) => {
    const geometry = new THREE.BoxGeometry(width, height, length)
    geometries.push(geometry)
    const mesh = new THREE.Mesh(geometry, materials[part])
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  const paint = (side: 'ally' | 'enemy' | 'wreck') => {
    const colours = PAINTS[side]
    for (const part of ['body', 'dark', 'trim', 'mark'] as const) materials[part].color.setHex(colours[part])
    materials.lamp.color.setHex(side === 'wreck' ? 0x20_20_20 : 0xff_e9_a0)
    materials.glass.opacity = side === 'wreck' ? 0.1 : 0.45
  }
  const dispose = () => {
    for (const geometry of geometries) geometry.dispose()
    for (const material of Object.values(materials)) material.dispose()
  }
  return { box, paint, dispose, geometries, materials }
}

const tank = (def: VehicleDef): VehicleModel => {
  const { box, dispose, paint } = builder()
  const root = new THREE.Group()
  const halfWidth = def.width / 2
  const { length } = def
  const trackWidth = 0.72
  const ridges: THREE.Mesh[] = []
  const spacing = 0.56
  for (const side of [-1, 1]) {
    const x = side * (halfWidth - trackWidth / 2)
    box(root, 'dark', trackWidth, 0.86, length, x, 0.45, 0)
    // Sloped ends, so the tracks look like they wrap round.
    box(root, 'dark', trackWidth, 0.5, 0.5, x, 0.62, -length / 2 + 0.05).rotation.x = 0.7
    box(root, 'dark', trackWidth, 0.5, 0.5, x, 0.62, length / 2 - 0.05).rotation.x = -0.7
    for (let wheel = 0; wheel < 5; wheel++) box(root, 'trim', trackWidth + 0.04, 0.5, 0.62, x, 0.4, -length / 2 + 0.85 + wheel * (length - 1.7) / 4)
    for (let ridge = 0; ridge < Math.floor(length / spacing); ridge++) ridges.push(box(root, 'tyre', trackWidth + 0.02, 0.07, 0.2, x, 0.91, 0))
    box(root, 'body', trackWidth + 0.12, 0.1, length - 0.3, x, 1, 0)
  }
  box(root, 'body', def.width - trackWidth * 2 + 0.1, 0.78, length - 0.5, 0, 0.82, 0)
  // The sloped front plate, the engine deck and its grilles.
  box(root, 'body', def.width - 0.5, 0.5, 1.5, 0, 1.08, -length / 2 + 1).rotation.x = -0.32
  box(root, 'body', def.width - 0.5, 0.36, length - 2, 0, 1.25, 0.5)
  box(root, 'dark', 1.5, 0.08, 1.2, 0, 1.46, length / 2 - 1.2)
  box(root, 'mark', def.width - 0.44, 0.14, 0.34, 0, 1.2, length / 2 - 0.45)
  box(root, 'lamp', 0.22, 0.16, 0.08, -0.9, 1.12, -length / 2 + 0.3)
  box(root, 'lamp', 0.22, 0.16, 0.08, 0.9, 1.12, -length / 2 + 0.3)
  box(root, 'dark', 0.4, 0.3, 0.5, -halfWidth + 0.3, 1.2, length / 2 - 0.7)
  box(root, 'dark', 0.4, 0.3, 0.5, halfWidth - 0.3, 1.2, length / 2 - 0.7)

  const turret = new THREE.Group()
  turret.position.y = def.turret.up
  root.add(turret)
  box(turret, 'body', 2.1, 0.66, 2.3, 0, 0, 0.1)
  box(turret, 'trim', 1.7, 0.5, 0.7, 0, -0.02, 1.5)
  box(turret, 'body', 1.5, 0.5, 0.5, 0, -0.02, -1.15)
  box(turret, 'mark', 2.14, 0.16, 0.5, 0, 0.1, 0.7)
  box(turret, 'dark', 0.62, 0.16, 0.62, 0.45, 0.4, 0.3)
  box(turret, 'dark', 0.5, 0.12, 0.5, -0.5, 0.38, 0.5)
  box(turret, 'dark', 0.1, 0.34, 0.1, 0.45, 0.6, -0.1)
  box(turret, 'dark', 0.08, 0.08, 0.8, 0.45, 0.76, -0.4)
  box(turret, 'dark', 0.04, 1.5, 0.04, -0.85, 1, 1.1)

  const gun = new THREE.Group()
  gun.position.set(0, 0, -0.9)
  turret.add(gun)
  box(gun, 'dark', 0.62, 0.52, 0.5, 0, 0, -0.2)
  const barrel = new THREE.Group()
  gun.add(barrel)
  const reach = def.turret.barrel - 0.9
  box(barrel, 'dark', 0.2, 0.2, reach, 0, 0, -reach / 2)
  box(barrel, 'body', 0.3, 0.3, 0.7, 0, 0, -reach * 0.45)
  box(barrel, 'dark', 0.32, 0.32, 0.4, 0, 0, -reach + 0.15)

  return {
    root,
    turret,
    gun,
    barrel,
    roll (distance) {
      const perSide = ridges.length / 2
      const run = perSide * spacing
      for (const [index, ridge] of ridges.entries()) {
        const slot = index % perSide
        // Ridges on top of a track move forward at twice the hull's pace; this reads as the track running.
        ridge.position.z = ((((slot * spacing - distance) % run) + run) % run) - run / 2
      }
    },
    paint,
    dispose,
  }
}

const jeep = (def: VehicleDef): VehicleModel => {
  const { box, dispose, geometries, materials, paint } = builder()
  const root = new THREE.Group()
  const { length } = def
  const halfWidth = def.width / 2
  const wheels: THREE.Mesh[] = []
  const tyre = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 10)
  tyre.rotateZ(Math.PI / 2)
  geometries.push(tyre)
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const wheel = new THREE.Mesh(tyre, materials.tyre)
      wheel.position.set(side * (halfWidth - 0.18), 0.42, end * (length / 2 - 0.7))
      root.add(wheel)
      wheels.push(wheel)
      box(wheel, 'trim', 0.34, 0.3, 0.3, 0, 0, 0)
      box(root, 'dark', 0.42, 0.08, 1.05, side * (halfWidth - 0.2), 0.92, end * (length / 2 - 0.7))
    }
  }
  box(root, 'body', def.width - 0.5, 0.5, length - 0.2, 0, 0.72, 0)
  box(root, 'body', def.width - 0.6, 0.3, 1.25, 0, 1.08, -length / 2 + 0.75)
  box(root, 'dark', def.width - 0.9, 0.06, 0.9, 0, 1.25, -length / 2 + 0.8)
  box(root, 'dark', def.width - 0.4, 0.2, 0.14, 0, 0.62, -length / 2)
  box(root, 'dark', def.width - 0.4, 0.2, 0.14, 0, 0.62, length / 2)
  box(root, 'lamp', 0.24, 0.2, 0.08, -0.55, 0.98, -length / 2 + 0.1)
  box(root, 'lamp', 0.24, 0.2, 0.08, 0.55, 0.98, -length / 2 + 0.1)
  box(root, 'mark', def.width - 0.46, 0.14, 0.5, 0, 0.9, length / 2 - 0.45)
  // Sides, seats, windscreen, roll bar and the spare wheel.
  box(root, 'body', 0.12, 0.36, 1.9, -halfWidth + 0.3, 1.1, 0.55)
  box(root, 'body', 0.12, 0.36, 1.9, halfWidth - 0.3, 1.1, 0.55)
  box(root, 'body', def.width - 0.5, 0.36, 0.12, 0, 1.1, length / 2 - 0.16)
  box(root, 'dark', 0.5, 0.5, 0.14, -0.4, 1.2, 0.3)
  box(root, 'dark', 0.5, 0.5, 0.14, 0.4, 1.2, 0.3)
  box(root, 'dark', 0.5, 0.12, 0.5, -0.4, 1, 0.02)
  box(root, 'dark', 0.5, 0.12, 0.5, 0.4, 1, 0.02)
  box(root, 'glass', def.width - 0.7, 0.5, 0.05, 0, 1.5, -0.42).rotation.x = -0.25
  box(root, 'dark', def.width - 0.6, 0.06, 0.08, 0, 1.76, -0.36)
  box(root, 'dark', 0.08, 0.7, 0.08, -halfWidth + 0.34, 1.6, 0.7)
  box(root, 'dark', 0.08, 0.7, 0.08, halfWidth - 0.34, 1.6, 0.7)
  box(root, 'dark', def.width - 0.6, 0.08, 0.08, 0, 1.95, 0.7)
  box(root, 'tyre', 0.7, 0.7, 0.24, 0, 1.05, length / 2 + 0.06)
  box(root, 'dark', 0.1, 0.6, 0.1, 0, 1.2, 0)

  const turret = new THREE.Group()
  turret.position.set(0, def.turret.up, 0)
  root.add(turret)
  // The gun stands on a post between the seats and swings right round.
  box(turret, 'dark', 0.2, 0.12, 0.2, 0, -0.08, 0)
  const gun = new THREE.Group()
  turret.add(gun)
  box(gun, 'dark', 0.2, 0.22, 0.6, 0, 0.06, 0.1)
  box(gun, 'trim', 0.3, 0.2, 0.26, 0.24, 0.02, 0.1)
  const barrel = new THREE.Group()
  gun.add(barrel)
  box(barrel, 'dark', 0.09, 0.09, def.turret.barrel, 0, 0.08, -def.turret.barrel / 2)
  box(barrel, 'dark', 0.14, 0.14, 0.4, 0, 0.08, -def.turret.barrel * 0.5)

  return {
    root,
    turret,
    gun,
    barrel,
    roll (distance) {
      for (const wheel of wheels) wheel.rotation.x = -distance / 0.42
    },
    paint,
    dispose,
  }
}

const car = (def: VehicleDef): VehicleModel => {
  const { box, dispose, geometries, materials, paint } = builder()
  const root = new THREE.Group()
  const { length } = def
  const halfWidth = def.width / 2
  const wheels: THREE.Mesh[] = []
  const tyre = new THREE.CylinderGeometry(0.38, 0.38, 0.28, 8)
  tyre.rotateZ(Math.PI / 2)
  geometries.push(tyre)
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const wheel = new THREE.Mesh(tyre, materials.tyre)
      wheel.position.set(side * (halfWidth - 0.16), 0.38, end * (length / 2 - 0.7))
      root.add(wheel)
      wheels.push(wheel)
    }
  }
  box(root, 'body', def.width - 0.35, 0.45, length - 0.3, 0, 0.7, 0.1)
  box(root, 'body', def.width - 0.7, 0.4, length * 0.45, 0, 1.05, 0.15)
  box(root, 'glass', def.width - 0.85, 0.28, length * 0.32, 0, 1.15, -0.15)
  box(root, 'lamp', 0.22, 0.14, 0.06, -0.5, 0.78, -length / 2 + 0.15)
  box(root, 'lamp', 0.22, 0.14, 0.06, 0.5, 0.78, -length / 2 + 0.15)
  box(root, 'mark', def.width - 0.4, 0.1, 0.4, 0, 0.85, length / 2 - 0.3)
  const turret = new THREE.Group()
  turret.position.set(0, def.turret.up, 0)
  root.add(turret)
  return {
    root,
    turret,
    gun: turret,
    barrel: turret,
    roll (distance) {
      for (const wheel of wheels) wheel.rotation.x = -distance / 0.38
    },
    paint,
    dispose,
  }
}

const boat = (def: VehicleDef): VehicleModel => {
  const { box, dispose, paint } = builder()
  const root = new THREE.Group()
  const { length } = def
  box(root, 'body', def.width, 0.45, length, 0, 0.35, 0)
  box(root, 'dark', def.width + 0.15, 0.12, 0.4, 0, 0.55, -length / 2 + 0.15)
  box(root, 'dark', def.width + 0.15, 0.12, 0.4, 0, 0.55, length / 2 - 0.15)
  box(root, 'body', def.width - 0.5, 0.35, 1.2, 0, 0.7, 0.4)
  box(root, 'trim', 0.08, 0.7, 0.08, 0, 1.1, -length / 2 + 0.4)
  box(root, 'mark', 0.7, 0.35, 0.08, 0, 1.35, -length / 2 + 0.4)
  const turret = new THREE.Group()
  root.add(turret)
  return { root, turret, gun: turret, barrel: turret, roll () {}, paint, dispose }
}

const plane = (def: VehicleDef): VehicleModel => {
  const { box, dispose, paint } = builder()
  const root = new THREE.Group()
  const { length } = def
  box(root, 'body', 0.7, 0.55, length, 0, 0.7, 0)
  box(root, 'body', def.width, 0.12, 0.9, 0, 0.75, 0.2)
  box(root, 'dark', 0.15, 0.7, 0.7, 0, 1.15, length / 2 - 0.4)
  box(root, 'glass', 0.45, 0.28, 0.7, 0, 1.05, -0.3)
  box(root, 'trim', 0.2, 0.2, 0.35, 0, 0.7, -length / 2)
  box(root, 'mark', 0.9, 0.08, 0.5, 0, 0.85, 0.2)
  const turret = new THREE.Group()
  root.add(turret)
  const gun = new THREE.Group()
  turret.add(gun)
  return { root, turret, gun, barrel: gun, roll () {}, paint, dispose }
}

export const createVehicleModel = (def: VehicleDef): VehicleModel => {
  const model = def.key === 'field_tank'
    ? buildSheetTank()
    : def.drive === 'air'
      ? plane(def)
      : def.drive === 'hull'
        ? boat(def)
        : def.key === 'car'
          ? car(def)
          : def.drive === 'tracks'
            ? tank(def)
            : jeep(def)
  model.root.name = `opencraft-vehicle-${def.key}`
  return model
}
