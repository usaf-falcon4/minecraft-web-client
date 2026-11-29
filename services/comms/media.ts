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
    this.community.authenticate(token)
    if (!this.community.canRead(this.community.authenticate(token).id, channelId)) throw new ApiError(403, 'Permission denied')
    if (!this.config) throw new ApiError(503, 'LiveKit is not configured')
    await this.flushRetired()
    const current = await this.community.store.transact(s => {
      const user = Object.values(s.users).find(u => u.tokenHash === digest(token) && u.expiresAt > Date.now())
      const channel = Object.hasOwn(s.channels, channelId) ? s.channels[channelId] : undefined
      if (!user) throw new ApiError(401, 'Invalid or expired session')
      if (!channel || (channel.teamId && !Object.hasOwn(s.teams[channel.teamId].members, user.id))) throw new ApiError(403, 'Permission denied')
      if (s.retiredRooms.length) throw new ApiError(503, 'Media retirement pending')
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
    if (this.flushing) return this.flushing
    this.flushing = this.drain().finally(() => { this.flushing = undefined })
    return this.flushing
  }

  private async drain (): Promise<void> {
    const room = this.community.store.read().retiredRooms[0]
    if (!room) return
    if (!this.config) throw new ApiError(503, 'Media retirement pending: LiveKit is not configured')
    try {
      const response = await fetch(`${this.apiUrl}/twirp/livekit.RoomService/DeleteRoom`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.sign({ video: { roomCreate: true } })}` },
        body: JSON.stringify({ room }), signal: AbortSignal.timeout(5000), redirect: 'error'
      })
      if (response.ok) { await response.body?.cancel() } else {
        const error = await response.json().catch(() => ({})) as { code?: string }
        if (!(response.status === 404 && error.code === 'not_found')) throw new Error('Room deletion failed')
      }
      await this.community.store.transact(s => { s.retiredRooms = s.retiredRooms.filter(old => old !== room) })
    } catch { throw new ApiError(503, 'Media retirement pending; existing old media may continue until LiveKit is reachable') }
    await this.drain()
  }
}
