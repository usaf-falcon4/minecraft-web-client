import { createHmac } from 'node:crypto'
import { ApiError, Community, digest } from './domain'
import { roomName } from './store'

export interface MediaConfig { url: string, apiKey: string, apiSecret: string }
export const mediaPolicy = {
  audio: { codec: 'opus', channels: 1, maxBitrate: 24_000, dtx: true, priority: 'high' },
  video: { adaptiveStream: true, dynacast: true, maxVisibleTiles: 4, maxWidth: 640, maxHeight: 360, maxFrameRate: 15, maxBitrate: 400_000 },
  fallback: 'audio-only', recovery: 'gradual', clientEnforcementRequired: true
} as const

export class MediaRooms {
  private flushing: Promise<void> | undefined
  private readonly apiUrl: string | undefined
  constructor (private readonly community: Community, private readonly config?: MediaConfig) {
    if (config) {
      const url = new URL(config.url)
      if (!['ws:', 'wss:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || (url.pathname !== '/' && url.pathname !== '')) throw new Error('LIVEKIT_URL must be a ws/wss origin')
      if (!config.apiKey || config.apiSecret.length < 32) throw new Error('LiveKit requires an API key and secret of at least 32 characters')
      url.protocol = url.protocol === 'wss:' ? 'https:' : 'http:'
      this.apiUrl = url.origin
    }
  }

  get configured () { return !!this.config }

  private sign (claims: Record<string, unknown>) {
    const now = Math.floor(Date.now() / 1000)
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
    const payload = Buffer.from(JSON.stringify({ iss: this.config!.apiKey, iat: now, nbf: now - 5, exp: now + 120, ...claims })).toString('base64url')
    const signature = createHmac('sha256', this.config!.apiSecret).update(`${header}.${payload}`).digest('base64url')
    return `${header}.${payload}.${signature}`
  }

  async credentials (token: string, channelId: string) {
    const snapshot = this.community.store.read()
    const user = this.community.authenticate(token, snapshot)
    if (!this.community.canRead(user.id, channelId, snapshot)) throw new ApiError(403, 'Permission denied')
    if (!this.config) throw new ApiError(503, 'LiveKit is not configured')
    const current = await this.community.store.transact(s => {
      const user = Object.values(s.users).find(u => u.tokenHash === digest(token) && u.expiresAt > Date.now())
      const channel = Object.hasOwn(s.channels, channelId) ? s.channels[channelId] : undefined
      if (!user) throw new ApiError(401, 'Invalid or expired session')
      if (!channel || (channel.teamId && !Object.hasOwn(s.teams[channel.teamId].members, user.id))) throw new ApiError(403, 'Permission denied')
      const prefix = `${s.instanceId}_${channel.id}_`
      if (s.retiredRooms.some(room => room.startsWith(prefix)) || s.removedParticipants?.some(p => p.room.startsWith(prefix) && p.identity === user.id)) throw new ApiError(503, 'Media retirement pending')
      channel.mediaIssued = true
      return { user, room: roomName(s, channel) }
    })
    return {
      url: this.config.url, room: current.room, identity: current.user.id, expiresAt: Date.now() + 120_000,
      token: this.sign({ sub: current.user.id, name: current.user.name, metadata: JSON.stringify({ verified: false }), video: { roomJoin: true, room: current.room, canPublish: true, canSubscribe: true, canPublishData: false, canPublishSources: ['microphone', 'camera'] } }),
      policy: mediaPolicy
    }
  }

  async flushRetired (): Promise<void> {
    do {
      this.flushing ??= this.drain().finally(() => { this.flushing = undefined })
      // A command can enqueue cleanup while another drain is finishing.
      // eslint-disable-next-line no-await-in-loop
      await this.flushing
    } while (this.community.store.read().retiredRooms.length || this.community.store.read().removedParticipants?.length)
  }

  private async drain (): Promise<void> {
    const state = this.community.store.read()
    const tasks = [...state.retiredRooms.map(room => ({ room, identity: undefined as string | undefined })), ...(state.removedParticipants ?? [])]
    if (!tasks.length) return
    if (!this.config) throw new ApiError(503, 'Media retirement pending: LiveKit is not configured')
    let failed = false
    for (const { room, identity } of tasks) {
      try {
        // eslint-disable-next-line no-await-in-loop
        const response = await fetch(`${this.apiUrl}/twirp/livekit.RoomService/${identity ? 'RemoveParticipant' : 'DeleteRoom'}`, {
          method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.sign({ video: identity ? { roomAdmin: true, room } : { roomCreate: true } })}` },
          body: JSON.stringify({ room, ...(identity ? { identity } : {}) }), signal: AbortSignal.timeout(5000), redirect: 'error'
        })
        // eslint-disable-next-line no-await-in-loop
        if (response.ok) { await response.body?.cancel() } else {
          // eslint-disable-next-line no-await-in-loop
          const error = await response.json().catch(() => ({})) as { code?: string }
          if (!(response.status === 404 && error.code === 'not_found')) throw new Error('Media cleanup failed')
        }
        // eslint-disable-next-line no-await-in-loop
        await this.community.store.transact(s => {
          if (identity) s.removedParticipants = s.removedParticipants?.filter(p => p.room !== room || p.identity !== identity)
          else s.retiredRooms = s.retiredRooms.filter(old => old !== room)
        })
      } catch { failed = true }
    }
    if (failed) throw new ApiError(503, 'Media retirement pending; existing old media may continue until LiveKit is reachable')
  }
}
