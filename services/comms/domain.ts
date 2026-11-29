import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { Store, roomName, trimHistory } from './store'
import type { Base, Channel, JoinPolicy, ReadonlyState, State, Team, User } from './store'

export class ApiError extends Error {
  constructor (public status: number, message: string) { super(message); this.name = 'ApiError' }
}
export const digest = (token: string) => createHash('sha256').update(token).digest('hex')
const secret = () => randomBytes(32).toString('base64url')
const publicUser = (user: User) => ({ id: user.id, name: user.name, verified: false as const })
const get = <T>(record: Record<string, T>, id: unknown): T | undefined => (typeof id === 'string' && Object.hasOwn(record, id) ? record[id] : undefined)
const deny = () => { throw new ApiError(403, 'Permission denied') }
const limit = (condition: boolean) => { if (condition) throw new ApiError(409, 'Collection capacity reached') }
// Cleanup-set marker: a retirement could not be recorded because its bounded queue is full.
export const CLEANUP_OVERFLOW = 'overflow'
const CLEANUP_QUEUE_LIMIT = 1000
// True while either bounded cleanup queue is at capacity, so a further retirement may be unrecorded.
export const cleanupQueueFull = (state: ReadonlyState) => state.retiredRooms.length >= CLEANUP_QUEUE_LIMIT || (state.removedParticipants?.length ?? 0) >= CLEANUP_QUEUE_LIMIT
const has = (value: object, key: string) => Object.hasOwn(value, key)

function text (value: unknown, label: string, max: number, empty = false): string {
  if (typeof value !== 'string' || value.length > max || (!empty && !value.trim()) || [...value].some(c => c.codePointAt(0)! < 32 || c.codePointAt(0) === 127)) throw new ApiError(400, `Invalid ${label}`)
  return value.trim()
}
function name (value: unknown, label: string, max = 32) {
  if (typeof value !== 'string' || /[\p{Cf}\p{Zl}\p{Zp}]/u.test(value)) throw new ApiError(400, `Invalid ${label}`)
  return text(value.normalize('NFKC'), label, max)
}
const nameKey = (value: string) => value.normalize('NFKC').toLowerCase()

