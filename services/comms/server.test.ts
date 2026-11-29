import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { afterEach, mock, test } from 'node:test'
import WebSocket from 'ws'
import { createCommsServer, RateLimits } from './server'
import { Community } from './domain'
import { CapacityError, Store } from './store'
import { MediaRooms } from './media'

const cleanups: Array<() => Promise<void>> = []
// Dispose sockets/writers before their data directories.
// eslint-disable-next-line no-await-in-loop
afterEach(async () => { for (const cleanup of cleanups.splice(0).reverse()) await cleanup() })

async function fixture (extra: Record<string, unknown> = {}) {
  await mkdir('.tmp/comms-tests', { recursive: true })
  const dir = await mkdtemp(path.resolve('.tmp/comms-tests/http-'))
  cleanups.push(async () => rm(dir, { recursive: true, force: true }))
  const service = await createCommsServer({ dataFile: path.join(dir, 'state.json'), allowedOrigins: ['http://game.test'], ...extra })
  cleanups.push(async () => service.close())
  const base = await service.listen(0)
  async function request (method: string, route: string, token?: string, body?: unknown) {
    const response = await fetch(base + route, { method, headers: { Origin: 'http://game.test', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) })
    return { status: response.status, body: await response.json() }
  }
  const guest = async (name: string) => (await request('POST', '/v1/guests', undefined, { name })).body
  async function events (token: string, forwarded?: string) {
    const ws = new WebSocket(base.replace('http:', 'ws:') + '/v1/events', { origin: 'http://game.test', headers: forwarded ? { 'X-Forwarded-For': forwarded } : {} })
    cleanups.push(async () => { ws.terminate() })
    const received: any[] = []
    const pending: Array<{ predicate: (e: any) => boolean, resolve: (e: any) => void }> = []
    ws.on('message', bytes => {
      const event = JSON.parse((Array.isArray(bytes) ? Buffer.concat(bytes) : Buffer.from(bytes as ArrayBuffer)).toString('utf8'))
      received.push(event)
      for (const waiter of pending) if (waiter.predicate(event)) { pending.splice(pending.indexOf(waiter), 1); waiter.resolve(event) }
    })
    const next = async (predicate: (event: any) => boolean) => {
      const found = received.find(predicate)
      if (found) return found
      return new Promise<any>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Event timeout')), 2000)
        pending.push({ predicate, resolve (event) { clearTimeout(timer); resolve(event) } })
      })
    }
    await new Promise<void>((resolve, reject) => { ws.once('open', resolve); ws.once('error', reject) })
    ws.send(JSON.stringify({ type: 'authenticate', token }))
    await next(e => e.type === 'ready')
    return { ws, received, next }
  }
  return { service, base, request, guest, events }
}

void test('real concurrent clients receive authorized public/private messages and reconnect to stored history', async () => {
  const f = await fixture()
  const [owner, member, outsider] = await Promise.all(['Owner', 'Member', 'Outsider'].map(f.guest))
  const team = (await f.request('POST', '/v1/teams', owner.token, { name: 'Builders', joinPolicy: 'open' })).body
  await f.request('POST', `/v1/teams/${team.id}/join`, member.token, {})
  const [a, b, c] = await Promise.all([f.events(owner.token), f.events(member.token), f.events(outsider.token)])
  assert.equal((await f.request('POST', `/v1/channels/${team.channelId}/messages`, outsider.token, { text: 'intrusion', clientId: 'evil' })).status, 403)
  await f.request('POST', `/v1/channels/${team.channelId}/messages`, owner.token, { text: 'Secret plan', clientId: 'private-1' })
  await b.next(e => e.type === 'message' && e.message.text === 'Secret plan')
  assert.ok(!JSON.stringify(c.received).includes('Secret plan'))
  await f.request('POST', '/v1/channels/lobby/messages', outsider.token, { text: 'Hello everyone', clientId: 'global-1' })
  await Promise.all([a, b, c].map(async client => client.next(e => e.type === 'message' && e.message.text === 'Hello everyone')))
  b.ws.terminate()
  const reconnected = await f.events(member.token)
  assert.ok(reconnected.received.some(e => e.type === 'ready'))
  const history = await f.request('GET', `/v1/channels/${team.channelId}/messages`, member.token)
  assert.equal(history.body.messages[0].text, 'Secret plan')
  await f.request('POST', `/v1/teams/${team.id}/members/${member.user.id}`, owner.token, { action: 'kick' })
  assert.equal((await f.request('GET', `/v1/channels/${team.channelId}/messages`, member.token)).status, 403)
  await f.request('POST', `/v1/channels/${team.channelId}/messages`, owner.token, { text: 'After kick', clientId: 'private-2' })
  await a.next(e => e.type === 'message' && e.message.text === 'After kick')
  assert.ok(!JSON.stringify(reconnected.received).includes('After kick'))
})

