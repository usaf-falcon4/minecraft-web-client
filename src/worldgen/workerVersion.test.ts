// The server library's worker pool (main thread) and the worker script the app bundles (worker.ts) talk by message, so both
// have to come from one copy of minecraft-worldgen. With two, a newer pool sends requests an older worker takes for chunks
// (`spawn` -> "RangeError: The number NaN cannot be converted to a BigInt"), and noise worlds never finish loading.
// If this fails after a library upgrade, raise the app's minecraft-worldgen to the version flying-squid depends on.
import { createRequire } from 'module'
import { describe, expect, it } from 'vitest'

const app = createRequire(__filename)
const serverLibrary = createRequire(app.resolve('flying-squid/dist/lib/worldGenerations/noise'))

describe('worldgen workers', () => {
  it('run the same minecraft-worldgen as the server library that drives them', () => {
    expect(app.resolve('minecraft-worldgen/dist/worker/web-entry')).toBe(serverLibrary.resolve('minecraft-worldgen/dist/worker/web-entry'))
  })
})
