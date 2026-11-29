import assert from 'node:assert/strict'
import fs, { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises'
import path from 'node:path'
import { afterEach, mock, test } from 'node:test'

import { Store } from './store'
import { Community } from './domain'

const cleanups: Array<() => Promise<void>> = []
// Dispose sockets/writers before their data directories.
// eslint-disable-next-line no-await-in-loop
afterEach(async () => { for (const cleanup of cleanups.splice(0).reverse()) await cleanup() })

async function fixture () {
  const root = path.resolve('.tmp/comms-tests')
  await mkdir(root, { recursive: true })
  const dir = await mkdtemp(path.join(root, 'domain-'))
  cleanups.push(async () => rm(dir, { recursive: true, force: true }))
  const file = path.join(dir, 'state.json')
  const store = await Store.open(file)
  cleanups.push(async () => store.close())
  let now = Date.now()
  const community = new Community(store, { now: () => now })
  const guest = async (name: string) => community.execute(null, 'guest', { name })
  const command = async (user: any, action: string, payload: any = {}) => community.execute(user.user.id, action, payload)
  return { store, community, file, guest, command, advance (ms: number) { now += ms } }
}

void test('guest credentials are hashed, expire, and recover the same identity without a login', async () => {
  const f = await fixture()
  const alice = await f.guest('Alice')
  assert.equal(f.community.authenticate(alice.token).id, alice.user.id)
  assert.equal(alice.user.verified, false)
  const bytes = await readFile(f.file, 'utf8')
  assert.ok(!bytes.includes(alice.token))
  assert.ok(!bytes.includes(alice.recoveryKey))
  f.advance(31 * 24 * 60 * 60 * 1000)
  assert.throws(() => f.community.authenticate(alice.token), /session/i)
  const recovered: any = await f.community.execute(null, 'resume', { userId: alice.user.id, recoveryKey: alice.recoveryKey })
  assert.equal(recovered.user.id, alice.user.id)
  assert.equal(f.community.authenticate(recovered.token).id, alice.user.id)
  assert.throws(() => f.community.authenticate(alice.token), /session/i)
})

void test('request and invitation policies enforce manager decisions and bans', async () => {
  const f = await fixture()
  const owner = await f.guest('Owner')
  const member = await f.guest('Member')
  const team = await f.command(owner, 'team.create', { name: 'Builders', joinPolicy: 'request' })
  await f.command(member, 'team.join', { teamId: team.id })
  assert.equal(f.community.view(member.user.id).myTeams.length, 0)
  await assert.rejects(f.command(member, 'team.request', { teamId: team.id, userId: member.user.id, accept: true }), /permission/i)
  await f.command(owner, 'team.request', { teamId: team.id, userId: member.user.id, accept: true })
  assert.equal(f.community.view(member.user.id).myTeams.length, 1)
  await f.command(owner, 'team.member', { teamId: team.id, userId: member.user.id, action: 'ban' })
  await assert.rejects(f.command(member, 'team.join', { teamId: team.id }), /banned/i)
  await f.command(owner, 'team.member', { teamId: team.id, userId: member.user.id, action: 'unban' })
  await f.command(owner, 'team.update', { teamId: team.id, joinPolicy: 'invite' })
  await assert.rejects(f.command(member, 'team.join', { teamId: team.id }), /invitation/i)
  await f.command(owner, 'team.invite', { teamId: team.id, userId: member.user.id })
  await f.command(member, 'team.join', { teamId: team.id })
})

void test('officers cannot escalate or remove peers and ownership transfers safely', async () => {
  const f = await fixture()
  const owner = await f.guest('Owner')
  const officer = await f.guest('Officer')
  const peer = await f.guest('Peer')
  const team = await f.command(owner, 'team.create', { name: 'Builders', joinPolicy: 'open' })
  await Promise.all([officer, peer].map(async user => {
    await f.command(user, 'team.join', { teamId: team.id })
    await f.command(owner, 'team.member', { teamId: team.id, userId: user.user.id, action: 'promote' })
  }))
  await Promise.all(['kick', 'ban', 'demote', 'transfer', 'promote'].map(async action => {
    await assert.rejects(f.command(officer, 'team.member', { teamId: team.id, userId: peer.user.id, action }), /permission/i)
  }))
  await assert.rejects(f.command(owner, 'team.leave', { teamId: team.id }), /owner/i)
  await f.command(owner, 'team.member', { teamId: team.id, userId: officer.user.id, action: 'transfer' })
  await f.command(owner, 'team.leave', { teamId: team.id })
  assert.equal(f.community.view(officer.user.id).myTeams[0].members[officer.user.id], 'owner')
})

void test('private channels, histories, officer bases and kicks enforce server authorization', async () => {
  const f = await fixture()
  const owner = await f.guest('Owner')
  const member = await f.guest('Member')
  const outsider = await f.guest('Outsider')
  const team = await f.command(owner, 'team.create', { name: 'Builders', joinPolicy: 'open' })
  await f.command(member, 'team.join', { teamId: team.id })
  const channel = await f.command(owner, 'channel.create', { teamId: team.id, name: 'Plans' })
  await f.command(owner, 'base.create', { teamId: team.id, label: 'Secret', x: 1, y: 64, z: 3, dimension: 'minecraft:overworld', access: 'officers' })
  assert.equal(f.community.view(member.user.id).myTeams[0].bases.length, 0)
  assert.equal(f.community.view(owner.user.id).myTeams[0].bases.length, 1)
  assert.ok(!JSON.stringify(f.community.view(outsider.user.id)).includes('Secret'))
  await assert.rejects(f.command(outsider, 'message.send', { channelId: channel.id, text: 'intrude', clientId: 'outsider-1' }), /permission/i)
  const message = await f.command(member, 'message.send', { channelId: channel.id, text: 'private', clientId: 'message-1' })
  const duplicate = await f.command(member, 'message.send', { channelId: channel.id, text: 'private', clientId: 'message-1' })
  assert.equal(message.id, duplicate.id)
  assert.equal(f.community.history(member.user.id, channel.id).length, 1)
  await f.store.transact(s => { s.channels[channel.id].mediaIssued = true })
  const previousRoom = f.store.read().channels[channel.id].epoch
  await f.command(owner, 'team.member', { teamId: team.id, userId: member.user.id, action: 'kick' })
  assert.throws(() => f.community.history(member.user.id, channel.id), /permission/i)
  assert.equal(f.community.canRead(member.user.id, channel.id), false)
  assert.notEqual(f.store.read().channels[channel.id].epoch, previousRoom)
  assert.ok(f.store.read().retiredRooms.length > 0)
})

void test('concurrent writes and restart preserve teams, messages and credentials', async () => {
  const f = await fixture()
  const owner = await f.guest('Owner')
  const team = await f.command(owner, 'team.create', { name: 'Builders' })
  await Promise.all(Array.from({ length: 12 }, async (_, i) => f.command(owner, 'message.send', { channelId: 'lobby', text: `message ${i}`, clientId: `message-${i}` })))
  await f.store.close()
  const reopened = await Store.open(f.file)
  cleanups.push(async () => reopened.close())
  const community = new Community(reopened)
  assert.equal(community.authenticate(owner.token).id, owner.user.id)
  assert.equal(community.view(owner.user.id).myTeams[0].id, team.id)
  assert.equal(community.history(owner.user.id, 'lobby').length, 12)
})

void test('failed commits do not mutate memory and incompatible data/second writer fail closed', async () => {
  const f = await fixture()
  await assert.rejects(Store.open(f.file), /lock|writer/i)
  await rm(f.file)
  await mkdir(f.file)
  const before = f.store.read()
  await assert.rejects(f.guest('Uncommitted'))
  assert.deepEqual(f.store.read(), before)
  await rm(f.file, { recursive: true })
  const { writeFile } = await import('node:fs/promises')
  await writeFile(f.file, '{"version":999}')
  await f.store.close()
  await assert.rejects(Store.open(f.file), /invalid|version/i)
})

void test('invalid names, coordinates, policies and oversized messages are rejected without mutation', async () => {
  const f = await fixture()
  const owner = await f.guest('Owner')
  await assert.rejects(f.guest(' Owner '), /name/i)
  await assert.rejects(f.command(owner, 'team.create', { name: 'Bad', joinPolicy: 'anything' }), /policy/i)
  const team = await f.command(owner, 'team.create', { name: 'Builders' })
  await assert.rejects(f.command(owner, 'base.create', { teamId: team.id, label: 'Bad', x: Infinity, y: 64, z: 0, dimension: 'minecraft:overworld' }), /coordinate/i)
  await assert.rejects(f.command(owner, 'message.send', { channelId: 'lobby', text: 'x'.repeat(2001), clientId: 'oversize' }), /text/i)
  assert.equal(f.community.history(owner.user.id, 'lobby').length, 0)
})

void test('revoking a session stops authentication and retires media while recovery preserves membership', async () => {
  const f = await fixture()
  const owner = await f.guest('Owner')
  const team = await f.command(owner, 'team.create', { name: 'Builders' })
  await f.command(owner, 'session.revoke')
  assert.throws(() => f.community.authenticate(owner.token), /session/i)
  await assert.rejects(f.command(owner, 'team.update', { teamId: team.id, name: 'No' }), /session/i)
  const resumed: any = await f.community.execute(null, 'resume', { userId: owner.user.id, recoveryKey: owner.recoveryKey })
  assert.equal(f.community.view(resumed.user.id).myTeams[0].id, team.id)
})

void test('a queued command cannot use a credential replaced by concurrent recovery', async () => {
  const f = await fixture()
  const owner = await f.guest('Owner')
  const recovery = f.community.execute(null, 'resume', { userId: owner.user.id, recoveryKey: owner.recoveryKey })
  const stale = f.community.execute(owner.user.id, 'message.send', { channelId: 'lobby', text: 'Stale request', clientId: 'stale' }, owner.token)
  await recovery
  await assert.rejects(stale, /session/i)
  assert.equal(f.community.history(owner.user.id, 'lobby').length, 0)
})

void test('transient Windows rename contention retries atomically without losing a committed identity', async () => {
  const f = await fixture()
  const { rename } = fs
  let attempts = 0
  const replacement = mock.method(fs, 'rename', async (from: string, to: string) => {
    if (++attempts <= 2) throw Object.assign(new Error('File is temporarily busy'), { code: 'EPERM' })
    return rename(from, to)
  })
  try {
    const user = await f.guest('Alice')
    assert.equal(attempts, 3)
    assert.equal(f.community.authenticate(user.token).id, user.user.id)
    assert.equal(JSON.parse(await readFile(f.file, 'utf8')).users[user.user.id].name, 'Alice')
  } finally { replacement.mock.restore() }
})
