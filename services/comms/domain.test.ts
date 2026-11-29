import assert from 'node:assert/strict'
import fs, { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { afterEach, mock, test } from 'node:test'

import { Store } from './store'
import type { State } from './store'
import { CLEANUP_OVERFLOW, Community } from './domain'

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

void test('M2 the real byte ceiling rejects overcapacity snapshots atomically and operator removal frees capacity', async () => {
  const f = await fixture()
  const owner = await f.guest('Operator test')
  const team = await f.command(owner, 'team.create', { name: 'Remove me' })
  await f.store.transact(s => { s.channels[team.channelId].mediaIssued = true })
  const before = f.store.read()
  await assert.rejects(f.store.transact(s => {
    const template = s.users[owner.user.id]
    for (let i = 1; i < 2000; i++) {
      const id = randomUUID()
      s.users[id] = { ...template, id, name: 'Guest' + i }
    }
    const ids = Object.keys(s.users)
    for (let i = 0; i < 100; i++) {
      const id = randomUUID()
      s.teams[id] = { ...s.teams[team.id], id, invitations: [...ids], requests: [...ids], banned: [...ids], members: Object.fromEntries(ids.map((userId, index) => [userId, index ? 'member' : 'owner'])) }
    }
    delete s.teams[team.id]
    s.channels[team.channelId].teamId = Object.keys(s.teams)[0]
  }), { status: 507 })
  assert.equal(f.store.read(), before)
  await (f.community as any).removeTeam(team.id)
  assert.ok(!f.store.read().teams[team.id])
  assert.ok(!f.store.read().channels[team.channelId])
  assert.equal(f.store.read().retiredRooms.length, 1)
  await f.command(owner, 'team.create', { name: 'Capacity restored' })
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

void test('bans are never rejected by the rotation budget and remove private access', async () => {
  const f = await fixture()
  const owner = await f.guest('Owner')
  const team = await f.command(owner, 'team.create', { name: 'Vault' })
  const members: any[] = []
  const guests = await Promise.all(Array.from({ length: 20 }, async (_, i) => f.guest(`Raider${i}`)))
  members.push(...guests)
  // Invitations are issued first so every raider joins through the invite policy.
  await Promise.all(members.map(async member => f.command(owner, 'team.invite', { teamId: team.id, userId: member.user.id })))
  await Promise.all(members.map(async member => f.command(member, 'team.join', { teamId: team.id })))
  // Each ban happens after a fresh media credential was issued for the team channel.
  /* eslint-disable no-await-in-loop -- each ban must observe the state left by the previous one */
  for (const member of members) {
    await f.store.transact(s => { s.channels[team.channelId].mediaIssued = true })
    await f.command(owner, 'team.member', { teamId: team.id, userId: member.user.id, action: 'ban' })
  }
  /* eslint-enable no-await-in-loop */
  const state = f.store.read()
  assert.deepEqual([...state.teams[team.id].banned].sort((a, b) => a.localeCompare(b)), members.map(m => m.user.id).sort((a, b) => a.localeCompare(b)))
  assert.deepEqual(Object.keys(state.teams[team.id].members), [owner.user.id])
  for (const member of members) assert.equal(f.community.canRead(member.user.id, team.channelId), false)
  assert.equal(state.retiredRooms.length, 20)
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
  const stale = f.community.execute(owner.user.id, 'message.send', { channelId: 'lobby', text: 'Stale request', clientId: 'stale' }, { token: owner.token })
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

void test('M1 committed snapshots are shared, deeply immutable and indexed without read clones', async () => {
  const f = await fixture()
  const user = await f.guest('Reader')
  const snapshot = f.store.read()
  assert.equal(f.store.read(), snapshot)
  assert.ok(Object.isFrozen(snapshot.channels.lobby.messages))
  assert.equal(Reflect.set(snapshot.users[user.user.id], 'name', 'Changed'), false)
  const clone = mock.method(globalThis, 'structuredClone')
  try {
    for (let i = 0; i < 16; i++) {
      f.community.authenticate(user.token)
      f.community.canRead(user.user.id, 'lobby')
      f.community.view(user.user.id)
    }
    assert.equal(clone.mock.callCount(), 0)
  } finally { clone.mock.restore() }
})

void test('m1 base creation ignores a supplied existing ID and enforces the base cap', async () => {
  const f = await fixture()
  const owner = await f.guest('Builder')
  const team = await f.command(owner, 'team.create', { name: 'Bases' })
  const payload = { teamId: team.id, label: 'First', x: 1, y: 2, z: 3, dimension: 'minecraft:overworld' }
  const first = await f.command(owner, 'base.create', payload)
  const second = await f.command(owner, 'base.create', { ...payload, baseId: first.id, label: 'Second' })
  assert.notEqual(first.id, second.id)
  await Promise.all(Array.from({ length: 48 }, async () => f.command(owner, 'base.create', payload)))
  await assert.rejects(f.command(owner, 'base.create', { ...payload, baseId: first.id }), /capacity/i)
})

void test('m2 enrollment reclaims expired or revoked identities without team roles and their references', async () => {
  const f = await fixture()
  const expired = await f.guest('Reusable')
  const owner = await f.guest('Owner')
  const team = await f.command(owner, 'team.create', { name: 'Kept' })
  await f.command(owner, 'team.invite', { teamId: team.id, userId: expired.user.id })
  await f.command(expired, 'message.send', { channelId: 'lobby', text: 'old', clientId: 'old' })
  f.advance(31 * 86_400_000)
  const replacement = await f.guest('Reusable')
  assert.notEqual(replacement.user.id, expired.user.id)
  assert.ok(!f.store.read().users[expired.user.id])
  assert.ok(f.store.read().users[owner.user.id])
  assert.equal(f.store.read().teams[team.id].invitations.length, 0)
  const revoked = await f.guest('Revoked')
  await f.command(revoked, 'session.revoke')
  await f.guest('Revoked')
  await assert.rejects(f.community.execute(null, 'resume', { userId: revoked.user.id, recoveryKey: revoked.recoveryKey }), /credentials/i)
})

void test('m3 names reject invisible controls and compare normalized Unicode', async () => {
  const f = await fixture()
  await Promise.all(['\u200B', '\u202E', '\u2028', '\u2029'].map(async control => assert.rejects(f.guest('Bad' + control), /name/i)))
  const owner = await f.guest('Alice')
  await assert.rejects(f.guest('Ａｌｉｃｅ'), /name/i)
  await f.command(owner, 'team.create', { name: 'Team' })
  await assert.rejects(f.command(owner, 'team.create', { name: 'Ｔｅａｍ' }), /name/i)
})

void test('M2 one identity cannot exhaust teams, channels or message throughput', async () => {
  const f = await fixture()
  const owner = await f.guest('Owner')
  const teams: Array<{ id: string }> = []
  for (let i = 0; i < 3; i++) {
    // eslint-disable-next-line no-await-in-loop
    teams.push(await f.command(owner, 'team.create', { name: 'Team' + i }))
  }
  await assert.rejects(f.command(owner, 'team.create', { name: 'Fourth' }), /quota/i)
  await Promise.all(Array.from({ length: 17 }, async (_, i) => f.command(owner, 'channel.create', { teamId: teams[Math.floor(i / 9)].id, name: 'Extra' + i })))
  await assert.rejects(f.command(owner, 'channel.create', { teamId: teams[2].id, name: 'Over quota' }), /quota/i)
  await Promise.all(Array.from({ length: 32 }, async (_, i) => f.command(owner, 'message.send', { channelId: 'lobby', text: 'x'.repeat(2000), clientId: String(i) })))
  await assert.rejects(f.command(owner, 'message.send', { channelId: 'lobby', text: 'x'.repeat(2000), clientId: 'over' }), /quota/i)
  assert.ok(Buffer.byteLength(JSON.stringify(f.store.read().channels.lobby.messages)) <= 16 * 1024)
  const other = await f.guest('Other')
  await f.command(other, 'team.create', { name: 'Other team' })
  f.advance(60_001)
  await f.command(owner, 'message.send', { channelId: 'lobby', text: 'works', clientId: 'new-window' })
})

void test('M2 existing snapshots adopt the byte retention cap on restart and keep newest messages', async () => {
  const f = await fixture()
  const guest = await f.guest('Legacy')
  const legacy = structuredClone(f.store.read()) as State
  legacy.sequence = 200
  legacy.channels.lobby.messages = Array.from({ length: 200 }, (_, i) => ({ id: i + 1, channelId: 'lobby', userId: guest.user.id, text: '界'.repeat(2000), clientId: String(i), createdAt: Date.now() }))
  await f.store.close()
  await fs.writeFile(f.file, JSON.stringify(legacy))
  const reopened = await Store.open(f.file)
  cleanups.push(async () => reopened.close())
  assert.ok(Buffer.byteLength(JSON.stringify(reopened.read().channels.lobby.messages)) <= 16 * 1024)
  assert.equal(reopened.read().channels.lobby.messages.at(-1)?.id, 200)
})

void test('n7 managers can withdraw invitations but members cannot', async () => {
  const f = await fixture()
  const owner = await f.guest('Owner')
  const target = await f.guest('Target')
  const team = await f.command(owner, 'team.create', { name: 'Private' })
  await f.command(owner, 'team.invite', { teamId: team.id, userId: target.user.id })
  await assert.rejects(f.command(target, 'team.uninvite', { teamId: team.id, userId: target.user.id }), /permission/i)
  await f.command(owner, 'team.uninvite', { teamId: team.id, userId: target.user.id })
  await assert.rejects(f.command(target, 'team.join', { teamId: team.id }), /invitation/i)
})

void test('n5 stale temporary files are replaced before writing private state and directory is synced on POSIX', async () => {
  const f = await fixture()
  await fs.writeFile(f.file + '.tmp', 'leftover', { mode: 0o666 })
  const originalOpen = fs.open
  const opened: string[] = []
  const spy = mock.method(fs, 'open', async (...args: Parameters<typeof fs.open>) => {
    opened.push(String(args[0]))
    return originalOpen(...args)
  })
  try {
    await f.guest('Private')
    if (process.platform !== 'win32') {
      assert.equal((await fs.stat(f.file)).mode & 0o777, 0o600)
      assert.ok(opened.includes(path.dirname(f.file)))
    }
    assert.ok(spy.mock.calls.some(call => call.arguments[1] === 'wx'))
  } finally { spy.mock.restore() }
})

void test('n5 directory-sync failure warns about durability and keeps memory consistent with the renamed file', async () => {
  const f = await fixture()
  const platform = Object.getOwnPropertyDescriptor(process, 'platform')!
  const originalOpen = fs.open
  const failure = mock.method(fs, 'open', async (...args: Parameters<typeof fs.open>) => {
    if (args[0] === path.dirname(f.file)) throw new Error('Directory sync unavailable')
    return originalOpen(...args)
  })
  const warning = mock.method(console, 'warn', () => {})
  Object.defineProperty(process, 'platform', { value: 'linux' })
  try {
    const guest = await f.guest('Committed')
    assert.equal(JSON.parse(await readFile(f.file, 'utf8')).users[guest.user.id].name, 'Committed')
    assert.equal(f.community.authenticate(guest.token).id, guest.user.id)
    assert.match(String(warning.mock.calls[0]?.arguments[0]), /durability/i)
  } finally {
    Object.defineProperty(process, 'platform', platform)
    failure.mock.restore()
    warning.mock.restore()
  }
})

type Fixture = Awaited<ReturnType<typeof fixture>>
// Fills both bounded cleanup queues so the next retirement has nowhere to be recorded.
async function fillCleanupQueues (f: Fixture) {
  await f.store.transact(s => {
    for (let i = 0; i < 1000; i++) s.retiredRooms.push(`${s.instanceId}_stale-${i}_${randomUUID()}`)
    s.removedParticipants = Array.from({ length: 1000 }, (_, i) => ({ room: `${s.instanceId}_stale-${i}_${randomUUID()}`, identity: randomUUID() }))
  })
  assert.equal(f.store.read().retiredRooms.length, 1000)
  assert.equal(f.store.read().removedParticipants?.length, 1000)
}
// Closes the writer and reopens the persisted snapshot, which runs validate() on disk contents.
async function reopenPersisted (f: Fixture) {
  await f.store.close()
  const reopened = await Store.open(f.file)
  cleanups.push(async () => reopened.close())
  return reopened
}
const act = async (f: Fixture, user: any, action: string, payload: Record<string, unknown> = {}) => {
  const cleanup = new Set<string>()
  const result = await f.community.execute(user.user.id, action, payload, { cleanup })
  return { result, cleanup }
}

void test('a full cleanup queue never rejects a ban', async () => {
  const f = await fixture()
  const owner = await f.guest('Owner')
  const member = await f.guest('Member')
  const team = await f.command(owner, 'team.create', { name: 'Ban queue', joinPolicy: 'open' })
  await f.command(member, 'team.join', { teamId: team.id })
  await f.store.transact(s => { s.channels[team.channelId].mediaIssued = true })
  await fillCleanupQueues(f)
  const { cleanup } = await act(f, owner, 'team.member', { teamId: team.id, userId: member.user.id, action: 'ban' })
  assert.ok(cleanup.has(CLEANUP_OVERFLOW))
  assert.ok(f.store.read().teams[team.id].banned.includes(member.user.id))
  assert.equal(f.community.canRead(member.user.id, team.channelId), false)
  await reopenPersisted(f)
})

void test('a full cleanup queue never rejects a kick', async () => {
  const f = await fixture()
  const owner = await f.guest('Owner')
  const member = await f.guest('Member')
  const team = await f.command(owner, 'team.create', { name: 'Kick queue', joinPolicy: 'open' })
  await f.command(member, 'team.join', { teamId: team.id })
  await f.store.transact(s => { s.channels[team.channelId].mediaIssued = true })
  await fillCleanupQueues(f)
  const { cleanup } = await act(f, owner, 'team.member', { teamId: team.id, userId: member.user.id, action: 'kick' })
  assert.ok(cleanup.has(CLEANUP_OVERFLOW))
  assert.equal(f.store.read().teams[team.id].members[member.user.id], undefined)
  assert.equal(f.community.canRead(member.user.id, team.channelId), false)
  await reopenPersisted(f)
})

void test('a full cleanup queue never rejects team deletion', async () => {
  const f = await fixture()
  const owner = await f.guest('Owner')
  const team = await f.command(owner, 'team.create', { name: 'Delete queue' })
  await f.store.transact(s => { s.channels[team.channelId].mediaIssued = true })
  await fillCleanupQueues(f)
  const { cleanup } = await act(f, owner, 'team.delete', { teamId: team.id })
  assert.ok(cleanup.has(CLEANUP_OVERFLOW))
  assert.equal(f.store.read().teams[team.id], undefined)
  assert.equal(f.store.read().channels[team.channelId], undefined)
  await reopenPersisted(f)
})

void test('a full cleanup queue never rejects channel deletion', async () => {
  const f = await fixture()
  const owner = await f.guest('Owner')
  const team = await f.command(owner, 'team.create', { name: 'Channel queue' })
  const extra = await f.command(owner, 'channel.create', { teamId: team.id, name: 'Extra' })
  await f.store.transact(s => { s.channels[extra.id].mediaIssued = true })
  await fillCleanupQueues(f)
  const { cleanup } = await act(f, owner, 'channel.delete', { channelId: extra.id })
  assert.ok(cleanup.has(CLEANUP_OVERFLOW))
  assert.equal(f.store.read().channels[extra.id], undefined)
  await reopenPersisted(f)
})

void test('a full cleanup queue never rejects leaving a team', async () => {
  const f = await fixture()
  const owner = await f.guest('Owner')
  const member = await f.guest('Member')
  const team = await f.command(owner, 'team.create', { name: 'Leave queue', joinPolicy: 'open' })
  await f.command(member, 'team.join', { teamId: team.id })
  await f.store.transact(s => { s.channels[team.channelId].mediaIssued = true })
  await fillCleanupQueues(f)
  const { cleanup } = await act(f, member, 'team.leave', { teamId: team.id })
  assert.ok(cleanup.has(CLEANUP_OVERFLOW))
  assert.equal(f.store.read().teams[team.id].members[member.user.id], undefined)
  assert.equal(f.community.canRead(member.user.id, team.channelId), false)
  await reopenPersisted(f)
})

void test('a full cleanup queue never rejects session revocation', async () => {
  const f = await fixture()
  const owner = await f.guest('Owner')
  const team = await f.command(owner, 'team.create', { name: 'Revoke queue' })
  await f.store.transact(s => { s.channels[team.channelId].mediaIssued = true; s.channels.lobby.mediaIssued = true })
  await fillCleanupQueues(f)
  const { cleanup } = await act(f, owner, 'session.revoke')
  assert.ok(cleanup.has(CLEANUP_OVERFLOW))
  assert.throws(() => f.community.authenticate(owner.token), /session/i)
  await reopenPersisted(f)
})

void test('a full cleanup queue never rejects recovery', async () => {
  const f = await fixture()
  const guest = await f.guest('Recovering')
  await f.store.transact(s => { s.channels.lobby.mediaIssued = true })
  await fillCleanupQueues(f)
  const cleanup = new Set<string>()
  const resumed: any = await f.community.execute(null, 'resume', { userId: guest.user.id, recoveryKey: guest.recoveryKey }, { cleanup })
  assert.ok(cleanup.has(CLEANUP_OVERFLOW))
  assert.equal(f.community.authenticate(resumed.token).id, guest.user.id)
  assert.throws(() => f.community.authenticate(guest.token), /session/i)
  await reopenPersisted(f)
})

void test('session.revoke rotates private team rooms and queues the old room for retirement', async () => {
  const f = await fixture()
  const owner = await f.guest('Owner')
  const team = await f.command(owner, 'team.create', { name: 'Private rotate' })
  await f.store.transact(s => { s.channels[team.channelId].mediaIssued = true })
  const previousEpoch = f.store.read().channels[team.channelId].epoch
  await f.command(owner, 'session.revoke')
  const channel = f.store.read().channels[team.channelId]
  assert.notEqual(channel.epoch, previousEpoch)
  assert.equal(channel.mediaIssued, false)
  assert.ok(f.store.read().retiredRooms.some(room => room.endsWith('_' + previousEpoch)))
})
