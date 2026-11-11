import assert from 'node:assert/strict'
import { test } from 'node:test'
import { abramsDisplayBlueprint } from './militaryVehicles'

test('tank display uses unique bounded blocks with contrasting tracks', () => {
  const blocks = abramsDisplayBlueprint()
  assert.ok(blocks.length > 50 && blocks.length < 200)
  assert.equal(new Set(blocks.map(({ x, y, z }) => `${x},${y},${z}`)).size, blocks.length)
  assert.ok(blocks.every(({ x, y, z }) => x >= 0 && x <= 9 && y >= 0 && y <= 3 && z >= 0 && z <= 4))
  assert.ok(blocks.some(({ block }) => block === 'black_concrete'))
  assert.ok(blocks.some(({ block }) => block === 'green_terracotta'))
})
