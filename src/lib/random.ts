/** Returns a uniformly distributed integer in [0, maxExclusive). */
export type RandomInt = (maxExclusive: number) => number

const UINT32_RANGE = 0x1_0000_0000

/**
 * Cryptographically secure, unbiased random integer in [0, maxExclusive).
 * Uses rejection sampling so every value is exactly equally likely
 * (plain `x % n` slightly favours small values).
 */
export const secureRandomInt: RandomInt = (maxExclusive) => {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0 || maxExclusive > UINT32_RANGE) {
    throw new RangeError(`maxExclusive must be an integer in [1, 2^32], got ${maxExclusive}`)
  }
  const limit = UINT32_RANGE - (UINT32_RANGE % maxExclusive)
  const buf = new Uint32Array(1)
  for (;;) {
    crypto.getRandomValues(buf)
    if (buf[0] < limit) return buf[0] % maxExclusive
  }
}

/** Fisher–Yates shuffle (returns a new array). */
export function shuffle<T>(items: readonly T[], rand: RandomInt = secureRandomInt): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Picks `count` distinct items uniformly at random. */
export function sample<T>(items: readonly T[], count: number, rand: RandomInt = secureRandomInt): T[] {
  if (count > items.length) throw new RangeError('count exceeds pool size')
  // Partial Fisher–Yates: only the first `count` positions are needed.
  const a = [...items]
  for (let i = 0; i < count; i++) {
    const j = i + rand(a.length - i)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a.slice(0, count)
}

/**
 * Picks `count` distinct items, each with probability proportional to its
 * integer weight (like holding several tickets). Once an item wins, all of
 * its tickets are removed before the next pick.
 */
export function weightedSample<T>(
  items: readonly T[],
  weightOf: (item: T) => number,
  count: number,
  rand: RandomInt = secureRandomInt,
): T[] {
  const pool = items.map((item) => ({ item, w: Math.max(0, Math.floor(weightOf(item))) })).filter((e) => e.w > 0)
  if (count > pool.length) throw new RangeError('count exceeds pool size')
  let total = pool.reduce((s, e) => s + e.w, 0)
  const result: T[] = []
  for (let k = 0; k < count; k++) {
    let ticket = rand(total)
    let idx = 0
    while (ticket >= pool[idx].w) {
      ticket -= pool[idx].w
      idx++
    }
    const [picked] = pool.splice(idx, 1)
    total -= picked.w
    result.push(picked.item)
  }
  return result
}
