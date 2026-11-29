import { describe, expect, it } from 'vitest'
import { DEFAULT_GRAPHICS_DEMO_SETTINGS, validateGraphicsDemoSettings } from './graphicsDemoSettings'

describe('graphics demo settings boundary', () => {
  it('accepts zero reflections and makes an independent settings snapshot', () => {
    const input = { ...DEFAULT_GRAPHICS_DEMO_SETTINGS, reflectionBounces: 0, reflectionStrength: 0, shadows: 'off', renderScale: 0.5 }
    expect(validateGraphicsDemoSettings(input)).toEqual(input)
    expect(validateGraphicsDemoSettings(input)).not.toBe(input)
  })

  it.each([
    { reflectionBounces: 4 }, { reflectionBounces: 1.5 },
    { reflectionStrength: NaN }, { reflectionStrength: -0.1 }, { reflectionStrength: 1.1 },
    { shadows: 'ultra' }, { renderScale: 0.1 }, { renderScale: Infinity },
    { texturePattern: 'resource-pack' }, { transparentBackground: 'true' }, { frameLimit: 1 }, { frameLimit: NaN },
  ])('rejects invalid values before applying them: %j', override => {
    expect(() => validateGraphicsDemoSettings({ ...DEFAULT_GRAPHICS_DEMO_SETTINGS, ...override })).toThrow()
  })
})
