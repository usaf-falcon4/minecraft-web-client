// The name that floats over a soldier's head, such as "Shock Trooper".
// Soldiers only exist in single-player, where the built-in server runs on the same page as the game,
// so the game asks it directly instead of sending the name over the network in a different shape for every version.
import type { Life } from './engine'

export const unitLabel = (entityId: number): string | undefined => {
  const life: Life | undefined = (globalThis as any).localServer?.openCraftLife
  return life?.byEntityId.get(entityId)?.def.label
}
