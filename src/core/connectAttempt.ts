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

/** shows a notification (the notification helper, or a stand-in in tests) */
type ShowNotice = (message: string, subMessage: string) => void

/**
 * Runs one connect attempt under the guard. When an attempt is already loading the notice is shown and `body` does not run.
 * Otherwise `body` receives the release of this attempt and calls it on every exit that ends the attempt (proxy failure, setup
 * error, kick, early world return, game loaded). If `body` throws before it has released, the guard is released here so that a
 * later connect is not refused until a reload, and the error is rethrown.
 */
export const runConnectAttempt = async (body: (releaseAttempt: () => void) => Promise<void>, show: ShowNotice): Promise<void> => {
  const attempt = beginConnectAttempt()
  if (!attempt) {
    console.warn('[connect] ignored, a connect attempt is already loading')
    reportRefusedConnect(show)
    return
  }
  const releaseAttempt = () => endConnectAttempt(attempt)
  try {
    await body(releaseAttempt)
  } catch (err) {
    // released only for this attempt: endConnectAttempt ignores a token that is no longer the loading one
    releaseAttempt()
    throw err
  }
}

/**
 * The quick dev reconnect: repeats the last connect unless there are no earlier options, or an attempt is still loading, in which
 * case the player is told the connect was refused and nothing is dispatched.
 */
export const quickReconnectAttempt = ({ lastOptions, show, reset, dispatch }: {
  lastOptions: unknown
  show: ShowNotice
  reset: () => void
  dispatch: (options: unknown) => void
}) => {
  if (!lastOptions) return
  if (isConnectAttemptLoading()) {
    reportRefusedConnect(show)
    return
  }
  reset()
  dispatch(lastOptions)
}