function pruneUsers (s: State, now: number) {
  const removable = new Set(Object.values(s.users).filter(u => (!u.tokenHash || u.expiresAt <= now) && !Object.values(s.teams).some(t => has(t.members, u.id))).map(u => u.id))
  for (const id of removable) delete s.users[id]
  for (const team of Object.values(s.teams)) {
    team.invitations = team.invitations.filter(id => !removable.has(id))
    team.requests = team.requests.filter(id => !removable.has(id))
    team.banned = team.banned.filter(id => !removable.has(id))
  }
  for (const channel of Object.values(s.channels)) channel.messages = channel.messages.filter(m => !removable.has(m.userId))
}
function policy (value: unknown): JoinPolicy {
  if (value !== 'open' && value !== 'request' && value !== 'invite') throw new ApiError(400, 'Invalid join policy')
  return value
}
function access (state: State, userId: string, channelId: unknown): Channel
function access (state: ReadonlyState, userId: string, channelId: unknown): ReadonlyState['channels'][string]
function access (state: ReadonlyState, userId: string, channelId: unknown) {
  const channel = get(state.channels, channelId)
  if (!channel || (channel.teamId && !has(state.teams[channel.teamId].members, userId))) return deny()
  return channel
}
function teamAccess (state: State, userId: string, teamId: unknown, manager = false): Team {
  const team = get(state.teams, teamId)
  if (!team || !has(team.members, userId) || (manager && team.members[userId] === 'member')) return deny()
  return team
}
interface RetirementOptions { actor?: User, now?: number, cleanup?: Set<string> }
const ROTATION_BUDGET = 10
// Only channels with issued media credentials need a new generation: a cached token can only
// reach a room that was issued. Authorization itself is enforced by membership, not by rotation.
// The per-actor budget never rejects an authorization change; over budget, rotations merge into
// the pending batch (one retiredRooms entry per room) instead.
function retire (state: State, channels: Channel[], { actor, now = Date.now(), cleanup }: RetirementOptions = {}) {
  const issued = channels.filter(c => c.mediaIssued)
  if (issued.length && actor) {
    const window = actor.rotationWindow && now - actor.rotationWindow.start < 60_000 ? actor.rotationWindow : { start: now, count: 0 }
    if (window.count < ROTATION_BUDGET) window.count++
    actor.rotationWindow = window
  }
  for (const channel of issued) {
    const room = roomName(state, channel)
    // Authorization always commits: a full queue reports the unrecorded room instead of rejecting.
    if (state.retiredRooms.includes(room)) {
      cleanup?.add(room)
    } else if (state.retiredRooms.length < CLEANUP_QUEUE_LIMIT) {
      state.retiredRooms.push(room)
      cleanup?.add(room)
    } else {
      cleanup?.add(CLEANUP_OVERFLOW)
    }
    channel.epoch = randomUUID()
    channel.mediaIssued = false
  }
}
function removeParticipant (state: State, channels: Channel[], identity: string, cleanup?: Set<string>) {
  state.removedParticipants ??= []
  for (const channel of channels.filter(c => c.mediaIssued)) {
    const room = roomName(state, channel)
    if (state.removedParticipants.some(p => p.room === room && p.identity === identity)) {
      cleanup?.add(room + ':' + identity)
    } else if (state.removedParticipants.length < CLEANUP_QUEUE_LIMIT) {
      state.removedParticipants.push({ room, identity })
      cleanup?.add(room + ':' + identity)
    } else {
      cleanup?.add(CLEANUP_OVERFLOW)
    }
  }
}
const teamChannels = (state: State, teamId: string) => Object.values(state.channels).filter(c => c.teamId === teamId)
const channelsFor = (state: State, userId: string) => Object.values(state.channels).filter(c => c.teamId === null || has(state.teams[c.teamId].members, userId))
// Lobby and open-team channels are public: leaving or resuming only removes the participant.
const isPublic = (state: State, channel: Channel) => channel.teamId === null || state.teams[channel.teamId].joinPolicy === 'open'
function deleteTeam (state: State, team: Team, options: RetirementOptions = {}) {
  const channels = teamChannels(state, team.id)
  retire(state, channels, options)
  for (const channel of channels) delete state.channels[channel.id]
  delete state.teams[team.id]
}

export class Community {
  private readonly now: () => number
  constructor (public readonly store: Store, options: { now?: () => number } = {}) { this.now = options.now ?? Date.now }

  // Local operator access only; never exposed as an HTTP command.
  async removeTeam (teamId: string) {
    await this.store.transact(s => {
      const team = get(s.teams, teamId)
      if (!team) throw new ApiError(404, 'Team not found')
      deleteTeam(s, team)
    })
  }

  authenticate (token: unknown, state = this.store.read()): User {
    if (typeof token !== 'string' || !/^[\w-]{43}$/.test(token)) throw new ApiError(401, 'Invalid or expired session')
    const hash = digest(token)
    const indexed = this.store.userForToken(hash)
    const user = indexed && state.users[indexed.id]
    if (!user || user.tokenHash !== hash || user.expiresAt <= this.now()) throw new ApiError(401, 'Invalid or expired session')
    return user
  }

  canRead (userId: string, channelId: string, state = this.store.read()): boolean {
    try { access(state, userId, channelId); return true } catch { return false }
  }

  view (userId: string, online: string[] = [], s = this.store.read()) {
    const self = get(s.users, userId)
    if (!self) throw new ApiError(401, 'Invalid session')
    const teams = Object.values(s.teams)
    return {
      self: publicUser(self), sequence: s.sequence,
      users: Object.values(s.users).map(u => ({ ...publicUser(u), online: online.includes(u.id) })),
      teams: teams.map(t => ({ id: t.id, name: t.name, description: t.description, joinPolicy: t.joinPolicy, memberCount: Object.keys(t.members).length })),
      myTeams: teams.filter(t => has(t.members, userId)).map(t => {
        const manager = t.members[userId] !== 'member'
        return {
          id: t.id, name: t.name, description: t.description, joinPolicy: t.joinPolicy, members: t.members,
          requests: manager ? t.requests : [], invitations: manager ? t.invitations : [], banned: manager ? t.banned : [],
          bases: t.bases.filter(b => b.access === 'members' || manager)
        }
      }),
      invitations: teams.filter(t => t.invitations.includes(userId)).map(t => t.id),
      channels: Object.values(s.channels).filter(c => c.teamId === null || has(s.teams[c.teamId].members, userId)).map(({ messages, ...channel }) => channel)
    }
  }

