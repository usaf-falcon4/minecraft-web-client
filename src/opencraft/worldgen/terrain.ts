// The shape of the land: for any spot in the world, how high the ground is and which biome it belongs to.
// Nothing here knows about chunks, so trees and buildings can ask about ground that is not loaded.
import { type BiomeKey, biomeIndex } from './biomes'
import { Noise, clamp, int32, lerp, smoothstep } from './noise'

/** Water fills every open block up to and including this height. */
export const SEA_LEVEL = 62
/** The generator never builds above this height. */
export const MAX_BUILD_Y = 255

export interface ColumnSample {
  /** Height of the top ground block. */
  height: number
  biome: number
  /** -1 freezing to 1 scorching, already cooled by altitude. */
  temperature: number
  /** -1 dry to 1 wet. */
  humidity: number
  /** 0 flat land to 1 high mountains. */
  mountain: number
  /** Extra variety inside a biome, -1 to 1. */
  variety: number
}

const B = (key: BiomeKey) => biomeIndex(key)

const biome = {
  ocean: B('ocean'),
  deepOcean: B('deep_ocean'),
  warmOcean: B('warm_ocean'),
  frozenOcean: B('frozen_ocean'),
  river: B('river'),
  frozenRiver: B('frozen_river'),
  beach: B('beach'),
  palmBeach: B('palm_beach'),
  snowyBeach: B('snowy_beach'),
  stonyShore: B('stony_shore'),
  plains: B('plains'),
  sunflowerPlains: B('sunflower_plains'),
  forest: B('forest'),
  flowerForest: B('flower_forest'),
  birchForest: B('birch_forest'),
  darkForest: B('dark_forest'),
  swamp: B('swamp'),
  mangroveSwamp: B('mangrove_swamp'),
  taiga: B('taiga'),
  oldGrowthTaiga: B('old_growth_taiga'),
  snowyPlains: B('snowy_plains'),
  snowyTaiga: B('snowy_taiga'),
  iceSpikes: B('ice_spikes'),
  savanna: B('savanna'),
  jungle: B('jungle'),
  bambooJungle: B('bamboo_jungle'),
  desert: B('desert'),
  badlands: B('badlands'),
  meadow: B('meadow'),
  cherryGrove: B('cherry_grove'),
  grove: B('grove'),
  snowySlopes: B('snowy_slopes'),
  jaggedPeaks: B('jagged_peaks'),
  stonyPeaks: B('stony_peaks'),
  windsweptHills: B('windswept_hills'),
  mushroomFields: B('mushroom_fields'),
  wasteland: B('wasteland'),
}

export class Terrain {
  private readonly continentNoise: Noise
  private readonly mountainNoise: Noise
  private readonly ridgeNoise: Noise
  private readonly hillNoise: Noise
  private readonly detailNoise: Noise
  private readonly riverNoise: Noise
  private readonly temperatureNoise: Noise
  private readonly humidityNoise: Noise
  private readonly varietyNoise: Noise
  private readonly scarNoise: Noise
  private readonly islandNoise: Noise
  private readonly cragNoise: Noise

  constructor (readonly seed: number) {
    let next = seed
    const noise = () => {
      next = int32(Math.imul(next ^ 0x9E_37_79_B9, 0x85_EB_CA_6B) + 0x1B_87_35_93)
      return new Noise(next)
    }
    this.continentNoise = noise()
    this.mountainNoise = noise()
    this.ridgeNoise = noise()
    this.hillNoise = noise()
    this.detailNoise = noise()
    this.riverNoise = noise()
    this.temperatureNoise = noise()
    this.humidityNoise = noise()
    this.varietyNoise = noise()
    this.scarNoise = noise()
    this.islandNoise = noise()
    this.cragNoise = noise()
  }

