const MINUTE = 60_000

/**
 * At most `max` calls a minute, for everyone together. Anyone can call our endpoints,
 * and they run next to other apps.
 */
export function createLimit(max: number) {
  let count = 0
  let endsAt = 0
  return () => {
    if (Date.now() >= endsAt) {
      count = 0
      endsAt = Date.now() + MINUTE
    }
    count++
    return count <= max
  }
}
