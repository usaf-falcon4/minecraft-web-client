import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { createServer } from 'node:http'
import { mkdtemp, mkdir, rm } from 'node:fs/promises'
import path from 'node:path'
import { afterEach, mock, test } from 'node:test'
import { Store, roomName } from './store'
import { Community } from './domain'
import { MediaRooms } from './media'

const cleanups: Array<() => Promise<void>> = []
// Dispose sockets/writers before their data directories.
// eslint-disable-next-line no-await-in-loop
afterEach(async () => { for (const cleanup of cleanups.splice(0).reverse()) await cleanup() })

function verify (token: string) {
  const [header, payload, signature] = token.split('.')
  assert.deepEqual(JSON.parse(Buffer.from(header, 'base64url').toString()), { alg: 'HS256', typ: 'JWT' })
  assert.equal(signature, createHmac('sha256', 'test-secret-at-least-thirty-two-characters').update(`${header}.${payload}`).digest('base64url'))
  return JSON.parse(Buffer.from(payload, 'base64url').toString())
}

async function fixture () {
  await mkdir('.tmp/comms-tests', { recursive: true })
  const dir = await mkdtemp(path.resolve('.tmp/comms-tests/media-'))
  cleanups.push(async () => rm(dir, { recursive: true, force: true }))
  const store = await Store.open(path.join(dir, 'state.json'))
  cleanups.push(async () => store.close())
  const community = new Community(store)
  const owner = await community.execute(null, 'guest', { name: 'Owner' })
  const member = await community.execute(null, 'guest', { name: 'Member' })
  const outsider = await community.execute(null, 'guest', { name: 'Outsider' })
  const team = await community.execute(owner.user.id, 'team.create', { name: 'Builders', joinPolicy: 'open' })
  await community.execute(member.user.id, 'team.join', { teamId: team.id })
  let fail = false
  const deleted: string[] = []
  const removed: Array<{ room: string, identity: string }> = []
  const api = createServer(async (req, res) => {
    assert.ok(['/twirp/livekit.RoomService/DeleteRoom', '/twirp/livekit.RoomService/RemoveParticipant'].includes(req.url!))
    assert.equal(req.method, 'POST')
    const grant = verify(req.headers.authorization!.slice(7))
    let body = ''
    for await (const chunk of req) body += chunk
    const payload = JSON.parse(body)
    assert.deepEqual(grant.video, req.url!.endsWith('DeleteRoom') ? { roomCreate: true } : { roomAdmin: true, room: payload.room })
    if (fail) { res.writeHead(503).end('{}'); return }
    if (req.url!.endsWith('DeleteRoom')) deleted.push(payload.room)
    else removed.push(payload)
    res.setHeader('Content-Type', 'application/json')
    res.end('{}')
  })
  await new Promise<void>(resolve => { api.listen(0, '127.0.0.1', resolve) })
  cleanups.push(async () => new Promise<void>((resolve, reject) => { api.close(error => (error ? reject(error) : resolve())) }))
  const address = api.address() as any
  const media = new MediaRooms(community, { url: `ws://127.0.0.1:${address.port}`, apiKey: 'test-key', apiSecret: 'test-secret-at-least-thirty-two-characters' })
  return { store, community, media, owner, member, outsider, team, deleted, removed, fail (value: boolean) { fail = value } }
}

void test('media JWT grants only the current authorized room, microphone/camera and audio-first policy', async () => {
  const f = await fixture()
  await assert.rejects(f.media.credentials(f.outsider.token, f.team.channelId), /permission/i)
  const result = await f.media.credentials(f.member.token, f.team.channelId)
  const grant = verify(result.token)
  assert.equal(grant.iss, 'test-key')
  assert.equal(grant.sub, f.member.user.id)
  assert.equal(grant.exp - grant.iat, 120)
  assert.equal(grant.video.room, result.room)
  assert.deepEqual(grant.video, { roomJoin: true, room: result.room, canPublish: true, canSubscribe: true, canPublishData: false, canPublishSources: ['microphone', 'camera'] })
  assert.equal(result.policy.audio.maxBitrate, 24_000)
  assert.equal(result.policy.video.adaptiveStream, true)
  assert.equal(result.policy.video.dynacast, true)
  assert.equal(result.policy.fallback, 'audio-only')
  assert.equal(f.store.read().channels[f.team.channelId].mediaIssued, true)
})

void test('M3 public session changes and voluntary departures remove only the participant', async () => {
  const f = await fixture()
  const lobby = await f.media.credentials(f.member.token, 'lobby')
  const team = await f.media.credentials(f.member.token, f.team.channelId)
  await f.community.execute(f.member.user.id, 'team.leave', { teamId: f.team.id })
  await f.media.flushRetired()
  assert.equal(f.store.read().channels[f.team.channelId].epoch, team.room.split('_').at(-1))
  assert.deepEqual(f.removed, [{ room: team.room, identity: f.member.user.id }])
  await f.community.execute(f.member.user.id, 'session.revoke')
  await f.media.flushRetired()
  assert.equal(f.store.read().channels.lobby.epoch, lobby.room.split('_').at(-1))
  await f.community.execute(null, 'resume', { userId: f.member.user.id, recoveryKey: f.member.recoveryKey })
  await f.media.flushRetired()
  assert.deepEqual(f.deleted, [])
})

