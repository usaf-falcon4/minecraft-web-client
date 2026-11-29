import { describe, expect, it, vi } from 'vitest'
import {
  beginConnectAttempt,
  endConnectAttempt,
  isConnectAttemptLoading,
  quickReconnectAttempt,
  reportRefusedConnect,
  runConnectAttempt
} from './connectAttempt'

describe('connect attempt guard', () => {
  it('refuses a second attempt while the first one is loading, and allows one again after it ends', () => {
    const first = beginConnectAttempt()
    expect(first).toBeDefined()
    expect(isConnectAttemptLoading()).toBe(true)

    // a reconnect pressed during a slow mesher preload must not start a second server or bot
    expect(beginConnectAttempt()).toBeUndefined()
    expect(isConnectAttemptLoading()).toBe(true)

    endConnectAttempt(first)
    expect(isConnectAttemptLoading()).toBe(false)
    const second = beginConnectAttempt()
    expect(second).toBeDefined()
    endConnectAttempt(second)
  })

  it('a finished attempt releasing late does not release a newer attempt', () => {
    const old = beginConnectAttempt()
    endConnectAttempt(old)

    const current = beginConnectAttempt()
    // a stale release from the old attempt (for example a late error handler) must leave the current guard in place
    endConnectAttempt(old)
    expect(isConnectAttemptLoading()).toBe(true)
    expect(beginConnectAttempt()).toBeUndefined()

    endConnectAttempt(current)
    expect(isConnectAttemptLoading()).toBe(false)
  })

  it('tells the player when a connect is refused because an attempt is loading', () => {
    const show = vi.fn()
    const attempt = beginConnectAttempt()
    reportRefusedConnect(show)
    expect(show).toHaveBeenCalledTimes(1)
    expect(show.mock.calls[0][0]).toMatch(/already connecting/i)
    endConnectAttempt(attempt)
  })
})

describe('runConnectAttempt', () => {
  // the sync steps connect() runs after taking the guard and before its error listeners exist
  const earlySteps = ['parseServerAddress', 'updateServerConnectionHistory', 'createFullScreenProgressReporter', 'getProxiesData', 'maybeCleanupAfterDisconnect'] as const

  it.each(earlySteps)('a throw in %s releases the guard, so a later connect is allowed', async (step) => {
    const show = vi.fn()
    await expect(runConnectAttempt(async () => {
      throw new Error(`${step} failed`)
    }, show)).rejects.toThrow(`${step} failed`)
    expect(isConnectAttemptLoading()).toBe(false)

    const later = vi.fn(async (release: () => void) => {
      release()
    })
    await runConnectAttempt(later, show)
    expect(later).toHaveBeenCalledTimes(1)
    expect(isConnectAttemptLoading()).toBe(false)
  })

  it('a refused connect runs no body, shows the notice and changes nothing', async () => {
    const show = vi.fn()
    const holder = beginConnectAttempt()
    const body = vi.fn(async () => {})
    await runConnectAttempt(body, show)
    expect(body).not.toHaveBeenCalled()
    expect(show).toHaveBeenCalledTimes(1)
    expect(isConnectAttemptLoading()).toBe(true)
    endConnectAttempt(holder)
  })

  it('keeps the guard while the body is still loading, and releases it through the release it was given', async () => {
    let release: (() => void) | undefined
    await runConnectAttempt(async (releaseAttempt) => {
      release = releaseAttempt
    }, vi.fn())
    // body returned, but the game has not loaded yet
    expect(isConnectAttemptLoading()).toBe(true)
    release!()
    expect(isConnectAttemptLoading()).toBe(false)
  })

  it('a late throw from an old attempt does not release a newer attempt', async () => {
    // the old attempt is released by its session end, then a newer attempt takes the guard
    let releaseOld: (() => void) | undefined
    let failOld: ((err: Error) => void) | undefined
    const oldAttempt = runConnectAttempt(async (releaseAttempt) => {
      releaseOld = releaseAttempt
      await new Promise<void>((_, reject) => { failOld = reject })
    }, vi.fn())
    releaseOld!()

    let releaseNew: (() => void) | undefined
    await runConnectAttempt(async (releaseAttempt) => {
      releaseNew = releaseAttempt
    }, vi.fn())
    expect(isConnectAttemptLoading()).toBe(true)

    // the old body fails late; its catch must not clear the guard held by the newer attempt
    failOld!(new Error('late failure of the old attempt'))
    await expect(oldAttempt).rejects.toThrow('late failure')
    expect(isConnectAttemptLoading()).toBe(true)
    expect(beginConnectAttempt()).toBeUndefined()

    releaseNew!()
    expect(isConnectAttemptLoading()).toBe(false)
  })
})

describe('exit paths of a connect attempt', () => {
  // each exit mirrors what connect() does at that point: it calls the release it was given and returns
  const exits = {
    'proxy failure': (release: () => void) => release(),
    'setup error through handleError': (release: () => void) => release(),
    'kicked': (release: () => void) => release(),
    'early displayWorld return': (release: () => void) => release(),
    'game loaded': (release: () => void) => release()
  }

  it.each(Object.entries(exits))('%s ends with the guard released and quick reconnect dispatching', async (_name, exit) => {
    const dispatch = vi.fn()
    const show = vi.fn()
    const reset = vi.fn()
    const lastOptions = { server: 'localhost' }
    let release: (() => void) | undefined
    await runConnectAttempt(async (releaseAttempt) => {
      release = releaseAttempt
    }, show)
    if (!release) throw new Error('the attempt body did not run')
    exit(release)

    expect(isConnectAttemptLoading()).toBe(false)
    quickReconnectAttempt({ lastOptions, show, reset, dispatch })
    expect(dispatch).toHaveBeenCalledWith(lastOptions)
    expect(show).not.toHaveBeenCalled()
  })
})

describe('quickReconnectAttempt', () => {
  it('shows the refusal notice and does not dispatch connect while an attempt is loading', () => {
    const dispatch = vi.fn()
    const show = vi.fn()
    const reset = vi.fn()
    const attempt = beginConnectAttempt()
    quickReconnectAttempt({ lastOptions: { server: 'localhost' }, show, reset, dispatch })
    expect(dispatch).not.toHaveBeenCalled()
    expect(reset).not.toHaveBeenCalled()
    expect(show).toHaveBeenCalledTimes(1)
    expect(show.mock.calls[0][0]).toMatch(/already connecting/i)
    endConnectAttempt(attempt)
  })

  it('does nothing without earlier connect options', () => {
    const dispatch = vi.fn()
    const show = vi.fn()
    quickReconnectAttempt({ lastOptions: undefined, show, reset: vi.fn(), dispatch })
    expect(dispatch).not.toHaveBeenCalled()
    expect(show).not.toHaveBeenCalled()
  })
})
