import os from 'os'
import path from 'path'
import { describe, expect, it } from 'vitest'
import { expandHome } from '../ledger'

describe('pack source roots', () => {
  it('resolves ledger home-relative folders and leaves explicit folders alone', () => {
    expect(expandHome('~/curseforge/minecraft/Instances/Pack')).toBe(path.join(os.homedir(), 'curseforge/minecraft/Instances/Pack'))
    const explicit = path.join(os.tmpdir(), '~', 'pack')
    expect(expandHome(explicit)).toBe(explicit)
  })
})
