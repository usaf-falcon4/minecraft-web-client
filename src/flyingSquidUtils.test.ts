import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { disconnect, saveServer, worldLeaveState } from './flyingSquidUtils'
import { activeModalStack } from './globalState'
import { showOptionsModal } from './react/SelectOption'
import { createStoredHandle, storePendingWrites } from './storageWrites'

// the interface around saving: these load the whole app
vi.mock('./appStatus', () => ({ setLoadingScreenStatus: vi.fn() }))
vi.mock('./loadSave', () => ({ fsState: { isReadonly: false } }))
vi.mock('./react/NotificationProvider', () => ({ showNotification: vi.fn() }))
vi.mock('./globalState', async () => {
  const { proxy } = await import('valtio')
  return { activeModalStack: proxy([] as Array<{ reactType: string }>) }
})
vi.mock('./react/SelectOption', () => ({ showOptionsModal: vi.fn() }))

/** A promise settled by hand. */
const deferred = () => {
  let resolve!: () => void
  const promise = new Promise<void>(done => { resolve = done })
  return { promise, resolve }
}

const succeed = async () => {}
const fail = (message: string) => async () => { throw new Error(message) }

const serverWith = (parts: Record<string, unknown>) => {
  const server = {
    players: [] as unknown[],
    writeLevelDat: vi.fn(succeed),
    worlds: {} as Record<string, { saveNow: () => Promise<void> }>,
    ...parts
  }
  vi.stubGlobal('localServer', server)
  return server
}

/** Lets everything that does not wait for the test run. */
const settleDown = async () => new Promise(resolve => { setTimeout(resolve, 10) })

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('saving a single-player world', () => {
  test('a part that fails is reported only once the other parts have finished writing', async () => {
    const nether = deferred()
    const portals = deferred()
    serverWith({
      worlds: { overworld: { saveNow: fail('storage is full') }, nether: { saveNow: async () => nether.promise } },
      savePortals: async () => portals.promise
    })

    let outcome: unknown = 'saving'
    const done = saveServer().catch(err => { outcome = err })
    await settleDown()
    expect(outcome).toBe('saving')
    nether.resolve()
    await settleDown()
    expect(outcome).toBe('saving')
    portals.resolve()
    await done

    expect(outcome).toMatchObject({ message: 'storage is full' })
  })

  test('what the other parts wrote reaches storage although one failed', async () => {
    const store = vi.fn(succeed)
    const region = createStoredHandle('/data/r.0.0.mca', 1, store)
    serverWith({
      worlds: {
        overworld: { saveNow: fail('chunk too large') },
        nether: { saveNow: async () => region.write(succeed) }
      }
    })

    await expect(saveServer()).rejects.toThrow('chunk too large')

    expect(store).toHaveBeenCalled()
    expect(region.changed).toBe(false)
  })

  test('an open file that cannot be stored is reported only once the other files are stored', async () => {
    const slow = deferred()
    let full = true
    const broken = createStoredHandle('/data/r.1.0.mca', 2, async () => {
      if (full) throw new Error('quota exceeded')
    })
    const other = createStoredHandle('/data/r.2.0.mca', 3, async () => slow.promise)
    await broken.write(succeed)
    await other.write(succeed)

    let outcome: unknown = 'storing'
    const done = storePendingWrites().catch(err => { outcome = err })
    await settleDown()
    expect(outcome).toBe('storing')
    slow.resolve()
    await done

    expect(outcome).toMatchObject({ message: 'quota exceeded' })
    // stored once there is room again, so nothing stays pending
    full = false
    await storePendingWrites()
    expect(broken.changed).toBe(false)
  })

  test('chunks are saved although level.dat could not be written', async () => {
    const saveNow = vi.fn(succeed)
    serverWith({ writeLevelDat: fail('level.dat failed'), worlds: { overworld: { saveNow } } })

    await expect(saveServer()).rejects.toThrow('level.dat failed')

    expect(saveNow).toHaveBeenCalledTimes(1)
  })
})

/** The question on screen: choosing answers and closes it, as the list of choices does. */
const questions = () => {
  const asked: Array<{ options: string[], choose: (option: string) => void }> = []
  vi.mocked(showOptionsModal).mockImplementation(async (_title, options) => {
    activeModalStack.push({ reactType: 'general-select' })
    return new Promise<any>(resolve => {
      asked.push({
        options,
        choose (option) {
          resolve(option)
          activeModalStack.pop()
        }
      })
    })
  })
  return asked
}

describe('leaving a single-player world', () => {
  let reload: ReturnType<typeof vi.fn>
  let quit: ReturnType<typeof vi.fn>

  const world = (saveNow: () => Promise<void>) => {
    quit = vi.fn(succeed)
    serverWith({ quit, worlds: { overworld: { saveNow } } })
  }

  beforeEach(() => {
    reload = vi.fn()
    vi.stubGlobal('location', { href: 'http://localhost/', reload })
    vi.stubGlobal('window', { location: { pathname: '/' }, history: { replaceState: vi.fn() } })
    vi.stubGlobal('bot', { end: vi.fn() })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(showOptionsModal).mockReset()
    activeModalStack.splice(0)
    worldLeaveState.step = null
  })

  test('a world that saved is left without a question', async () => {
    world(succeed)

    await expect(disconnect()).resolves.toBe(true)

    expect(showOptionsModal).not.toHaveBeenCalled()
    expect(quit).toHaveBeenCalled()
    expect(reload).toHaveBeenCalled()
  })

  test('after a failed save nothing is left until the player picks leaving, which is not the first choice', async () => {
    world(fail('storage is full'))
    const asked = questions()

    const left = disconnect()
    await settleDown()
    expect(asked[0]!.options).toEqual(['Stay in world', 'Leave without saving'])
    expect(quit).not.toHaveBeenCalled()
    expect(reload).not.toHaveBeenCalled()
    asked[0]!.choose('Leave without saving')

    await expect(left).resolves.toBe(true)
    expect(quit).toHaveBeenCalled()
    expect(reload).toHaveBeenCalled()
  })

  test.each([
    ['picking to stay', (choose: (option: string) => void) => choose('Stay in world')],
    ['closing the question', () => activeModalStack.pop()]
  ])('%s keeps the world open, and leaving can be tried again', async (_name, answer) => {
    world(fail('storage is full'))
    const asked = questions()

    const left = disconnect()
    await settleDown()
    answer(asked[0]!.choose)

    await expect(left).resolves.toBe(false)
    expect(quit).not.toHaveBeenCalled()
    expect(reload).not.toHaveBeenCalled()
    expect(worldLeaveState.step).toBe(null)
    void disconnect()
    await settleDown()
    expect(asked).toHaveLength(2)
    asked[1]!.choose('Stay in world')
    await settleDown()
  })

  test('asking to leave again while the question is open does not ask twice', async () => {
    world(fail('storage is full'))
    const asked = questions()

    const first = disconnect()
    await settleDown()
    const second = disconnect()
    await settleDown()
    asked[0]!.choose('Stay in world')

    await expect(Promise.all([first, second])).resolves.toEqual([false, false])
    expect(asked).toHaveLength(1)
  })
})
