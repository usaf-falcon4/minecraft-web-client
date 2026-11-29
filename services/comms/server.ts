import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import express from 'express'
import type { Request, Response, NextFunction } from 'express'
import WebSocket, { WebSocketServer } from 'ws'
import { ApiError, Community } from './domain'
import { MediaRooms } from './media'
import type { MediaConfig } from './media'
import { Store } from './store'

export interface CommsConfig {
  dataFile: string, allowedOrigins: string[], media?: MediaConfig,
  guestLimit?: number, requestLimit?: number, authTimeoutMs?: number, heartbeatMs?: number, maxSockets?: number
}
interface Peer { ws: WebSocket, token?: string, userId?: string, alive: boolean, ip: string, authTimer: ReturnType<typeof setTimeout> }

class RateLimits {
  private readonly buckets = new Map<string, { count: number, expires: number }>()
  allow (key: string, maximum: number) {
    const now = Date.now()
    let bucket = this.buckets.get(key)
    if (!bucket || bucket.expires <= now) {
      if (this.buckets.size >= 10_000) {
        for (const [id, value] of this.buckets) if (value.expires <= now) this.buckets.delete(id)
        if (this.buckets.size >= 10_000) return false
      }
      bucket = { count: 0, expires: now + 60_000 }
      this.buckets.set(key, bucket)
    }
    return ++bucket.count <= maximum
  }
}