  sample (x: number, z: number): ColumnSample {
    // The first spawn point is near the middle of the world, so make sure there is land there.
    const fromMiddle = Math.hypot(x, z)
    const homeBump = fromMiddle < 320 ? 0.7 * (1 - fromMiddle / 320) ** 2 : 0
    const continent = this.continentNoise.fbm2(x / 760, z / 760, 4) * 1.35 + 0.2 + homeBump
    const land = smoothstep(-0.1, 0.06, continent)
    const inland = smoothstep(0.04, 0.5, continent)

    const hills = this.hillNoise.fbm2(x / 150, z / 150, 4)
    const detail = this.detailNoise.fbm2(x / 38, z / 38, 2)
    const mountain = smoothstep(0.08, 0.5, this.mountainNoise.fbm2(x / 720, z / 720, 2) * 1.4) * inland
    const ridge = mountain > 0 ? (1 - Math.abs(this.ridgeNoise.fbm2(x / 260, z / 260, 3))) ** 2 : 0

    const baseTemperature = this.temperatureNoise.fbm2(x / 1050, z / 1050, 3) * 1.5 + detail * 0.02
    const humidity = clamp(this.humidityNoise.fbm2(x / 700, z / 700, 3) * 1.5 + detail * 0.02, -1, 1)
    const variety = this.varietyNoise.fbm2(x / 330, z / 330, 2) * 1.5
    const scar = this.scarNoise.fbm2(x / 520, z / 520, 2) * 1.5

    const oceanFloor = 46 + continent * 22 + hills * 5 + detail * 1.5
    let landHeight = 65 + inland * 7 + hills * (5 + 8 * inland) + detail * 1.6
    landHeight += mountain * (26 + 78 * ridge + hills * 12)
    // Sharp crags and gullies break up the high slopes.
    if (mountain > 0.3) {
      const crag = (1 - Math.abs(this.cragNoise.fbm2(x / 58, z / 58, 3) * 1.6)) ** 2
      landHeight += smoothstep(0.3, 0.8, mountain) * ridge * (crag * 30 - 9)
    }

    // Swamps sit right at the waterline, with pools between the trees.
    const temperate = 1 - smoothstep(0.3, 0.5, Math.abs(baseTemperature - 0.12))
    const swampy = smoothstep(0.2, 0.36, humidity) * temperate * (1 - smoothstep(0, 0.25, mountain)) * (1 - smoothstep(0.5, 0.8, inland))
    landHeight = lerp(landHeight, 62.4 + detail * 1.5 + hills * 0.8, swampy * 0.9)

    // Dry, hot land: dunes in the desert and stepped cliffs in the badlands.
    const dry = smoothstep(0.3, 0.42, baseTemperature) * (1 - smoothstep(-0.1, 0.04, humidity)) * (1 - mountain)
    const badlands = dry * smoothstep(0.1, 0.3, -variety)
    if (badlands > 0 && landHeight > 68) {
      const stepped = 68 + Math.floor((landHeight - 68) / 5) * 5 + smoothstep(0.75, 1, ((landHeight - 68) / 5) % 1) * 5
      landHeight = lerp(landHeight, 68 + (stepped - 68) * 1.6, badlands)
    }

    let height = lerp(oceanFloor, landHeight, land)

    // Islands far out at sea.
    let island = false
    if (continent < -0.28) {
      const lift = smoothstep(0.42, 0.62, this.islandNoise.fbm2(x / 210, z / 210, 2) * 1.5) * smoothstep(-0.28, -0.4, continent)
      if (lift > 0) {
        height = lerp(height, 66 + hills * 4 + detail, lift)
        island = lift > 0.6
      }
    }

    // Rivers wind through the lowlands and cut down to just below the waterline.
    let river = 0
    if (land > 0.4 && height < 118) {
      const bend = Math.abs(this.riverNoise.fbm2(x / 520, z / 520, 2) * 1.5)
      const width = 0.022 + 0.012 * (1 - mountain)
      river = (1 - smoothstep(width * 0.45, width * 1.7, bend)) * (1 - smoothstep(92, 118, height)) * smoothstep(0.4, 0.7, land)
      if (river > 0) height = lerp(height, Math.min(height, 56.5 + detail * 1.5), river)
    }

    const groundHeight = Math.max(2, Math.min(MAX_BUILD_Y - 40, Math.floor(height)))
    const temperature = clamp(baseTemperature - Math.max(0, groundHeight - 92) / 150, -1, 1)

    return {
      height: groundHeight,
      biome: this.pickBiome(groundHeight, land, river, island, temperature, humidity, mountain, variety, scar, swampy, badlands),
      temperature,
      humidity,
      mountain,
      variety,
    }
  }