void test('M1 and n3 fanout clones are constant and idempotent retries do not broadcast twice', async () => {
  const f = await fixture()
  const guests = await Promise.all(Array.from({ length: 8 }, async (_, i) => f.guest('Peer' + i)))
  const clients = await Promise.all(guests.map(async guest => f.events(guest.token)))
  await new Promise(resolve => { setImmediate(resolve) })
  const clone = mock.method(globalThis, 'structuredClone')
  const authenticate = mock.method(Community.prototype, 'authenticate')
  try {
    const body = { text: 'one delivery', clientId: 'once' }
    await f.request('POST', '/v1/channels/lobby/messages', guests[0].token, body)
    await Promise.all(clients.map(async client => client.next(e => e.type === 'message')))
    assert.ok(clone.mock.callCount() <= 2, String(clone.mock.callCount()))
    assert.ok(authenticate.mock.callCount() <= guests.length + 1)
    await f.request('POST', '/v1/channels/lobby/messages', guests[0].token, body)
    await new Promise(resolve => { setTimeout(resolve, 40) })
    assert.equal(clients[0].received.filter(e => e.type === 'message').length, 1)
  } finally { clone.mock.restore(); authenticate.mock.restore() }
})

void test('M4 proxy trust is explicit and identical for HTTP and WebSocket addresses', async () => {
  await Promise.all([undefined, 1].map(async trustProxy => {
    const f = await fixture({ guestLimit: 1, trustProxy })
    const enroll = async (name: string, ip: string) => fetch(f.base + '/v1/guests', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip }, body: JSON.stringify({ name }) })
    const first = await enroll('First', '192.0.2.1')
    assert.equal(first.status, 201)
    const user = await first.json()
    const second = await enroll('Second', '192.0.2.2')
    assert.equal(second.status, trustProxy ? 201 : 429)
    if (trustProxy) {
      const peers = await Promise.all(Array.from({ length: 17 }, async (_, i) => {
        const response = i < 2 ? (i === 0 ? user : await second.json()) : await (await enroll('Peer' + i, '192.0.2.' + (i + 1))).json()
        return f.events(response.token, '198.51.100.' + (i + 1))
      }))
      assert.equal(peers.length, 17)
    }
  }))
})

void test('M4 health and unknown routes cannot consume the authenticated HTTP bucket', async () => {
  const f = await fixture()
  for (let i = 0; i < 610; i++) {
    // Keep the regression below the service's simultaneous-connection bound.
    // eslint-disable-next-line no-await-in-loop
    await fetch(f.base + (i % 2 ? '/health' : '/missing'))
  }
  const guest = await f.guest('Available')
  assert.equal((await f.request('GET', '/v1/state', guest.token)).status, 200)
})

