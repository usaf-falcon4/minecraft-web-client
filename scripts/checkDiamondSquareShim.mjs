// Checks that src/shims/diamondSquare.js builds exactly the same chunks as the diamond-square package.
// Run after editing the shim or updating the package: node scripts/checkDiamondSquareShim.mjs
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const original = require('diamond-square')
const shim = require('../src/shims/diamondSquare.js')
const { getRenamedData } = require('flying-squid/dist/blockRenames')

// The local server passes worldHeight 256 and minY 0 before 1.18, and 384 and -64 from 1.18 on.
const cases = [
  { version: '1.8.8', worldHeight: 80 },
  { version: '1.8.8', worldHeight: 256, minY: 0 },
  { version: '1.12.2', worldHeight: 256, minY: 0 },
  { version: '1.16.5', worldHeight: 256, minY: 0 },
  { version: '1.18.2', worldHeight: 384, minY: -64 },
  { version: '1.20.4', worldHeight: 384, minY: -64 },
  { version: '1.21.4', worldHeight: 384, minY: -64 },
]
const seeds = [1, 987_654_321, 'opencraft']
// Near the origin, across a biome region border, and far away with negative coordinates.
const chunks = [[0, 0], [1, 0], [0, 1], [-1, -1], [7, -3], [-12, 9], [40, 40], [-300, 512], [31_250, -31_250]]

const build = (generation, options, x, z) => {
  try {
    return JSON.stringify(generation(options)(x, z).toJson())
  } catch (error) {
    return `error: ${error.message}`
  }
}

let compared = 0
let failures = 0
let originalMs = 0
let shimMs = 0
for (const testCase of cases) {
  for (const seed of seeds) {
    const options = { ...testCase, seed, getRenamedData }
    const originalGenerator = original(options)
    const shimGenerator = shim(options)
    for (const [x, z] of chunks) {
      let start = performance.now()
      let expected
      let actual
      try {
        expected = JSON.stringify(originalGenerator(x, z).toJson())
      } catch (error) {
        expected = `error: ${error.message}`
      }
      originalMs += performance.now() - start
      start = performance.now()
      try {
        actual = JSON.stringify(shimGenerator(x, z).toJson())
      } catch (error) {
        actual = `error: ${error.message}`
      }
      shimMs += performance.now() - start
      compared++
      if (expected !== actual) {
        failures++
        console.error(`Different chunk: ${JSON.stringify(testCase)} seed ${seed} chunk ${x},${z}`)
      }
      if (expected.startsWith('error')) console.warn(`Both failed the same way (${testCase.version} ${x},${z}): ${expected}`)
    }
    // A fresh generator must also agree, so the cache of nearby biome points cannot change the result.
    const [x, z] = chunks.at(-2)
    if (build(original, options, x, z) !== build(shim, options, x, z)) {
      failures++
      console.error(`Different chunk from a fresh generator: ${JSON.stringify(testCase)} seed ${seed}`)
    }
  }
}

console.log(`${compared} chunks compared, ${failures} different. Package ${originalMs.toFixed(0)} ms, shim ${shimMs.toFixed(0)} ms.`)
if (failures) process.exit(1)
