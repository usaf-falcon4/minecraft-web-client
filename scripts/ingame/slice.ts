// Five-step local slice: bind a closed package, register one object, persist, toggle, replay.
// Logic objects without a trace stop at register. A fixture trace is not a Java capture.

export type Kind = 'cube' | 'sound' | 'skin' | 'effect' | 'logic'
export type Feature = 'voltz' | 'off'
export type CardStatus = 'in-game' | 'needs-trace'

export interface Trace {
  scenarioId: string
  /** sha256 of the recorded observation, not of a class file. */
  digest: string
  slots: number
  refusesWhenFull: true
  /** True only after reference-rig has collected this digest from the Java client. */
  fromJava: boolean
}

export interface Subject {
  id: string
  kind: Kind
  /** path -> sha256 of the closed package bytes. */
  files: Record<string, string>
  trace?: Trace
}

export interface PackageSnapshot {
  id: string
  files: Record<string, string>
}

export interface Placed {
  subjectId: string
  kind: Kind
  inert: boolean
  traceDigest: string | null
  slots: number | null
  fromJava: boolean
}

export interface SliceWorld {
  feature: Feature
  bound: PackageSnapshot | null
  placed: Placed[]
  save: { feature: Feature, placed: Placed[] } | null
  steps: string[]
}

export interface LedgerCard {
  id: string
  kind: Kind
  status: CardStatus
  detail: string
}

export function emptyWorld (): SliceWorld {
  return { feature: 'voltz', bound: null, placed: [], save: null, steps: [] }
}

function requireBound (world: SliceWorld, subject: Subject) {
  if (!world.bound) throw new Error('register: nothing bound')
  for (const [path, hash] of Object.entries(subject.files)) {
    if (world.bound.files[path] !== hash) throw new Error(`bind: ${subject.id} missing ${path}`)
  }
}

export function bind (world: SliceWorld, pkg: PackageSnapshot, subject: Subject): void {
  for (const [path, hash] of Object.entries(subject.files)) {
    if (pkg.files[path] !== hash) throw new Error(`bind: ${subject.id} missing ${path}`)
  }
  world.bound = { id: pkg.id, files: { ...pkg.files } }
  world.steps.push(`bind:${subject.id}`)
}

export function register (world: SliceWorld, subject: Subject): void {
  requireBound(world, subject)
  if (subject.kind === 'logic' && !subject.trace) throw new Error(`needs-trace: ${subject.id}`)
  if (world.placed.some(placed => placed.subjectId === subject.id)) throw new Error(`register: duplicate ${subject.id}`)
  world.placed.push({
    subjectId: subject.id,
    kind: subject.kind,
    inert: world.feature === 'off',
    traceDigest: subject.trace?.digest ?? null,
    slots: subject.trace?.slots ?? null,
    fromJava: subject.trace?.fromJava ?? false,
  })
  world.steps.push(`register:${subject.id}`)
}

export function persist (world: SliceWorld): void {
  const snapshot = { feature: world.feature, placed: world.placed.map(placed => ({ ...placed })) }
  const raw = JSON.stringify(snapshot)
  const reloaded = JSON.parse(raw) as SliceWorld['save']
  if (JSON.stringify(reloaded) !== raw) throw new Error('persist: reload mismatch')
  world.save = reloaded
  world.steps.push('persist')
}

export function toggle (world: SliceWorld): void {
  world.feature = 'off'
  for (const placed of world.placed) placed.inert = true
  if (world.placed.some(placed => !placed.inert)) throw new Error('toggle: still active while off')
  world.feature = 'voltz'
  for (const placed of world.placed) placed.inert = false
  if (world.save) world.save.feature = 'voltz'
  world.steps.push('toggle')
}

export function replay (pkg: PackageSnapshot, subjects: readonly Subject[], first: SliceWorld): SliceWorld {
  const second = emptyWorld()
  for (const subject of subjects) {
    try {
      bind(second, pkg, subject)
      register(second, subject)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      if (!message.startsWith('needs-trace:')) throw error
      second.steps.push(message)
    }
  }
  persist(second)
  toggle(second)
  for (const placed of first.placed) {
    const again = second.placed.find(item => item.subjectId === placed.subjectId)
    if (!again || again.traceDigest !== placed.traceDigest || again.slots !== placed.slots || again.kind !== placed.kind) {
      throw new Error(`replay: ${placed.subjectId} diverged`)
    }
  }
  const blocked = subjects.filter(subject => subject.kind === 'logic' && !subject.trace).map(subject => subject.id)
  for (const id of blocked) {
    if (!second.steps.some(step => step === `needs-trace: ${id}`)) throw new Error(`replay: ${id} was registered without a trace`)
  }
  second.steps.push('replay')
  return second
}

