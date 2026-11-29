import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm } from 'node:fs/promises'
import path from 'node:path'
import { afterEach, test } from 'node:test'
import WebSocket from 'ws'
import { createCommsServer } from './server'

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
  async function events (token: string) {
    const ws = new WebSocket(base.replace('http:', 'ws:') + '/v1/events', { origin: 'http://game.test' })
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
