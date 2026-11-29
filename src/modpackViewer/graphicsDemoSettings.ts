export interface GraphicsDemoSettings {
  reflectionBounces: number
  reflectionStrength: number
  shadows: 'off' | 'hard' | 'soft'
  renderScale: 0.5 | 0.75 | 1
  texturePattern: 'checker' | 'plain'
  transparentBackground: boolean
  frameLimit: 30 | 60 | false
}

export const DEFAULT_GRAPHICS_DEMO_SETTINGS: Readonly<GraphicsDemoSettings> = {
  reflectionBounces: 3, reflectionStrength: 1, shadows: 'hard', renderScale: 1,
  texturePattern: 'checker', transparentBackground: false, frameLimit: false,
}

export const GRAPHICS_DEMO_PRESETS: Record<string, GraphicsDemoSettings> = {
  low: { reflectionBounces: 0, reflectionStrength: 0.25, shadows: 'hard', renderScale: 0.5, texturePattern: 'plain', transparentBackground: false, frameLimit: 30 },
  balanced: { reflectionBounces: 2, reflectionStrength: 0.75, shadows: 'hard', renderScale: 0.75, texturePattern: 'checker', transparentBackground: false, frameLimit: 60 },
  high: { reflectionBounces: 3, reflectionStrength: 1, shadows: 'soft', renderScale: 1, texturePattern: 'checker', transparentBackground: false, frameLimit: false },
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
  return { reflectionBounces, reflectionStrength, shadows, renderScale, texturePattern, transparentBackground, frameLimit }
}