export async function createCommsServer (config: CommsConfig) {
  if (!config.allowedOrigins.length || config.allowedOrigins.some(origin => new URL(origin).origin !== origin || !/^https?:/.test(origin))) throw new Error('Configure explicit HTTP(S) browser origins without trailing slashes')
  const store = await Store.open(config.dataFile)
  const community = new Community(store)
  let media: MediaRooms
  try { media = new MediaRooms(community, config.media) } catch (error) { await store.close(); throw error }
  const app = express()
  const server = createServer(app)
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 1024, perMessageDeflate: false })
  const peers = new Set<Peer>()
  const rates = new RateLimits()
  let shuttingDown = false
  let broadcastScheduled = false
  let cleanupFailed = false
  const originAllowed = (origin: string | undefined) => !origin || config.allowedOrigins.includes(origin)
  const online = () => [...new Set([...peers].filter(p => p.userId && p.ws.readyState === WebSocket.OPEN).map(p => p.userId!))]
  const validPeer = (peer: Peer) => {
    if (!peer.token) return false
    try { community.authenticate(peer.token); return true } catch { peer.ws.close(4001, 'Session expired or revoked'); return false }
  }
  const send = (peer: Peer, value: unknown) => {
    if (peer.ws.readyState !== WebSocket.OPEN) return
    if (peer.ws.bufferedAmount > 256 * 1024) { peer.ws.terminate(); return }
    peer.ws.send(JSON.stringify(value))
  }
  const broadcastState = () => {
    if (broadcastScheduled || shuttingDown) return
    broadcastScheduled = true
    setImmediate(() => {
      broadcastScheduled = false
      if (shuttingDown) return
      const present = online()
      for (const peer of peers) if (validPeer(peer)) send(peer, { type: 'state', state: community.view(peer.userId!, present) })
    })
  }
  const flushMedia = async () => {
    try { await media.flushRetired(); cleanupFailed = false } catch (error) { cleanupFailed = true; throw error }
  }

  app.disable('x-powered-by')
  app.use((req, res, next) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Vary', 'Origin')
    if (!originAllowed(req.headers.origin)) { res.status(403).json({ error: 'Origin denied' }); return }
    if (req.headers.origin) res.setHeader('Access-Control-Allow-Origin', req.headers.origin)
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type')
    if (req.method === 'OPTIONS') { res.sendStatus(204); return }
    if (!rates.allow('http:' + req.socket.remoteAddress, 600)) { res.status(429).json({ error: 'Request rate exceeded' }); return }
    next()
  })
  app.get('/health', (_req, res) => res.json({ ok: true, service: 'comms', mediaConfigured: media.configured, retirementPending: store.read().retiredRooms.length, mediaCleanupFailed: cleanupFailed }))
  app.use(express.json({ limit: '16kb', strict: true }))
  const handle = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => { void fn(req, res).catch(next) }
  const body = (req: Request): Record<string, unknown> => {
    if (req.body === undefined) return {}
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) throw new ApiError(400, 'Expected a JSON object')
    return req.body
  }
  const guest = (action: 'guest' | 'resume') => handle(async (req, res) => {
    if (!rates.allow('guest:' + req.socket.remoteAddress, config.guestLimit ?? 10)) throw new ApiError(429, 'Guest creation/recovery rate exceeded')
    const result = await community.execute(null, action, body(req))
    broadcastState()
    try { await flushMedia() } catch (error) {
      // Recovery still returns the replacement credential; a cleanup outage must not strand the caller.
      res.status(200).json({ ...result, mediaRetirementPending: true })
      return
    }
    res.status(action === 'guest' ? 201 : 200).json(result)
  })
  app.post('/v1/guests', guest('guest'))
  app.post('/v1/sessions', guest('resume'))
  app.use('/v1', (req, res, next) => {
    try {
      const match = /^Bearer ([\w-]{43})$/.exec(req.headers.authorization ?? '')
      if (!match) throw new ApiError(401, 'Session required')
      const user = community.authenticate(match[1])
      if (!rates.allow('user:' + user.id, config.requestLimit ?? 120)) throw new ApiError(429, 'Session request rate exceeded')
      res.locals.token = match[1]
      res.locals.userId = user.id
      next()
    } catch (error) { next(error) }
  })
  app.get('/v1/state', (req, res) => res.json(community.view(res.locals.userId, online())))
  app.get('/v1/channels/:channelId/messages', (req, res, next) => {
    try {
      res.json({ messages: community.history(res.locals.userId, req.params.channelId, req.query.before === undefined ? undefined : Number(req.query.before), req.query.limit === undefined ? undefined : Number(req.query.limit)) })
    } catch (error) { next(error) }
  })
  const command = (action: string, params: (req: Request) => Record<string, unknown> = req => req.params) => handle(async (req, res) => {
    const payload = { ...body(req), ...params(req) }
    const result = await community.execute(res.locals.userId, action, payload, res.locals.token)
    if (action === 'message.send') {
      for (const peer of peers) if (validPeer(peer) && community.canRead(peer.userId!, result.channelId)) send(peer, { type: 'message', message: result })
    } else { broadcastState() }
    try { await flushMedia() } catch {
      res.status(503).json({ error: 'Change committed; media retirement pending. Existing old streams may continue until LiveKit is reachable.', committed: true, result })
      return
    }
    res.json(result)
  })
  app.delete('/v1/session', command('session.revoke'))
  app.post('/v1/teams', command('team.create'))
  app.patch('/v1/teams/:teamId', command('team.update'))
  app.delete('/v1/teams/:teamId', command('team.delete'))
  app.post('/v1/teams/:teamId/join', command('team.join'))
  app.post('/v1/teams/:teamId/leave', command('team.leave'))
  app.post('/v1/teams/:teamId/invitations', command('team.invite'))
  app.post('/v1/teams/:teamId/requests/:userId', command('team.request'))
  app.post('/v1/teams/:teamId/members/:userId', command('team.member'))
  app.post('/v1/teams/:teamId/channels', command('channel.create'))
  app.patch('/v1/channels/:channelId', command('channel.update'))
  app.delete('/v1/channels/:channelId', command('channel.delete'))
  app.post('/v1/teams/:teamId/bases', command('base.create'))
  app.patch('/v1/teams/:teamId/bases/:baseId', command('base.update'))
  app.delete('/v1/teams/:teamId/bases/:baseId', command('base.delete'))
  app.post('/v1/channels/:channelId/messages', command('message.send'))
  app.post('/v1/channels/:channelId/media', handle(async (req, res) => res.json(await media.credentials(res.locals.token, req.params.channelId))))
  app.use((_req, res) => res.status(404).json({ error: 'Route not found' }))
  app.use((error: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = error instanceof ApiError ? error.status : error.type === 'entity.too.large' ? 413 : error instanceof SyntaxError ? 400 : 500
    res.status(status).json({ error: status === 500 ? 'Request failed; state was not committed' : status === 413 ? 'Request body too large' : error.message })
  })

  server.on('upgrade', (req, socket, head) => {
    const ip = req.socket.remoteAddress ?? 'unknown'
    if (shuttingDown || req.url !== '/v1/events' || !originAllowed(req.headers.origin) || peers.size >= (config.maxSockets ?? 128) || [...peers].filter(p => p.ip === ip).length >= 16 || !rates.allow('upgrade:' + ip, 30)) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
      return
    }
    sockets.handleUpgrade(req, socket, head, ws => {
      const peer: Peer = { ws, alive: true, ip, authTimer: setTimeout(() => ws.close(4001, 'Authentication required'), config.authTimeoutMs ?? 5000) }
      peers.add(peer)
      ws.on('error', () => ws.terminate())
      ws.on('pong', () => { peer.alive = true })
      ws.on('message', (bytes, binary) => {
        try {
          if (binary || !rates.allow('frame:' + ip, 120)) throw new ApiError(400, 'Invalid or excessive frames')
          const frame = JSON.parse((Array.isArray(bytes) ? Buffer.concat(bytes) : Buffer.from(bytes as ArrayBuffer)).toString('utf8'))
          if (peer.token || !frame || frame.type !== 'authenticate') throw new ApiError(400, 'Expected authentication frame')
          const user = community.authenticate(frame.token)
          if ([...peers].filter(p => p.userId === user.id).length >= 4) throw new ApiError(429, 'Too many connections for this identity')
          peer.token = frame.token
          peer.userId = user.id
          clearTimeout(peer.authTimer)
          send(peer, { type: 'ready', state: community.view(user.id, online()) })
          broadcastState()
        } catch { ws.close(4001, 'Invalid authentication or protocol') }
      })
      ws.on('close', () => {
        clearTimeout(peer.authTimer)
        peers.delete(peer)
        broadcastState()
      })
    })
  })
  server.requestTimeout = 15_000
  server.headersTimeout = 10_000
  server.maxConnections = 256
  const heartbeat = setInterval(() => {
    for (const peer of peers) {
      if (!peer.alive) { peer.ws.terminate(); continue }
      if (peer.token && !validPeer(peer)) continue
      peer.alive = false
      peer.ws.ping()
    }
  }, config.heartbeatMs ?? 30_000)
  heartbeat.unref()
  const cleanup = setInterval(() => { void flushMedia().catch(() => {}) }, 5000)
  cleanup.unref()
  void flushMedia().catch(() => {})
  let closePromise: Promise<void> | undefined
  return {
    server,
    async listen (port = 8090, host = '127.0.0.1') {
      await new Promise<void>((resolve, reject) => {
        server.once('error', reject)
        server.listen(port, host, () => { server.removeListener('error', reject); resolve() })
      })
      const address = server.address() as AddressInfo
      return `http://${host.includes(':') ? `[${host}]` : host}:${address.port}`
    },
    async close () {
      if (closePromise) return closePromise
      closePromise = (async () => {
        shuttingDown = true
        clearInterval(heartbeat)
        clearInterval(cleanup)
        for (const peer of peers) { clearTimeout(peer.authTimer); peer.ws.terminate() }
        await new Promise<void>(resolve => { sockets.close(() => resolve()) })
        if (server.listening) await new Promise<void>((resolve, reject) => { server.close(error => (error ? reject(error) : resolve())); server.closeIdleConnections() })
        await media.flushRetired().catch(() => {})
        await store.close()
      })()
      return closePromise
    }
  }
}
