import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { responsiveTimeout } from './responsiveTimeout'

/** the page's monotonic clock, moved by hand together with the fake timers */
let now = 0

beforeEach(() => {
  now = 0
  vi.useFakeTimers()
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  setVisibility('visible')
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** the page's visibility, as the timeout reads it from `document` */
const setVisibility = (visibilityState: 'visible' | 'hidden') => {
  vi.stubGlobal('document', { visibilityState })
}

/** a running page: the clock moves 250 ms per tick */
const runFor = async (ms: number) => {
  for (let passed = 0; passed < ms; passed += 250) {
    now += 250
    await vi.advanceTimersByTimeAsync(250)
  }
}

/** a hidden tab whose timers fire about once a minute: each wake-up finds the clock a minute further on */
const hiddenTabWakeUp = async () => {
  now += 60_000
  await vi.advanceTimersToNextTimerAsync()
}

describe('responsiveTimeout', () => {
  it('expires after its time on a running page', async () => {
    const onExpire = vi.fn()
    responsiveTimeout(5000, onExpire)

    await runFor(4500)
    expect(onExpire).not.toHaveBeenCalled()
    await runFor(1000)
    expect(onExpire).toHaveBeenCalledTimes(1)
  })

  it('expires on real elapsed time in a hidden tab, not one second per wake-up', async () => {
    setVisibility('hidden')
    const onExpire = vi.fn()
    responsiveTimeout(90_000, onExpire)

    // 90 s is two minutes of wake-ups in a hidden tab; the old code needed about 90 of them (over an hour)
    for (let wakeUp = 0; wakeUp < 4 && !onExpire.mock.calls.length; wakeUp++) {
      await hiddenTabWakeUp()
    }
    await vi.advanceTimersByTimeAsync(1000)
    expect(onExpire).toHaveBeenCalledTimes(1)
    expect(now).toBeLessThan(5 * 60_000)
  })

  it('does not expire early after a 10 minute sleep on a visible page', async () => {
    const onExpire = vi.fn()
    responsiveTimeout(90_000, onExpire)

    // 40 s counted, then the laptop sleeps for 10 minutes; the sleep must count as at most one second, not 60 s
    await runFor(40_000)
    now += 10 * 60_000
    await vi.advanceTimersToNextTimerAsync()
    await vi.advanceTimersByTimeAsync(1000)
    expect(onExpire).not.toHaveBeenCalled()

    // the timeout still expires on its own time once the page runs again
    await runFor(60_000)
    expect(onExpire).toHaveBeenCalledTimes(1)
  })

  it('does not expire before its time when the wake-ups are not overdue', async () => {
    const onExpire = vi.fn()
    responsiveTimeout(90_000, onExpire)

    await runFor(60_000)
    expect(onExpire).not.toHaveBeenCalled()
  })

  it('does not count more than one capped gap for a long freeze', async () => {
    const onExpire = vi.fn()
    responsiveTimeout(90_000, onExpire)

    // one wake-up after 10 minutes frozen: only the capped gap is counted, so the timeout is not over yet
    now += 10 * 60_000
    await vi.advanceTimersToNextTimerAsync()
    await vi.advanceTimersByTimeAsync(1000)
    expect(onExpire).not.toHaveBeenCalled()
  })

  it('can be cancelled before it expires', async () => {
    const onExpire = vi.fn()
    const cancel = responsiveTimeout(5000, onExpire)

    cancel()
    await runFor(10_000)
    expect(onExpire).not.toHaveBeenCalled()
  })
})