  history (userId: string, channelId: string, before = Number.MAX_SAFE_INTEGER, count = 50) {
    if (!Number.isSafeInteger(before) || before < 1 || !Number.isInteger(count) || count < 1 || count > 100) throw new ApiError(400, 'Invalid history pagination')
    return access(this.store.read(), userId, channelId).messages.filter(m => m.id < before).slice(-count)
  }

  async execute (actor: string | null, action: string, p: Record<string, unknown> = {}, { token: sessionToken, cleanup }: { token?: string, cleanup?: Set<string> } = {}): Promise<any> {
    return this.store.transact(s => {
      if (action === 'guest') {
        pruneUsers(s, this.now())
        const displayName = name(p.name, 'name')
        if (Object.values(s.users).some(u => nameKey(u.name) === nameKey(displayName))) throw new ApiError(409, 'Name already taken')
        limit(Object.keys(s.users).length >= 2000)
        const token = secret()
        const recoveryKey = secret()
        const user: User = { id: randomUUID(), name: displayName, tokenHash: digest(token), recoveryHash: digest(recoveryKey), expiresAt: this.now() + 30 * 86_400_000 }
        s.users[user.id] = user
        return { token, recoveryKey, expiresAt: user.expiresAt, user: publicUser(user) }
      }
      if (action === 'resume') {
        const user = get(s.users, p.userId)
        if (!user || typeof p.recoveryKey !== 'string' || p.recoveryKey.length !== 43 || !timingSafeEqual(Buffer.from(user.recoveryHash, 'hex'), Buffer.from(digest(p.recoveryKey), 'hex'))) throw new ApiError(401, 'Invalid recovery credentials')
        // The user keeps access to every channel they can still reach, so nothing is rotated here.
        removeParticipant(s, channelsFor(s, user.id).filter(c => isPublic(s, c)), user.id, cleanup)
        const token = secret()
        user.tokenHash = digest(token)
        user.expiresAt = this.now() + 30 * 86_400_000
        return { token, expiresAt: user.expiresAt, user: publicUser(user) }
      }
      const user = get(s.users, actor)
      if (!user?.tokenHash || user.expiresAt <= this.now() || (sessionToken !== undefined && user.tokenHash !== digest(sessionToken))) throw new ApiError(401, 'Invalid or expired session')
      const userId = user.id
      switch (action) {
        case 'session.revoke': {
          const channels = channelsFor(s, userId)
          removeParticipant(s, channels.filter(c => isPublic(s, c)), userId, cleanup)
          retire(s, channels.filter(c => !isPublic(s, c)), { actor: user, now: this.now(), cleanup })
          user.tokenHash = null
          return { revoked: true }
        }
        case 'team.create': {
          limit(Object.keys(s.teams).length >= 100 || Object.keys(s.channels).length >= 500)
          if (Object.values(s.teams).filter(t => t.members[userId] === 'owner').length >= 3) throw new ApiError(409, 'Team ownership quota reached')
          if (Object.values(s.channels).filter(c => c.createdBy === userId).length >= 20) throw new ApiError(409, 'Channel creation quota reached')
          const displayName = name(p.name, 'team name')
          if (Object.values(s.teams).some(t => nameKey(t.name) === nameKey(displayName))) throw new ApiError(409, 'Team name already taken')
          const team: Team = { id: randomUUID(), name: displayName, description: text(p.description ?? '', 'description', 500, true), joinPolicy: policy(p.joinPolicy ?? 'invite'), members: { [userId]: 'owner' }, invitations: [], requests: [], banned: [], bases: [] }
          s.teams[team.id] = team
          const channel: Channel = { id: randomUUID(), name: 'General', teamId: team.id, epoch: randomUUID(), mediaIssued: false, messages: [], createdBy: userId }
          s.channels[channel.id] = channel
          return { id: team.id, channelId: channel.id }
        }
        case 'team.update': {
          const team = teamAccess(s, userId, p.teamId, true)
          if (p.name !== undefined) {
            const displayName = name(p.name, 'team name')
            if (Object.values(s.teams).some(t => t.id !== team.id && nameKey(t.name) === nameKey(displayName))) throw new ApiError(409, 'Team name already taken')
            team.name = displayName
          }
          if (p.description !== undefined) team.description = text(p.description, 'description', 500, true)
          if (p.joinPolicy !== undefined) team.joinPolicy = policy(p.joinPolicy)
          return { id: team.id }
        }
        case 'team.join': {
          const team = get(s.teams, p.teamId)
          if (!team) return deny()
          if (team.banned.includes(userId)) throw new ApiError(403, 'You are banned from this team')
          if (has(team.members, userId)) return { joined: true }
          if (team.joinPolicy === 'open' || team.invitations.includes(userId)) {
            team.members[userId] = 'member'
            team.invitations = team.invitations.filter(id => id !== userId)
            team.requests = team.requests.filter(id => id !== userId)
            return { joined: true }
          }
          if (team.joinPolicy === 'invite') throw new ApiError(403, 'An invitation is required')
          if (!team.requests.includes(userId)) team.requests.push(userId)
          return { requested: true }
        }
        case 'team.uninvite': {
          const team = teamAccess(s, userId, p.teamId, true)
          team.invitations = team.invitations.filter(id => id !== p.userId)
          return { withdrawn: true }
        }
        case 'team.invite': {
          const team = teamAccess(s, userId, p.teamId, true)
          const target = get(s.users, p.userId)
          if (!target || team.banned.includes(target.id)) throw new ApiError(400, 'Invalid invitation target')
          if (!has(team.members, target.id) && !team.invitations.includes(target.id)) team.invitations.push(target.id)
          return { invited: true }
        }
        case 'team.request': {
          const team = teamAccess(s, userId, p.teamId, true)
          const target = text(p.userId, 'user ID', 100)
          if (typeof p.accept !== 'boolean' || !team.requests.includes(target)) throw new ApiError(400, 'Invalid join request')
          team.requests = team.requests.filter(id => id !== target)
          if (p.accept && !team.banned.includes(target)) team.members[target] = 'member'
          return { accepted: p.accept }
        }
        case 'team.leave': {
          const team = teamAccess(s, userId, p.teamId)
          if (team.members[userId] === 'owner') throw new ApiError(409, 'Owner must transfer ownership or delete the team before leaving')
          delete team.members[userId]
          removeParticipant(s, teamChannels(s, team.id), userId, cleanup)
          return { left: true }
        }
        case 'team.member': {
          const team = teamAccess(s, userId, p.teamId, true)
          const target = text(p.userId, 'user ID', 100)
          const role = get(team.members, target)
          const owner = team.members[userId] === 'owner'
          if (p.action === 'unban') {
            if (!owner) return deny()
            team.banned = team.banned.filter(id => id !== target)
            return { updated: true }
          }
          if (!role || role === 'owner' || target === userId || (!owner && role !== 'member')) return deny()
          if (p.action === 'promote' || p.action === 'demote' || p.action === 'transfer') {
            if (!owner) return deny()
            if (p.action === 'transfer' && Object.values(s.teams).filter(t => t.members[target] === 'owner').length >= 3) throw new ApiError(409, 'Team ownership quota reached')
            if (p.action === 'transfer') team.members[userId] = 'officer'
            team.members[target] = p.action === 'transfer' ? 'owner' : p.action === 'promote' ? 'officer' : 'member'
          } else if (p.action === 'kick' || p.action === 'ban') {
            delete team.members[target]
            team.invitations = team.invitations.filter(id => id !== target)
            team.requests = team.requests.filter(id => id !== target)
            if (p.action === 'ban' && !team.banned.includes(target)) team.banned.push(target)
            retire(s, teamChannels(s, team.id), { actor: user, now: this.now(), cleanup })
          } else { throw new ApiError(400, 'Invalid membership action') }
          return { updated: true }
        }
        case 'team.delete': {
          const team = teamAccess(s, userId, p.teamId, true)
          if (team.members[userId] !== 'owner') return deny()
          deleteTeam(s, team, { actor: user, now: this.now(), cleanup })
          return { deleted: true }
        }
        case 'channel.create': {
          const team = teamAccess(s, userId, p.teamId, true)
          limit(Object.keys(s.channels).length >= 500 || teamChannels(s, team.id).length >= 10)
          if (Object.values(s.channels).filter(c => c.createdBy === userId).length >= 20) throw new ApiError(409, 'Channel creation quota reached')
          const channel: Channel = { id: randomUUID(), name: name(p.name, 'channel name'), teamId: team.id, epoch: randomUUID(), mediaIssued: false, messages: [], createdBy: userId }
          s.channels[channel.id] = channel
          return { id: channel.id }
        }
        case 'channel.delete': case 'channel.update': {
          const channel = access(s, userId, p.channelId)
          if (!channel.teamId) return deny()
          teamAccess(s, userId, channel.teamId, true)
          if (action === 'channel.update') { channel.name = name(p.name, 'channel name') } else {
            if (teamChannels(s, channel.teamId).length === 1) throw new ApiError(409, 'A team needs at least one channel')
            retire(s, [channel], { actor: user, now: this.now(), cleanup })
            delete s.channels[channel.id]
          }
          return { updated: true }
        }
        case 'base.create': case 'base.update': case 'base.delete': {
          const team = teamAccess(s, userId, p.teamId, true)
          const existing = action === 'base.create' ? undefined : team.bases.find(b => b.id === p.baseId)
          if (action !== 'base.create' && !existing) throw new ApiError(404, 'Base not found')
          if (action === 'base.delete') { team.bases = team.bases.filter(b => b !== existing); return { deleted: true } }
          const base: Base = { ...existing, id: existing?.id ?? randomUUID(), label: name(p.label ?? existing?.label, 'base label', 64), x: (p.x ?? existing?.x) as number, y: (p.y ?? existing?.y) as number, z: (p.z ?? existing?.z) as number, dimension: text(p.dimension ?? existing?.dimension, 'dimension', 100), access: (p.access ?? existing?.access ?? 'members') as Base['access'] }
          if (![base.x, base.y, base.z].every(n => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= 30_000_000)) throw new ApiError(400, 'Invalid base coordinate')
          if (!/^[a-z\d_]+:[a-z\d_/.-]+$/.test(base.dimension) || !['members', 'officers'].includes(base.access)) throw new ApiError(400, 'Invalid base access or dimension')
          if (existing) { Object.assign(existing, base) } else { limit(team.bases.length >= 50); team.bases.push(base) }
          return { id: base.id }
        }
        case 'message.send': {
          const channel = access(s, userId, p.channelId)
          const body = text(p.text, 'message text', 2000)
          const clientId = text(p.clientId, 'client message ID', 100)
          const previous = channel.messages.find(m => m.userId === userId && m.clientId === clientId)
          if (previous) {
            if (previous.text !== body) throw new ApiError(409, 'Client message ID already used for different text')
            return { ...previous, duplicate: true }
          }
          const window = user.messageWindow && this.now() - user.messageWindow.start < 60_000 ? user.messageWindow : { start: this.now(), count: 0 }
          const bytes = Buffer.byteLength(body)
          if (window.count + bytes > 64_000) throw new ApiError(429, 'Message byte quota reached')
          window.count += bytes
          user.messageWindow = window
          const message = { id: ++s.sequence, channelId: channel.id, userId, text: body, clientId, createdAt: this.now() }
          channel.messages.push(message)
          if (channel.messages.length > 200) channel.messages.shift()
          trimHistory(channel)
          return message
        }
        default: throw new ApiError(404, 'Unknown command')
      }
    })
  }
}
