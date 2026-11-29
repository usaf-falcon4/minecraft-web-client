import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import flyingSquidEvents from './flyingSquidEvents'
import { saveServerInBackground } from './flyingSquidUtils'
import { watchUnloadForCleanup } from './gameUnload'
import { miscUiState } from './globalState'

// the interface around the session: these load the whole app
vi.mock('./globalState', async () => {
  const { proxy } = await import('valtio')
  return {
    miscUiState: proxy({ gameLoaded: false, hadConnected: false, loadedDataVersion: null as string | null, disconnectedCleanup: null as object | null }),
    showModal: vi.fn()
  }
})
vi.mock('./flyingSquidUtils', () => ({ saveServerInBackground: vi.fn() }))
vi.mock('./optionsStorage', () => ({ options: { singleplayerAutoSave: false } }))
vi.mock('./react/Chat', () => ({ chatInputValueGlobal: { value: '' } }))
vi.mock('./react/NotificationProvider', () => ({ showNotification: vi.fn() }))

const saves = () => vi.mocked(saveServerInBackground).mock.calls.length
const pass = async (seconds: number) => vi.advanceTimersByTimeAsync(seconds * 1000)

/** Starts a single-player world as connect() does: the state changes several times before the game counts as loaded. */
const startWorld = async () => {
  flyingSquidEvents()
  miscUiState.loadedDataVersion = '1.21.4'
  await pass(1)
  miscUiState.hadConnected = true
  await pass(1)
}

/** What the app records when a session ends without the page reloading. */
const sessionEnded = () => ({ callback () {}, date: Date.now(), wasConnected: false })

beforeEach(async () => {
  vi.useFakeTimers()
  vi.stubGlobal('localServer', { on: vi.fn(), warps: [] })
})

afterEach(async () => {
  // ends whatever the test left running
  miscUiState.disconnectedCleanup = sessionEnded()
  await pass(0)
  Object.assign(miscUiState, { gameLoaded: false, hadConnected: false, loadedDataVersion: null, disconnectedCleanup: null })
  await pass(0)
  vi.mocked(saveServerInBackground).mockClear()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('saving a single-player world on a timer', () => {
  // every change of the state while the game was not loaded yet ran the cleanups, which stopped the timer before the world appeared
  test('goes on after a world has loaded', async () => {
    await startWorld()
    miscUiState.gameLoaded = true

    await pass(90)

    expect(saves()).toBe(4) // at the start, then every 30 s
  })

  test('stops when the loaded world is left', async () => {
    await startWorld()
    miscUiState.gameLoaded = true
    await pass(30)
    miscUiState.gameLoaded = false
    await pass(0)
    const before = saves()

    await pass(120)

    expect(saves()).toBe(before)
  })

  test('stops when the session ends before the world loaded, and the next world saves on its own', async () => {
    await startWorld()
    miscUiState.disconnectedCleanup = sessionEnded()
    await pass(0)
    const before = saves()
    await pass(120)
    expect(saves()).toBe(before)

    // a quick reconnect starts the next world while the last session's record is still there
    await startWorld()
    miscUiState.gameLoaded = true
    await pass(60)

    expect(saves()).toBe(before + 3)
  })
})

describe('cleaning up after a session', () => {
  test('runs each cleanup once, and also when the game loads and unloads before anyone is told', async () => {
    const cleanup = vi.fn()
    watchUnloadForCleanup(cleanup)

    miscUiState.gameLoaded = true
    miscUiState.gameLoaded = false
    await pass(0)
    miscUiState.disconnectedCleanup = sessionEnded()
    await pass(0)

    expect(cleanup).toHaveBeenCalledTimes(1)
  })
  test('keeps the next session cleanups for its own end, whatever the old record and the loading world do', async () => {
    const first = vi.fn()
    const second = vi.fn()
    watchUnloadForCleanup(first)
    miscUiState.disconnectedCleanup = sessionEnded()
    await pass(0)
    expect(first).toHaveBeenCalledTimes(1)

    // the next connect clears the old record, then the new world changes the state while it loads
    watchUnloadForCleanup(second)
    miscUiState.disconnectedCleanup = null
    miscUiState.loadedDataVersion = '1.21.4'
    miscUiState.hadConnected = true
    await pass(0)
    expect(second).not.toHaveBeenCalled()

    miscUiState.gameLoaded = true
    await pass(0)
    miscUiState.disconnectedCleanup = sessionEnded()
    await pass(0)
    expect(second).toHaveBeenCalledTimes(1)
    expect(first).toHaveBeenCalledTimes(1)
  })
})