  private pickBiome (
    height: number, land: number, river: number, island: boolean, temperature: number, humidity: number,
    mountain: number, variety: number, scar: number, swampy: number, badlands: number
  ) {
    const frozen = temperature < -0.4
    if (height < SEA_LEVEL) {
      if (swampy > 0.5 && land > 0.5) return temperature > 0.3 ? biome.mangroveSwamp : biome.swamp
      if (river > 0.35 && land > 0.6) return frozen ? biome.frozenRiver : biome.river
      if (frozen) return biome.frozenOcean
      if (temperature > 0.34) return biome.warmOcean
      return height < 44 ? biome.deepOcean : biome.ocean
    }
    if (island) return variety > 0 ? biome.mushroomFields : (temperature > 0.2 ? biome.jungle : biome.forest)
    if (river > 0.35 && height <= SEA_LEVEL + 1) return frozen ? biome.frozenRiver : biome.river
    if (height <= SEA_LEVEL + 3 && land < 0.93 && swampy < 0.4) {
      if (mountain > 0.25) return biome.stonyShore
      if (frozen) return biome.snowyBeach
      return temperature > 0.22 ? biome.palmBeach : biome.beach
    }

    // High ground: the biome follows the altitude.
    if (height >= 150) return temperature < 0.05 ? biome.jaggedPeaks : biome.stonyPeaks
    if (height >= 112) {
      if (temperature < -0.22) return humidity > 0 ? biome.grove : biome.snowySlopes
      if (temperature < 0.24) return variety < -0.3 ? biome.cherryGrove : biome.meadow
      return height >= 132 ? biome.stonyPeaks : (temperature > 0.42 ? biome.savanna : biome.windsweptHills)
    }
    if (mountain > 0.6 && height >= 96 && temperature < 0.3) return biome.windsweptHills

    // The Scar, an old battlefield.
    if (scar > 0.6 && mountain < 0.5) return biome.wasteland

    if (swampy > 0.5 && height <= SEA_LEVEL + 4) return temperature > 0.3 ? biome.mangroveSwamp : biome.swamp
    if (badlands > 0.5) return biome.badlands

    if (frozen) {
      if (variety > 0.45) return biome.iceSpikes
      return humidity < 0.02 ? biome.snowyPlains : biome.snowyTaiga
    }
    if (temperature < -0.15) {
      if (humidity < -0.22) return biome.plains
      return humidity < 0.2 ? biome.taiga : biome.oldGrowthTaiga
    }
    if (temperature < 0.15) {
      if (humidity < -0.2) return variety > 0.35 ? biome.sunflowerPlains : biome.plains
      if (humidity < 0.02) return variety > 0.4 ? biome.flowerForest : biome.forest
      return humidity < 0.2 ? biome.birchForest : biome.darkForest
    }
    if (temperature < 0.36) {
      if (humidity < -0.2) return biome.savanna
      if (humidity < 0.06) return variety > 0 ? biome.forest : biome.plains
      if (humidity < 0.22) return biome.forest
      return variety > 0.35 ? biome.bambooJungle : biome.jungle
    }
    if (humidity < 0) return biome.desert
    if (humidity < 0.2) return biome.savanna
    return variety > 0.35 ? biome.bambooJungle : biome.jungle
  }
}
