/**
 * The connect attempt that is loading: from the start of `connect` until the game loads or the attempt fails or ends. While one
 * is loading, a reconnect (for example the R key on the loading screen) is refused, so a second server or bot cannot be started
 * in the same world. Every exit of `connect` releases its own attempt, and a token ties a release to the attempt it came from,
 * so a late release from a finished attempt cannot clear the guard of a newer one.
 */
let activeAttempt: symbol | undefined

export type ConnectAttemptToken = symbol

export const isConnectAttemptLoading = () => activeAttempt !== undefined

/** returns the token of the new attempt, or undefined and changes nothing when an attempt is already loading */
export const beginConnectAttempt = (): ConnectAttemptToken | undefined => {
  if (activeAttempt) return undefined
  activeAttempt = Symbol('connect attempt')
  return activeAttempt
}

/** releases the guard when `attempt` is still the loading one; does nothing for a finished or unknown attempt */
export const endConnectAttempt = (attempt: ConnectAttemptToken | undefined) => {
  if (attempt !== undefined && attempt === activeAttempt) activeAttempt = undefined
}

export const refusedConnectNotice = {
  message: 'Already connecting',
  subMessage: 'Wait for the loading screen to finish before connecting again.',
} as const

/** tells the player that a connect was refused because an attempt is loading, through `show` (the notification helper) */
export const reportRefusedConnect = (show: (message: string, subMessage: string) => void) => {
  show(refusedConnectNotice.message, refusedConnectNotice.subMessage)
}
