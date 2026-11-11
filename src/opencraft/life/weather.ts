// The sky: clear spells, rain and thunderstorms, and what each one looks like in a biome.
import type { Random } from './brain'
import type { Habitat } from './spawning'

export type Sky = 'clear' | 'rain' | 'thunder'

export interface Weather {
  sky: Sky
  /** Ticks until the sky changes. */
  ticksLeft: number
}

const MINUTE = 20 * 60

export const firstWeather = (random: Random): Weather => ({ sky: 'clear', ticksLeft: Math.round((6 + random() * 10) * MINUTE) })

/** The sky after this one runs out. Rain follows clear weather; one storm in three brings thunder. */
export const nextWeather = (current: Sky, random: Random): Weather => {
  if (current !== 'clear') return { sky: 'clear', ticksLeft: Math.round((8 + random() * 14) * MINUTE) }
  return random() < 0.33
    ? { sky: 'thunder', ticksLeft: Math.round((2 + random() * 4) * MINUTE) }
    : { sky: 'rain', ticksLeft: Math.round((3 + random() * 6) * MINUTE) }
}

export type LocalWeather = 'clear' | 'rain' | 'thunderstorm' | 'snow' | 'blizzard' | 'sandstorm' | 'ash storm'

/** What the same sky means where you stand: snow in the cold, sandstorms in the dry lands, ash over the Scar. */
export const localWeather = (sky: Sky, habitat: Habitat): LocalWeather => {
  if (sky === 'clear') return 'clear'
  switch (habitat) {
    case 'snow':
    case 'frozen_ocean':
      return sky === 'thunder' ? 'blizzard' : 'snow'
    case 'desert':
    case 'badlands':
    case 'savanna':
      return 'sandstorm'
    case 'wasteland':
      return 'ash storm'
    default:
      return sky === 'thunder' ? 'thunderstorm' : 'rain'
  }
}

/** Water falls from the sky here, so fires go out and burning creatures are saved. */
export const isWet = (weather: LocalWeather) => weather === 'rain' || weather === 'thunderstorm' || weather === 'snow' || weather === 'blizzard'

/** Storms hide things: creatures notice you from this share of their usual distance. */
export const sightIn = (weather: LocalWeather) => {
  switch (weather) {
    case 'sandstorm':
    case 'ash storm':
    case 'blizzard':
      return 0.6
    case 'thunderstorm':
      return 0.8
    default:
      return 1
  }
}

const NOTICES: Record<LocalWeather, string> = {
  clear: 'The sky clears.',
  rain: 'Rain starts to fall.',
  thunderstorm: 'A thunderstorm rolls in. Monsters walk by day.',
  snow: 'Snow starts to fall.',
  blizzard: 'A blizzard howls in. It is hard to see.',
  sandstorm: 'A sandstorm rises. It is hard to see.',
  'ash storm': 'Ash blows across the Scar. The Legion is on the move.',
}

export const weatherNotice = (weather: LocalWeather) => NOTICES[weather]