void test('n1 parser errors preserve client HTTP status', async () => {
  const f = await fixture()
  const response = await fetch(f.base + '/v1/guests', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=invalid' }, body: '{}' })
  assert.equal(response.status, 415)
})

void test('n6 non-loopback listeners reject plaintext LiveKit URLs', async () => {
  const f = await fixture({ media: { url: 'ws://127.0.0.1:7880', apiKey: 'key', apiSecret: 'x'.repeat(32) } })
  await assert.rejects(f.service.listen(0, '0.0.0.0'), /wss/i)
})

void test('M2 full storage returns an honest capacity status without changing committed state', async () => {
  const f = await fixture()
  const guest = await f.guest('Capacity')
  const persist = mock.method(Store.prototype as any, 'persist', async () => {
    throw new CapacityError('Communications state capacity reached')
  })
  try {
    const result = await f.request('POST', '/v1/teams', guest.token, { name: 'No room' })
    assert.equal(result.status, 507)
    assert.match(result.body.error, /capacity/i)
  } finally { persist.mock.restore() }
  assert.equal((await f.request('GET', '/v1/state', guest.token)).body.myTeams.length, 0)
})

void test('n4 a full limiter evicts the least recently used key instead of denying every new key', () => {
  const rates = new RateLimits()
  for (let i = 0; i < 10_000; i++) assert.equal(rates.allow(String(i), 1), true)
  assert.equal(rates.allow('0', 1), false)
  assert.equal(rates.allow('new', 1), true)
  assert.equal(rates.allow('0', 1), false)
})

void test('M3 and n2 commands report their own pending cleanup without blocking unrelated chat or enrollment', async () => {
  const f = await fixture({ media: { url: 'ws://127.0.0.1:7880', apiKey: 'key', apiSecret: 'x'.repeat(32) } })
  const guest = await f.guest('Media member')
  assert.equal((await f.request('POST', '/v1/channels/lobby/media', guest.token, {})).status, 200)
  const flush = mock.method(MediaRooms.prototype, 'flushRetired', async () => { throw new Error('Cleanup outage') })
  try {
    const revoked = await f.request('DELETE', '/v1/session', guest.token)
    assert.equal(revoked.status, 503)
    assert.equal(revoked.body.committed, true)
    const other = await f.request('POST', '/v1/guests', undefined, { name: 'Unaffected' })
    assert.equal(other.status, 201)
    assert.equal((await f.request('POST', '/v1/channels/lobby/messages', other.body.token, { text: 'still works', clientId: 'works' })).status, 200)
    assert.equal(flush.mock.callCount(), 1)
  } finally { flush.mock.restore() }
})

void test('revoked sessions lose HTTP and live WebSocket access; recovery restores the same identity', async () => {
  const f = await fixture()
  const guest = await f.guest('Alice')
  const client = await f.events(guest.token)
  const closed = new Promise<number>(resolve => { client.ws.once('close', resolve) })
  assert.equal((await f.request('DELETE', '/v1/session', guest.token)).status, 200)
  assert.equal(await closed, 4001)
  assert.equal((await f.request('GET', '/v1/state', guest.token)).status, 401)
  const restored = await f.request('POST', '/v1/sessions', undefined, { userId: guest.user.id, recoveryKey: guest.recoveryKey })
  assert.equal(restored.body.user.id, guest.user.id)
  assert.equal((await f.request('GET', '/v1/state', restored.body.token)).status, 200)
})

void test('origins, authentication, body limits and malformed commands are rejected', async () => {
  const f = await fixture()
  assert.equal((await fetch(f.base + '/v1/guests', { method: 'POST', headers: { Origin: 'http://evil.test', 'Content-Type': 'application/json' }, body: '{"name":"Evil"}' })).status, 403)
  assert.equal((await f.request('GET', '/v1/state')).status, 401)
  const guest = await f.guest('Alice')
  assert.equal((await f.request('POST', '/v1/teams', guest.token, null)).status, 400)
  assert.equal((await f.request('POST', '/v1/teams', guest.token, { name: 'x'.repeat(20_000) })).status, 413)
  assert.equal((await f.request('GET', '/v1/channels/lobby/messages?limit=NaN', guest.token)).status, 400)
  assert.equal((await f.request('POST', '/v1/channels/lobby/media', guest.token, {})).status, 503)
})

void test('guest creation is rate limited and unauthenticated sockets expire', async () => {
  const f = await fixture({ guestLimit: 2, authTimeoutMs: 80 })
  await f.guest('Alice')
  await f.guest('Bob')
  assert.equal((await f.request('POST', '/v1/guests', undefined, { name: 'Third' })).status, 429)
  const ws = new WebSocket(f.base.replace('http:', 'ws:') + '/v1/events', { origin: 'http://game.test' })
  cleanups.push(async () => { ws.terminate() })
  const code = await new Promise<number>((resolve, reject) => { ws.once('close', resolve); ws.once('error', reject) })
  assert.equal(code, 4001)
})

void test('a full cleanup queue reports an unrecorded ban as committed and pending instead of rejecting it', async () => {
  await mkdir('.tmp/comms-tests', { recursive: true })
  const dir = await mkdtemp(path.resolve('.tmp/comms-tests/overflow-'))
  cleanups.push(async () => rm(dir, { recursive: true, force: true }))
  const file = path.join(dir, 'state.json')
  const options = { dataFile: file, allowedOrigins: ['http://game.test'] }
  const requester = (origin: string) => async (method: string, route: string, token?: string, body?: unknown) => {
    const response = await fetch(origin + route, { method, headers: { Origin: 'http://game.test', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) }, body: body === undefined ? undefined : JSON.stringify(body) })
    return { status: response.status, body: await response.json() }
  }
  const first = await createCommsServer(options)
  const firstRequest = requester(await first.listen(0))
  const owner = (await firstRequest('POST', '/v1/guests', undefined, { name: 'Owner' })).body
  const member = (await firstRequest('POST', '/v1/guests', undefined, { name: 'Member' })).body
  const team = (await firstRequest('POST', '/v1/teams', owner.token, { name: 'Overflow', joinPolicy: 'open' })).body
  await firstRequest('POST', `/v1/teams/${team.id}/join`, member.token)
  await first.close()
  // Seed both bounded queues on disk, then restart so the server loads them.
  const state = JSON.parse(await readFile(file, 'utf8'))
  state.channels[team.channelId].mediaIssued = true
  state.retiredRooms = Array.from({ length: 1000 }, (_, i) => `${state.instanceId}_stale-${i}`)
  state.removedParticipants = Array.from({ length: 1000 }, (_, i) => ({ room: `${state.instanceId}_stale-${i}`, identity: randomUUID() }))
  await writeFile(file, JSON.stringify(state))
  const second = await createCommsServer(options)
  cleanups.push(async () => second.close())
  const request = requester(await second.listen(0))
  const ban = await request('POST', `/v1/teams/${team.id}/members/${member.user.id}`, owner.token, { action: 'ban' })
  assert.equal(ban.status, 503)
  assert.equal(ban.body.committed, true)
  assert.equal(ban.body.result.updated, true)
  const ownerState = await request('GET', '/v1/state', owner.token)
  assert.deepEqual(ownerState.body.myTeams[0].banned, [member.user.id])
  const access = await request('GET', `/v1/channels/${team.channelId}/messages`, member.token)
  assert.equal(access.status, 403)
})

void test('health reports a full cleanup queue so overflow is visible beyond the command that caused it', async () => {
  const f = await fixture()
  assert.equal((await f.request('GET', '/health')).body.cleanupOverflow, false)
  await mkdir('.tmp/comms-tests', { recursive: true })
  const dir = await mkdtemp(path.resolve('.tmp/comms-tests/health-overflow-'))
  cleanups.push(async () => rm(dir, { recursive: true, force: true }))
  const file = path.join(dir, 'state.json')
  const options = { dataFile: file, allowedOrigins: ['http://game.test'] }
  const first = await createCommsServer(options)
  await first.close()
  const state = JSON.parse(await readFile(file, 'utf8'))
  state.retiredRooms = Array.from({ length: 1000 }, (_, i) => `${state.instanceId}_stale-${i}`)
  await writeFile(file, JSON.stringify(state))
  const second = await createCommsServer(options)
  cleanups.push(async () => second.close())
  const base = await second.listen(0)
  const health = await (await fetch(base + '/health')).json()
  assert.equal(health.cleanupOverflow, true)
  assert.equal(health.retirementPending, 1000)
  assert.equal(health.ok, true)
})
