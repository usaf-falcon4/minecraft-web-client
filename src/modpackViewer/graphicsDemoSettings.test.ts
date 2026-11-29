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
    { exposure: 0 }, { exposure: Infinity }, { ambientIntensity: -0.1 }, { sunIntensity: 2.1 },
    { shadowStrength: NaN }, { roughness: 1.1 }, { objectOpacity: -0.1 },
  ])('rejects invalid values before applying them: %j', override => {
    expect(() => validateGraphicsDemoSettings({ ...DEFAULT_GRAPHICS_DEMO_SETTINGS, ...override })).toThrow()
  })

  it('starts with solid, rough surfaces and restrained reflections', () => {
    expect(DEFAULT_GRAPHICS_DEMO_SETTINGS.objectOpacity).toBe(1)
    expect(DEFAULT_GRAPHICS_DEMO_SETTINGS.roughness).toBeGreaterThanOrEqual(0.5)
    expect(DEFAULT_GRAPHICS_DEMO_SETTINGS.reflectionStrength).toBeLessThanOrEqual(0.5)
  })

  it('allows zero fill light, sunlight, shadow strength and red-block opacity independently', () => {
    const settings = { ...DEFAULT_GRAPHICS_DEMO_SETTINGS, ambientIntensity: 0, sunIntensity: 0, shadowStrength: 0, objectOpacity: 0 }
    expect(validateGraphicsDemoSettings(settings)).toEqual(settings)
  })
})