void test('M3 failed retirement blocks only affected channels', async () => {
  const f = await fixture()
  await f.media.credentials(f.member.token, f.team.channelId)
  await f.community.execute(f.owner.user.id, 'team.member', { teamId: f.team.id, userId: f.member.user.id, action: 'kick' })
  f.fail(true)
  await assert.rejects(f.media.credentials(f.owner.token, f.team.channelId), /retirement/i)
  await f.media.credentials(f.outsider.token, 'lobby')
})

void test('M3 revoking or resuming a member session repeatedly never rotates an open team room', async () => {
  const f = await fixture()
  const issued = await f.media.credentials(f.member.token, f.team.channelId)
  const { epoch } = f.store.read().channels[f.team.channelId]
  for (let i = 0; i < 12; i++) {
    // eslint-disable-next-line no-await-in-loop
    await f.community.execute(f.member.user.id, 'session.revoke')
    // eslint-disable-next-line no-await-in-loop
    await f.media.flushRetired()
    // eslint-disable-next-line no-await-in-loop
    const resumed = await f.community.execute(null, 'resume', { userId: f.member.user.id, recoveryKey: f.member.recoveryKey })
    // eslint-disable-next-line no-await-in-loop
    await f.media.flushRetired()
    f.member.token = resumed.token
  }
  const state = f.store.read()
  assert.equal(state.channels[f.team.channelId].epoch, epoch)
  assert.equal(state.retiredRooms.length, 0)
  assert.equal(state.channels[f.team.channelId].epoch, issued.room.split('_').at(-1))
  assert.deepEqual(f.deleted, [])
})

void test('M3 resuming a session never rotates a private team room the user can still access', async () => {
  const f = await fixture()
  const vault = await f.community.execute(f.owner.user.id, 'team.create', { name: 'Vault' })
  await f.community.execute(f.owner.user.id, 'team.invite', { teamId: vault.id, userId: f.member.user.id })
  await f.community.execute(f.member.user.id, 'team.join', { teamId: vault.id })
  await f.media.credentials(f.member.token, vault.channelId)
  const { epoch } = f.store.read().channels[vault.channelId]
  for (let i = 0; i < 3; i++) {
    // eslint-disable-next-line no-await-in-loop
    await f.community.execute(null, 'resume', { userId: f.member.user.id, recoveryKey: f.member.recoveryKey })
    // eslint-disable-next-line no-await-in-loop
    await f.media.flushRetired()
  }
  assert.equal(f.store.read().channels[vault.channelId].epoch, epoch)
  assert.equal(f.store.read().retiredRooms.length, 0)
})

void test('M3 unrelated credentials do not wait for a global cleanup outage', async () => {
  const f = await fixture()
  await f.media.credentials(f.member.token, f.team.channelId)
  await f.community.execute(f.owner.user.id, 'team.member', { teamId: f.team.id, userId: f.member.user.id, action: 'kick' })
  const flush = mock.method(f.media, 'flushRetired', async () => { throw new Error('Unreachable media cleanup') })
  try {
    await f.media.credentials(f.outsider.token, 'lobby')
    assert.equal(flush.mock.callCount(), 0)
  } finally { flush.mock.restore() }
})

void test('n2 a cleanup caller waits for retirements added while an earlier drain is completing', async () => {
  const f = await fixture()
  const issued = await f.media.credentials(f.member.token, f.team.channelId)
  const original = (f.media as any).drain.bind(f.media)
  let release!: () => void
  let entered!: () => void
  const barrier = new Promise<void>(resolve => { release = resolve })
  const started = new Promise<void>(resolve => { entered = resolve })
  let first = true
  ;(f.media as any).drain = async () => {
    await original()
    if (first) { first = false; entered(); await barrier }
  }
  const initial = f.media.flushRetired()
  await started
  await f.community.execute(f.owner.user.id, 'team.member', { teamId: f.team.id, userId: f.member.user.id, action: 'kick' })
  const second = f.media.flushRetired()
  release()
  await Promise.all([initial, second])
  assert.deepEqual(f.deleted, [issued.room])
  assert.equal(f.store.read().retiredRooms.length, 0)
})

void test('kick retires old generations, blocks credentials during failure, then resumes on a new room', async () => {
  const f = await fixture()
  const old = await f.media.credentials(f.member.token, f.team.channelId)
  await f.community.execute(f.owner.user.id, 'team.member', { teamId: f.team.id, userId: f.member.user.id, action: 'kick' })
  f.fail(true)
  await assert.rejects(f.media.flushRetired(), /retirement/i)
  await assert.rejects(f.media.credentials(f.owner.token, f.team.channelId), /retirement/i)
  assert.equal(f.store.read().retiredRooms.length, 1)
  f.fail(false)
  await f.media.flushRetired()
  assert.deepEqual(f.deleted, [old.room])
  const fresh = await f.media.credentials(f.owner.token, f.team.channelId)
  assert.notEqual(fresh.room, old.room)
  assert.equal(fresh.room, roomName(f.store.read(), f.store.read().channels[f.team.channelId]))
  await assert.rejects(f.media.credentials(f.member.token, f.team.channelId), /permission/i)
})

void test('missing media configuration fails explicitly without disabling team and text functions', async () => {
  const f = await fixture()
  const media = new MediaRooms(f.community)
  await assert.rejects(media.credentials(f.owner.token, 'lobby'), /configured/i)
  await f.community.execute(f.owner.user.id, 'message.send', { channelId: 'lobby', text: 'Still works', clientId: 'one' })
  assert.equal(f.community.history(f.owner.user.id, 'lobby').length, 1)
})
