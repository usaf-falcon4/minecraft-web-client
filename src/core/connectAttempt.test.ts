import { describe, expect, it, vi } from 'vitest'
import { beginConnectAttempt, endConnectAttempt, isConnectAttemptLoading, reportRefusedConnect } from './connectAttempt'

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
