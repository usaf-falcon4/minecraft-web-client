import { describe, expect, it } from 'vitest'
import { beginConnectAttempt, endConnectAttempt, isConnectAttemptLoading } from './connectAttempt'

describe('connect attempt guard', () => {
  it('refuses a second attempt while the first one is loading, and allows one again after it ends', () => {
    endConnectAttempt()
    expect(beginConnectAttempt()).toBe(true)
    expect(isConnectAttemptLoading()).toBe(true)

    // a reconnect pressed during a slow mesher preload must not start a second server or bot
    expect(beginConnectAttempt()).toBe(false)
    expect(isConnectAttemptLoading()).toBe(true)

    endConnectAttempt()
    expect(isConnectAttemptLoading()).toBe(false)
    expect(beginConnectAttempt()).toBe(true)
    endConnectAttempt()
  })
})
