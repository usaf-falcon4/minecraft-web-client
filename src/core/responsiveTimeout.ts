const TICK_MS = 250
/**
 * The most one tick counts. A hidden tab's timers fire about once a minute (Chrome's intensive throttling), so a gap up to that
 * long is the page still running and counts in full, in real time. A longer gap means the page was frozen or suspended, and
 * only this much of it counts, so a frozen page cannot expire a timeout at once.
 */
const MAX_COUNTED_GAP_MS = 60_000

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
    counted += Math.min(now - last, MAX_COUNTED_GAP_MS)
    last = now
    // one more turn of the event loop after the last counted tick, so a reply that is already queued is delivered first
    timer = counted >= ms ? setTimeout(onExpire, TICK_MS) : setTimeout(tick, TICK_MS)
  }
  timer = setTimeout(tick, TICK_MS)
  return () => clearTimeout(timer)
}
