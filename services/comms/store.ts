import { randomUUID } from 'node:crypto'
import { mkdir, open, readFile, rename, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

export type Role = 'owner' | 'officer' | 'member'
export type JoinPolicy = 'open' | 'request' | 'invite'
export interface Window { start: number, count: number }
export interface User { id: string, name: string, tokenHash: string | null, recoveryHash: string, expiresAt: number, messageWindow?: Window, rotationWindow?: Window }
export interface Base { id: string, label: string, x: number, y: number, z: number, dimension: string, access: 'members' | 'officers' }
export interface Team {
  id: string, name: string, description: string, joinPolicy: JoinPolicy,
  members: Record<string, Role>, invitations: string[], requests: string[], banned: string[], bases: Base[]
}
export interface Message { id: number, channelId: string, userId: string, text: string, clientId: string, createdAt: number }
export interface Channel { id: string, name: string, teamId: string | null, epoch: string, mediaIssued: boolean, messages: Message[], createdBy?: string }
export interface State {
  version: 1, instanceId: string, sequence: number,
  users: Record<string, User>, teams: Record<string, Team>, channels: Record<string, Channel>, retiredRooms: string[],
  removedParticipants?: Array<{ room: string, identity: string }>
}
export type ReadonlyState = { readonly [K in keyof State]: DeepReadonly<State[K]> }
type DeepReadonly<T> = T extends object ? { readonly [K in keyof T]: DeepReadonly<T[K]> } : T

export const roomName = (state: ReadonlyState, channel: DeepReadonly<Channel>) => `${state.instanceId}_${channel.id}_${channel.epoch}`
export function trimHistory (channel: Channel) {
  let bytes = Buffer.byteLength(JSON.stringify(channel.messages))
  while (bytes > 16 * 1024) {
    const removed = channel.messages.shift()
    bytes -= Buffer.byteLength(JSON.stringify(removed)) + (channel.messages.length ? 1 : 0)
  }
}
const maxBytes = 16 * 1024 * 1024
export class CapacityError extends Error {
  readonly status = 507
  constructor (message: string) { super(message); this.name = 'CapacityError' }
}
function freeze (value: any): void {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return
  Object.freeze(value)
  for (const child of Object.values(value)) freeze(child)
}
const isRecord = (value: unknown): value is Record<string, any> => !!value && typeof value === 'object' && !Array.isArray(value)
const safeName = (value: unknown, max = 32): value is string => typeof value === 'string' && value.trim().length > 0 && value.length <= max && ![...value].some(c => c.codePointAt(0)! < 32 || c.codePointAt(0) === 127)
const uuid = (value: unknown) => typeof value === 'string' && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(value)
const hash = (value: unknown) => typeof value === 'string' && /^[\da-f]{64}$/.test(value)

function validate (s: unknown): asserts s is State {
  const invalid = () => { throw new Error('Invalid communications state or unsupported version') }
  if (!isRecord(s) || s.version !== 1 || !uuid(s.instanceId) || !Number.isSafeInteger(s.sequence) || s.sequence < 0 ||
    !isRecord(s.users) || !isRecord(s.teams) || !isRecord(s.channels) || !Array.isArray(s.retiredRooms)) return invalid()
  if (Object.keys(s.users).length > 2000 || Object.keys(s.teams).length > 100 || Object.keys(s.channels).length > 500 || s.retiredRooms.length > 1000) return invalid()
  for (const [id, u] of Object.entries(s.users)) {
    if (!isRecord(u) || !uuid(id) || u.id !== id || !safeName(u.name) || !(u.tokenHash === null || hash(u.tokenHash)) || !hash(u.recoveryHash) || !Number.isFinite(u.expiresAt)) return invalid()
    for (const window of [u.messageWindow, u.rotationWindow]) if (window !== undefined && (!isRecord(window) || !Number.isFinite(window.start) || !Number.isSafeInteger(window.count) || window.count < 0)) return invalid()
  }
  const knownUsers = (ids: unknown) => Array.isArray(ids) && ids.length <= 2000 && ids.every(id => typeof id === 'string' && Object.hasOwn(s.users, id)) && new Set(ids).size === ids.length
  for (const [id, t] of Object.entries(s.teams)) {
    if (!isRecord(t) || !uuid(id) || t.id !== id || !safeName(t.name) || typeof t.description !== 'string' || t.description.length > 500 ||
      !['open', 'request', 'invite'].includes(t.joinPolicy) || !isRecord(t.members) || !knownUsers(Object.keys(t.members)) ||
      Object.values(t.members).filter(role => role === 'owner').length !== 1 || Object.values(t.members).some(role => !['owner', 'officer', 'member'].includes(role as string)) ||
      !knownUsers(t.invitations) || !knownUsers(t.requests) || !knownUsers(t.banned) || !Array.isArray(t.bases) || t.bases.length > 50) return invalid()
    for (const b of t.bases) {
      if (!isRecord(b) || !uuid(b.id) || !safeName(b.label, 64) || !['members', 'officers'].includes(b.access) ||
        ![b.x, b.y, b.z].every(n => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= 30_000_000) ||
        typeof b.dimension !== 'string' || b.dimension.length > 100 || !/^[a-z\d_]+:[a-z\d_/.-]+$/.test(b.dimension)) return invalid()
    }
  }
  if (!Object.hasOwn(s.channels, 'lobby') || s.channels.lobby.teamId !== null) return invalid()
  for (const [id, c] of Object.entries(s.channels)) {
    if (!isRecord(c) || !(id === 'lobby' || uuid(id)) || c.id !== id || !safeName(c.name) || !uuid(c.epoch) || typeof c.mediaIssued !== 'boolean' ||
      !(c.teamId === null || (typeof c.teamId === 'string' && Object.hasOwn(s.teams, c.teamId))) || (c.createdBy !== undefined && !uuid(c.createdBy)) || !Array.isArray(c.messages) || c.messages.length > 200) return invalid()
    let previousId = 0
    for (const m of c.messages) {
      if (!isRecord(m) || !Number.isSafeInteger(m.id) || m.id <= previousId || m.id > s.sequence || m.channelId !== id ||
        !Object.hasOwn(s.users, m.userId) || !safeName(m.text, 2000) || !safeName(m.clientId, 100) || !Number.isFinite(m.createdAt)) return invalid()
      previousId = m.id
    }
  }
  if (s.retiredRooms.some(room => typeof room !== 'string' || !room.startsWith(s.instanceId + '_') || room.length > 150)) return invalid()
  if (s.removedParticipants !== undefined && (!Array.isArray(s.removedParticipants) || s.removedParticipants.length > 1000 || s.removedParticipants.some(p => !isRecord(p) || typeof p.room !== 'string' || !p.room.startsWith(s.instanceId + '_') || p.room.length > 150 || !uuid(p.identity)))) return invalid()
}

export class Store {
  private queue: Promise<unknown> = Promise.resolve()
  private closing = false
  private closed = false
  private tokens = new Map<string, string>()

  private constructor (private readonly file: string, private state: State) { this.publish(state) }

  private publish (state: State) {
    freeze(state)
    this.state = state
    this.tokens = new Map(Object.values(state.users).filter(u => u.tokenHash).map(u => [u.tokenHash!, u.id]))
  }

  static async open (file: string) {
    file = path.resolve(file)
    await mkdir(path.dirname(file), { recursive: true, mode: 0o700 })
    let lock
    try { lock = await open(file + '.lock', 'wx', 0o600) } catch { throw new Error('Communications writer lock exists; stop the other writer or recover a stale lock manually') }
    try {
      await lock.writeFile(String(process.pid))
      await lock.close()
      let state: State
      try {
        if ((await stat(file)).size > maxBytes) throw new Error('Communications state exceeds capacity')
        const parsed: unknown = JSON.parse(await readFile(file, 'utf8'))
        validate(parsed)
        state = parsed
        for (const channel of Object.values(state.channels)) trimHistory(channel)
      } catch (error: any) {
        if (error.code !== 'ENOENT') throw error
        state = {
          version: 1, instanceId: randomUUID(), sequence: 0, users: {}, teams: {},
          channels: { lobby: { id: 'lobby', name: 'Everyone', teamId: null, epoch: randomUUID(), mediaIssued: false, messages: [] } }, retiredRooms: []
        }
      }
      const store = new Store(file, state)
      await store.persist(state)
      return store
    } catch (error) {
      await lock.close().catch(() => {})
      await rm(file + '.lock', { force: true })
      throw error
    }
  }

  read (): ReadonlyState { return this.state }

  userForToken (hash: string) { const id = this.tokens.get(hash); return id ? this.state.users[id] : undefined }

  async transact<T> (update: (draft: State) => T): Promise<T> {
    if (this.closing) throw new Error('Communications store is closing')
    const next = this.queue.then(async () => {
      const draft = structuredClone(this.state)
      const result = update(draft)
      validate(draft)
      await this.persist(draft)
      this.publish(draft)
      return structuredClone(result)
    })
    this.queue = next.catch(() => {})
    return next
  }

  private async persist (state: State) {
    const json = JSON.stringify(state)
    if (Buffer.byteLength(json) > maxBytes) throw new CapacityError('Communications state capacity reached; ask the operator to remove unused teams')
    const temporary = this.file + '.tmp'
    await rm(temporary, { force: true })
    const handle = await open(temporary, 'wx', 0o600)
    try {
      await handle.writeFile(json)
      await handle.sync()
    } finally { await handle.close() }
    try { await this.replace(temporary) } catch (error) {
      await rm(temporary, { force: true })
      throw error
    }
    if (process.platform !== 'win32') {
      try {
        const directory = await open(path.dirname(this.file), 'r')
        try { await directory.sync() } finally { await directory.close() }
      } catch {
        // Rename already committed; reporting failure would strand credentials and stale memory.
        console.warn('Communications state committed, but directory sync failed; power-loss durability is reduced')
      }
    }
  }

  private async replace (temporary: string, attempt = 0): Promise<void> {
    try { await rename(temporary, this.file) } catch (error: any) {
      if (attempt >= 5 || !['EPERM', 'EACCES', 'EBUSY'].includes(error.code)) throw error
      await delay(10 * 2 ** attempt)
      await this.replace(temporary, attempt + 1)
    }
  }

  async close () {
    if (this.closed) return
    this.closing = true
    await this.queue
    if (this.closed) return
    this.closed = true
    await rm(this.file + '.lock', { force: true })
  }
}
