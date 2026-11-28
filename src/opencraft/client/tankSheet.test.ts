import { Box3, Mesh, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { vehicleDef } from '../vehicles/catalog'
import { createVehicleModel } from './models'
import { blockWorld, buildSheetTank, sheetBlocks } from './tankSheet'

describe('sheet tank', () => {
  it('uses the sheet’s width, gun, lamps, and moving parts', () => {
    const blocks = sheetBlocks()
    expect(blocks.filter(entry => entry.mat === 'light')).toHaveLength(2)
    expect(blocks.filter(entry => entry.mat === 'red')).toHaveLength(2)
    const tank = buildSheetTank()
    tank.root.updateMatrixWorld(true)
    const size = new Box3().setFromObject(tank.root).getSize(new Vector3())
    expect(size.x).toBeGreaterThan(3.2)
    expect(size.x).toBeLessThan(4)
    expect(size.z).toBeGreaterThan(6.2)
    expect(size.y).toBeGreaterThan(2.4)
    const wheel = tank.root.children.at(-1)
    const spinBefore = wheel?.rotation.x
    tank.roll(0.4)
    expect(wheel?.rotation.x).not.toBe(spinBefore)
    tank.paint('enemy')
    tank.paint('wreck')
    tank.barrel.position.z = 0.2
    const barrel = blockWorld(blocks.find(entry => entry.part === 'barrel' && entry.mat === 'olive')!)
    const cheek = blockWorld(blocks.find(entry => entry.part === 'turret' && entry.mat === 'tan')!)
    expect(barrel.z + barrel.sz / 2).toBeGreaterThan(cheek.z - cheek.sz / 2 - 0.2)
    tank.dispose()
  })

  it('is its own vehicle, and the battle tank stays the plain one', () => {
    const field = vehicleDef('field_tank')
    const battle = vehicleDef('tank')
    expect(field?.label).toBe('Field Tank')
    expect(field?.turret.up).toBe(1.75)
    const coloursOf = (root: { traverse: (fn: (child: unknown) => void) => void }) => {
      const colours = new Set<number>()
      root.traverse(child => {
        if (child instanceof Mesh && !Array.isArray(child.material) && 'color' in child.material) colours.add(child.material.color.getHex())
      })
      return colours
    }
    const sheet = createVehicleModel(field!)
    const plain = createVehicleModel(battle!)
    expect(sheet.root.name).toBe('opencraft-vehicle-field_tank')
    expect(plain.root.name).toBe('opencraft-vehicle-tank')
    expect(coloursOf(sheet.root).has(0x6b_7a_38)).toBe(true)
    expect(coloursOf(plain.root).has(0x6b_7a_38)).toBe(false)
    sheet.dispose()
    plain.dispose()
  })
})
