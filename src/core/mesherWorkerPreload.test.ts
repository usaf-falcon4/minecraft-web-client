import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { preloadMesherWorkerScript } from './mesherWorkerPreload'

/** the page's monotonic clock, moved by hand so that a frozen page can be told apart from a running one */
let now = 0

class SilentWorker {
  static last: SilentWorker
  listeners: Record<string, (event: any) => void> = {}
  terminated = false
  constructor () { SilentWorker.last = this }
  addEventListener (type: string, listener: (event: any) => void) { this.listeners[type] = listener }
  removeEventListener () {}
  postMessage () {}
  terminate () { this.terminated = true }
  reply () { this.listeners.message!({ data: { type: 'mc-web-pong' } }) }
}

/** runs the page for `ms`: the clock and the timers move together */
const run = async (ms: number) => {
  for (let passed = 0; passed < ms; passed += 250) {
    now += 250
    await vi.advanceTimersByTimeAsync(250)
  }
}

const start = async (options?: Parameters<typeof preloadMesherWorkerScript>[0]) => {
  const state: { done: boolean, error?: any } = { done: false }
  void preloadMesherWorkerScript(options).then(() => { state.done = true }, error => { state.error = error })
  await run(250) // the script is fetched and the worker created
  return state
}

beforeEach(() => {
  now = 0
  vi.useFakeTimers()
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.stubGlobal('document', { baseURI: 'http://localhost/' })
  vi.stubGlobal('Worker', SilentWorker)
  vi.stubGlobal('fetch', async () => new Response('self.onmessage = () => {}', { headers: { 'content-type': 'text/javascript' } }))
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('starting the mesher worker', () => {
  it('waits for a slow worker and says once that it is slow', async () => {
    const onSlow = vi.fn()
    const state = await start({ onSlow })

    await run(45_000)
    expect(state).toEqual({ done: false })
    expect(onSlow).toHaveBeenCalledTimes(1)

    SilentWorker.last.reply()
    await run(250)
    expect(state).toEqual({ done: true })
    expect(SilentWorker.last.terminated).toBe(true)
  })

  it('does not count time in which the page was frozen', async () => {
    const state = await start({ pingTimeoutMs: 5000 })

    // frozen for a minute: when the page runs again, the overdue timer comes before the reply that arrived meanwhile
    now += 60_000
    await vi.advanceTimersToNextTimerAsync()
    expect(state).toEqual({ done: false })

    SilentWorker.last.reply()
    await run(250)
    expect(state).toEqual({ done: true })
  })

  it('reports a worker that never replies', async () => {
    const state = await start()

    await run(89_000)
    expect(state.error).toBeUndefined()
    await run(2000)
    expect(state.error?.failure).toEqual({ phase: 'ping', code: 'timeout' })
    expect(SilentWorker.last.terminated).toBe(true)
  })

  it('reports a script that fails to start at once', async () => {
    const state = await start()

    SilentWorker.last.listeners.error!({ message: 'SyntaxError' })
    await run(250)
    expect(state.error?.failure).toEqual({ phase: 'worker', code: 'script-error', message: 'SyntaxError' })
  })
})
