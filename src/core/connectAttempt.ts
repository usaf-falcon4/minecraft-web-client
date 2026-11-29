/**
 * Whether a connect attempt is loading: from the start of `connect` until the game loads or the session ends. While it is
 * loading, a reconnect (for example the R key on the loading screen) is refused, so a second server or bot cannot be started
 * in the same world. Cleared in `connect` when the game loads and in its session end handler, so a finished attempt never blocks the next one.
 */
let loading = false

export const isConnectAttemptLoading = () => loading

/** returns false and changes nothing when an attempt is already loading */
export const beginConnectAttempt = (): boolean => {
  if (loading) return false
  loading = true
  return true
}

export const endConnectAttempt = () => {
  loading = false
}
