// Create World offers the noise world type only for 1.18+. The version field also takes typed text, so anything the
// predicate cannot read as a release has to keep Create disabled.
import { describe, expect, it } from 'vitest'
import supportedVersions from '../supportedVersions.mjs'
import { supportsNoiseWorld } from './noiseWorldVersion'

describe('supportsNoiseWorld', () => {
  it('accepts releases from 1.18 on, including the year based numbering', () => {
    for (const version of ['1.18', '1.18.2', '1.21.4', '26.1', '26.1.2', '26.3']) {
      expect(supportsNoiseWorld(version), version).toBe(true)
    }
  })

  it('rejects releases older than 1.18', () => {
    // parts of three or more digits would outrank 1.18 when compared as padded text
    for (const version of ['1.8', '1.8.9', '1.17.1', '1.17.100', '1.8.999', '1.017', '1.0180']) {
      expect(supportsNoiseWorld(version), version).toBe(false)
    }
  })

  it('rejects text that is not a plain release number', () => {
    // '1e5' converts to Infinity, the others to NaN or to a number that means nothing
    for (const version of ['', 'latest', 'abc', '1.18-pre1', '1.21.4 ', ' 1.20', '1.20.x', '24w14a', '1e5', '1.18.2.1', '26']) {
      expect(supportsNoiseWorld(version), JSON.stringify(version)).toBe(false)
    }
  })

  it('keeps every supported release from 1.18 on enabled, and no older one', () => {
    const olderThan118 = /^1\.(\d|1[0-7])(\.\d+)?$/
    expect(supportedVersions.length).toBeGreaterThan(0)
    for (const version of supportedVersions) {
      expect(supportsNoiseWorld(version), version).toBe(!olderThan118.test(version))
    }
  })
})
