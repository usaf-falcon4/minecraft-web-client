/** A small, deterministic voxel blueprint. Coordinates are relative to its anchor. */
export type MilitaryBlock = { x: number, y: number, z: number, block: 'green_terracotta' | 'black_concrete' | 'gray_concrete' }

export function abramsDisplayBlueprint (): MilitaryBlock[] {
  const result = new Map<string, MilitaryBlock>()
  const put = (x: number, y: number, z: number, block: MilitaryBlock['block']) => result.set(`${x},${y},${z}`, { x, y, z, block })
  // Two dark tracks, a low armored hull, a raised turret, and a long barrel.
  for (let x = 0; x < 7; x++) {
    for (let z = 0; z < 5; z++) {
      put(x, 0, z, z === 0 || z === 4 ? 'black_concrete' : 'green_terracotta')
      if (z > 0 && z < 4) put(x, 1, z, 'green_terracotta')
    }
  }
  for (let x = 2; x <= 4; x++) for (let z = 1; z <= 3; z++) put(x, 2, z, 'green_terracotta')
  put(3, 3, 2, 'gray_concrete')
  for (let x = 5; x <= 9; x++) put(x, 2, 2, 'gray_concrete')
  return [...result.values()]
}