export function cardsFor (subjects: readonly Subject[], world: SliceWorld): LedgerCard[] {
  return subjects.map(subject => {
    const placed = world.placed.find(item => item.subjectId === subject.id)
    if (!placed) {
      return { id: subject.id, kind: subject.kind, status: 'needs-trace', detail: 'No Java trace. Register stops here.' }
    }
    if (subject.kind === 'logic' && subject.trace && !subject.trace.fromJava) {
      return {
        id: subject.id,
        kind: subject.kind,
        status: 'in-game',
        detail: `Fixture trace ${subject.trace.scenarioId}: ${subject.trace.slots} slots, full chest refused. Replace the digest with a reference-rig capture before this counts as Java behavior.`,
      }
    }
    if (subject.kind === 'logic' && subject.trace?.fromJava) {
      return { id: subject.id, kind: subject.kind, status: 'in-game', detail: `${subject.trace.scenarioId}: ${subject.trace.slots} slots from the Java trace ${subject.trace.digest.slice(0, 12)}.` }
    }
    const noun = { cube: 'Textured cube', sound: 'Sound event', skin: 'Player skin slot', effect: 'Particle effect', logic: 'Logic' }[subject.kind]
    return { id: subject.id, kind: subject.kind, status: 'in-game', detail: `${noun}. Saved, toggled, and replayed.` }
  })
}

const FILE = {
  front: 'aa250f681f15c856eab9c696014516b00e637a7947d7c85c4cd65bd63447f18f',
  side: '66f0514301f40954d81199b1ddac9741b6f1a3f3f6ba9abd5de1a007e5bc8a80',
  top: 'a2eb00dbb6d92999947c4d8ba96273616499074ab6f77b6bde81a02e3a91da89',
  sound: 'ea0878996794f4e190a480748d1f8692e24d4727be16fd7463b18b238a054e65',
  skin: '13c02ba34d70ad04688e99a674294fb9fafc40f3de64ed6c6c3dbb752d8237ca',
  spark: 'bcdc1cd1693c1ccfb59167d90caf7407f585aca30ea5fa010020314b0e313d6c',
  model: '1613323cf30ae4d9120111d7ac95be357a2ae524b57ca12c21d4858d891b9df1',
  trace: '653bda50e7b99720cbc2fcca77820885433a4a9d5a9bd32cad89a056fa93a78a',
} as const

/** Strings whose sha256 is FILE.*. Tests re-hash them so the literals cannot drift. */
export const FIXTURE_TEXT: Record<keyof typeof FILE, string> = {
  front: 'copper-front',
  side: 'copper-side',
  top: 'copper-top',
  sound: 'chest-open-event',
  skin: 'skin-64x64-wide',
  spark: 'particle-spark-4',
  model: 'iron-chest-model',
  trace: 'iron-chest-trace-v1',
}

export const DEMO_PACKAGE: PackageSnapshot = {
  id: 'fixture:voltz-slice',
  files: {
    'textures/copper_front.png': FILE.front,
    'textures/copper_side.png': FILE.side,
    'textures/copper_top.png': FILE.top,
    'sounds/chestopen.ogg': FILE.sound,
    'skins/wide.png': FILE.skin,
    'particles/spark.json': FILE.spark,
    'models/iron_chest.json': FILE.model,
  },
}

export const DEMO_SUBJECTS: readonly Subject[] = [
  { id: 'voltz:cube/copper-chest', kind: 'cube', files: { 'textures/copper_front.png': FILE.front, 'textures/copper_side.png': FILE.side, 'textures/copper_top.png': FILE.top } },
  { id: 'voltz:sound/chest-open', kind: 'sound', files: { 'sounds/chestopen.ogg': FILE.sound } },
  { id: 'voltz:skin/wide', kind: 'skin', files: { 'skins/wide.png': FILE.skin } },
  { id: 'voltz:effect/spark', kind: 'effect', files: { 'particles/spark.json': FILE.spark } },
  { id: 'voltz:logic/iron-chest', kind: 'logic', files: { 'models/iron_chest.json': FILE.model } },
  {
    id: 'voltz:logic/iron-chest-slots',
    kind: 'logic',
    files: { 'models/iron_chest.json': FILE.model },
    trace: { scenarioId: 'fixture:iron-chest-slots', digest: FILE.trace, slots: 45, refusesWhenFull: true, fromJava: false },
  },
]

export interface Ladder {
  world: SliceWorld
  replayed: SliceWorld
  cards: LedgerCard[]
}

export function runLadder (subjects: readonly Subject[] = DEMO_SUBJECTS, pkg: PackageSnapshot = DEMO_PACKAGE): Ladder {
  const world = emptyWorld()
  for (const subject of subjects) {
    bind(world, pkg, subject)
    try {
      register(world, subject)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      if (!message.startsWith('needs-trace:')) throw error
      world.steps.push(message)
    }
  }
  persist(world)
  toggle(world)
  const replayed = replay(pkg, subjects, world)
  return { world, replayed, cards: cardsFor(subjects, world) }
}
