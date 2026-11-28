import type { Group } from 'three'
import { buildSheetTank } from './opencraft/client/tankSheet'

/** The same sheet tank the player drives. Nose along -z. */
export function createTankModel (): Group {
  const tank = buildSheetTank()
  tank.paint('ally')
  return tank.root
}
