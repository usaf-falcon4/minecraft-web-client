const TICK_MS = 250
/**
 * The most one tick counts on a visible page. A gap longer than a tick means the page was frozen or suspended (a sleeping laptop,
 * a stalled main thread), and only this much of it counts, so a frozen page cannot expire a timeout at once.
 */
const MAX_VISIBLE_GAP_MS = 1000
/**
 * The most one tick counts in a hidden tab. Its timers fire about once a minute (Chrome's intensive throttling), so a gap up to
 * that long is the page still running and counts in full, in real time.
 */
const MAX_HIDDEN_GAP_MS = 60_000

const maxCountedGap = () => {
  const hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden'
  return hidden ? MAX_HIDDEN_GAP_MS : MAX_VISIBLE_GAP_MS
}

/**
 * A timeout that only counts time in which the page was running. `setTimeout` alone also counts a frozen main thread, and then
 * expires before the reply that arrived meanwhile is delivered. Time is measured with `performance.now`, so a throttled hidden
 * tab still reaches the timeout in about its configured time. Returns a function that cancels it.
 */
export const responsiveTimeout = (ms: number, onExpire: () => void) => {
  let counted = 0
  let last = performance.now()
  let timer: ReturnType<typeof setTimeout>
  const tick = () => {
    const now = performance.now()
    counted += Math.min(now - last, maxCountedGap())
    last = now
    // one more turn of the event loop after the last counted tick, so a reply that is already queued is delivered first
    timer = counted >= ms ? setTimeout(onExpire, TICK_MS) : setTimeout(tick, TICK_MS)
  }
  timer = setTimeout(tick, TICK_MS)
  return () => clearTimeout(timer)
}
