export interface GraphicsDemoSettings {
  reflectionBounces: number
  reflectionStrength: number
  shadows: 'off' | 'hard' | 'soft'
  renderScale: 0.5 | 0.75 | 1
  texturePattern: 'checker' | 'plain'
  transparentBackground: boolean
  frameLimit: 30 | 60 | false
  exposure: number
  ambientIntensity: number
  sunIntensity: number
  shadowStrength: number
  roughness: number
  objectOpacity: number
}

export const DEFAULT_GRAPHICS_DEMO_SETTINGS: Readonly<GraphicsDemoSettings> = {
  reflectionBounces: 3, reflectionStrength: 0.45, shadows: 'hard', renderScale: 1,
  texturePattern: 'checker', transparentBackground: false, frameLimit: false,
  exposure: 1, ambientIntensity: 0.08, sunIntensity: 1, shadowStrength: 1, roughness: 0.6, objectOpacity: 1,
}

export const GRAPHICS_DEMO_PRESETS: Record<string, GraphicsDemoSettings> = {
  low: { ...DEFAULT_GRAPHICS_DEMO_SETTINGS, reflectionBounces: 0, reflectionStrength: 0, roughness: 0.85, shadows: 'hard', renderScale: 0.5, texturePattern: 'plain', frameLimit: 30 },
  balanced: { ...DEFAULT_GRAPHICS_DEMO_SETTINGS, reflectionBounces: 2, reflectionStrength: 0.35, roughness: 0.65, shadows: 'hard', renderScale: 0.75, frameLimit: 60 },
  high: { ...DEFAULT_GRAPHICS_DEMO_SETTINGS, reflectionBounces: 3, reflectionStrength: 0.55, roughness: 0.45, shadows: 'soft', renderScale: 1 },
}

/** Reject invalid requests before changing uniforms or allocating render targets. */
export const validateGraphicsDemoSettings = (value: unknown): GraphicsDemoSettings => {
  if (!value || typeof value !== 'object') throw new TypeError('Expected graphics settings')
  const { reflectionBounces, reflectionStrength, shadows, renderScale, texturePattern, transparentBackground, frameLimit } = value as Partial<GraphicsDemoSettings>
  if (typeof reflectionBounces !== 'number' || !Number.isInteger(reflectionBounces) || reflectionBounces < 0 || reflectionBounces > 3) throw new RangeError('Reflection bounces must be an integer from 0 to 3')
  if (typeof reflectionStrength !== 'number' || !Number.isFinite(reflectionStrength) || reflectionStrength < 0 || reflectionStrength > 1) throw new RangeError('Reflection strength must be from 0 to 1')
  if (shadows !== 'off' && shadows !== 'hard' && shadows !== 'soft') throw new RangeError('Choose off, hard, or soft shadows')
  if (renderScale !== 0.5 && renderScale !== 0.75 && renderScale !== 1) throw new RangeError('Render scale must be 0.5, 0.75, or 1')
  if (texturePattern !== 'checker' && texturePattern !== 'plain') throw new RangeError('Choose checker or plain floor texture')
  if (typeof transparentBackground !== 'boolean') throw new TypeError('Background transparency must be a boolean')
  if (frameLimit !== false && frameLimit !== 30 && frameLimit !== 60) throw new RangeError('Choose browser sync, 30 FPS, or 60 FPS')
  const readNumber = (name: keyof GraphicsDemoSettings, min: number, max: number) => {
    const number = (value as Record<string, unknown>)[name]
    if (typeof number !== 'number' || !Number.isFinite(number) || number < min || number > max) throw new RangeError(`${name} must be from ${min} to ${max}`)
    return number
  }
  const exposure = readNumber('exposure', 0.25, 2)
  const ambientIntensity = readNumber('ambientIntensity', 0, 1)
  const sunIntensity = readNumber('sunIntensity', 0, 2)
  const shadowStrength = readNumber('shadowStrength', 0, 1)
  const roughness = readNumber('roughness', 0, 1)
  const objectOpacity = readNumber('objectOpacity', 0, 1)
  return { reflectionBounces, reflectionStrength, shadows, renderScale, texturePattern, transparentBackground, frameLimit, exposure, ambientIntensity, sunIntensity, shadowStrength, roughness, objectOpacity }
}
