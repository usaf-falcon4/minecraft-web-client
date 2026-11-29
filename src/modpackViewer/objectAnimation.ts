/** Absolute animation sampling keeps raster, tracing and recording on one pose. */
export const animationTimeAt = (elapsed: number, speed: number, duration: number, loop: boolean) => {
  if (![elapsed, speed, duration].every(Number.isFinite) || elapsed < 0 || speed <= 0 || duration < 0) throw new RangeError('Animation time, speed and duration must be finite and nonnegative; speed must be positive')
  if (duration === 0) return 0
  const time = elapsed * speed
  return loop ? time % duration : Math.min(time, duration)
}
