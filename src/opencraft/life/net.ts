// Telling players what creatures are doing: the few network messages the life system sends,
// written once here because their shape changes between Minecraft versions.

import { signalForParticles, signalForSound, type Signals } from '../signals'

export interface Watcher {
  writePacket (name: string, data: unknown): void
}

type MetadataKind = 'byte' | 'int' | 'boolean'

const OLD_TYPE_NUMBERS: Record<MetadataKind, number> = { byte: 0, int: 1, boolean: 7 }
const NAMES: Record<MetadataKind, string[]> = {
  byte: ['byte'],
  int: ['int', 'varint'],
  boolean: ['boolean'],
}

const findMappings = (node: unknown): Record<string, string> | undefined => {
  if (!Array.isArray(node)) {
    if (node && typeof node === 'object') {
      for (const value of Object.values(node)) {
        const found = findMappings(value)
        if (found) return found
      }
    }
    return undefined
  }
  if (node[0] === 'mapper' && node[1]?.mappings) return node[1].mappings
  for (const value of node) {
    const found = findMappings(value)
    if (found) return found
  }
  return undefined
}

export class Net {
  private readonly typeIds = new Map<MetadataKind, number | string>()
  /** Whole-number steps per block in a movement message. */
  private readonly deltaScale: number
  private readonly modernHurt: boolean

  constructor (private readonly serv: any, private readonly signals?: Signals) {
    const { types } = serv.mcData.protocol
    const mappings = findMappings(types.entityMetadataEntry ?? types.entityMetadata)
    for (const kind of ['byte', 'int', 'boolean'] as const) {
      if (mappings) {
        const name = NAMES[kind].find(candidate => Object.values(mappings).includes(candidate))
        if (name) this.typeIds.set(kind, name)
      } else {
        this.typeIds.set(kind, OLD_TYPE_NUMBERS[kind])
      }
    }
    this.deltaScale = serv.supportFeature('fixedPointDelta128') ? 4096 : 32
    const play = serv.mcData.protocol.play.toClient.types
    this.modernHurt = Boolean(play.packet_damage_event)
  }

  metadata (key: number, kind: MetadataKind, value: unknown) {
    const type = this.typeIds.get(kind)
    return type === undefined ? undefined : { key, type, value }
  }

  static angle (degrees: number) {
    const turned = Math.floor((((degrees % 360) + 360) % 360) * 256 / 360)
    return turned > 127 ? turned - 256 : turned
  }

  /**
   * Moves a creature on the players' screens. `sent` is where they last saw it; it is updated to match.
   * Small steps go as a difference, big ones as a jump.
   */
  move (watchers: Watcher[], id: number, sent: { x: number, y: number, z: number }, x: number, y: number, z: number, yaw: number, onGround: boolean) {
    if (watchers.length === 0) return
    const scale = this.deltaScale
    const dX = Math.round((x - sent.x) * scale)
    const dY = Math.round((y - sent.y) * scale)
    const dZ = Math.round((z - sent.z) * scale)
    const limit = scale === 4096 ? 32_000 : 120
    const angle = Net.angle(yaw)
    if (Math.abs(dX) > limit || Math.abs(dY) > limit || Math.abs(dZ) > limit) {
      const packet = { entityId: id, x, y, z, yaw: angle, pitch: 0, onGround }
      for (const watcher of watchers) watcher.writePacket('entity_teleport', packet)
      sent.x = x
      sent.y = y
      sent.z = z
    } else {
      const packet = { entityId: id, dX, dY, dZ, yaw: angle, pitch: 0, onGround }
      for (const watcher of watchers) watcher.writePacket('entity_move_look', packet)
      // Remember exactly what the whole-number steps added up to, so rounding never drifts.
      sent.x += dX / scale
      sent.y += dY / scale
      sent.z += dZ / scale
    }
    const head = { entityId: id, headYaw: angle }
    for (const watcher of watchers) watcher.writePacket('entity_head_rotation', head)
  }

  hurt (watchers: Watcher[], id: number) {
    for (const watcher of watchers) {
      if (this.modernHurt) {
        watcher.writePacket('damage_event', { entityId: id, sourceTypeId: 0, sourceCauseId: 0, sourceDirectId: 0 })
        watcher.writePacket('hurt_animation', { entityId: id, yaw: 0 })
      } else {
        watcher.writePacket('entity_status', { entityId: id, entityStatus: 2 })
      }
    }
  }

  status (watchers: Watcher[], id: number, entityStatus: number) {
    for (const watcher of watchers) watcher.writePacket('entity_status', { entityId: id, entityStatus })
  }

  swing (watchers: Watcher[], id: number) {
    for (const watcher of watchers) watcher.writePacket('animation', { entityId: id, animation: 0 })
  }

  /** Sets or clears the "on fire" look. */
  burning (watchers: Watcher[], id: number, onFire: boolean) {
    const flags = this.metadata(0, 'byte', onFire ? 1 : 0)
    if (!flags) return
    for (const watcher of watchers) watcher.writePacket('entity_metadata', { entityId: id, metadata: [flags] })
  }

  /** Shows a player their own breath bar. */
  air (player: Watcher, id: number, air: number) {
    const entry = this.metadata(1, 'int', Math.max(0, Math.round(air)))
    if (entry) player.writePacket('entity_metadata', { entityId: id, metadata: [entry] })
  }

  particles (name: string, x: number, y: number, z: number, count: number, spread = 0.3) {
    const signal = signalForParticles(name, x, y, z)
    if (signal) this.signals?.emit(signal)
    const particle = this.serv.mcData.particlesByName?.[name]
    if (!particle) return
    const packet = {
      particleId: particle.id,
      longDistance: false,
      x,
      y,
      z,
      offsetX: spread,
      offsetY: spread,
      offsetZ: spread,
      particleData: 0,
      velocityOffset: 0,
      particles: count,
      amount: count,
      data: [],
      particle: { type: name, data: null },
    }
    for (const player of this.serv.players) {
      if (Math.abs(player.position.x - x) < 48 && Math.abs(player.position.z - z) < 48) player.writePacket('world_particles', packet)
    }
  }

  sound (name: string, x: number, y: number, z: number, volume = 1, pitch = 1) {
    const signal = signalForSound(name, x, y, z, volume, pitch)
    if (signal) this.signals?.emit(signal)
    const modern = this.serv.supportFeature('removedNamedSoundEffectPacket')
    const packet = {
      soundName: name,
      soundId: 0,
      soundEvent: { resource: name, range: undefined },
      soundCategory: 0,
      x: Math.round(x * 8),
      y: Math.round(y * 8),
      z: Math.round(z * 8),
      volume,
      pitch,
      seed: 0,
    }
    for (const player of this.serv.players) {
      if (Math.abs(player.position.x - x) < 32 && Math.abs(player.position.z - z) < 32) player.writePacket(modern ? 'sound_effect' : 'named_sound_effect', packet)
    }
  }
}
