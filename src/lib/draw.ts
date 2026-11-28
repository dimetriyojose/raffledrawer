import type { DrawRecord, Participant, Prize } from './types'
import { type RandomInt, sample, secureRandomInt, weightedSample } from './random'

const confirmed = (draws: readonly DrawRecord[]) => draws.filter((d) => d.status === 'confirmed')

/** IDs of everyone who has won anything (confirmed rounds only). */
export function winnerIds(draws: readonly DrawRecord[]): Set<string> {
  return new Set(confirmed(draws).flatMap((d) => d.winners.map((w) => w.participantId)))
}

/** Number of confirmed winners already drawn for a prize. */
export function awardedCount(prize: Prize, draws: readonly DrawRecord[]): number {
  return confirmed(draws)
    .filter((d) => d.prizeId === prize.id)
    .reduce((n, d) => n + d.winners.length, 0)
}

export function remainingCount(prize: Prize, draws: readonly DrawRecord[]): number {
  return Math.max(0, prize.quantity - awardedCount(prize, draws))
}

/** How many winners the next round of this prize will reveal. */
export function nextRoundSize(prize: Prize, draws: readonly DrawRecord[]): number {
  return Math.min(Math.max(1, prize.perRound), remainingCount(prize, draws))
}

/** People who may win `prize` right now. */
export function eligiblePool(
  participants: readonly Participant[],
  draws: readonly DrawRecord[],
  prize: Prize,
  weighted = false,
): Participant[] {
  const wonThis = new Set(
    confirmed(draws)
      .filter((d) => d.prizeId === prize.id)
      .flatMap((d) => d.winners.map((w) => w.participantId)),
  )
  const wonAny = prize.allowPreviousWinners ? new Set<string>() : winnerIds(draws)
  return participants.filter(
    (p) => !wonThis.has(p.id) && !wonAny.has(p.id) && (!weighted || p.entries > 0),
  )
}

export class DrawError extends Error {}

/** Draws one round for `prize`. Returns a confirmed record (caller may void it). */
export function drawRound(opts: {
  participants: readonly Participant[]
  draws: readonly DrawRecord[]
  prize: Prize
  weighted: boolean
  rand?: RandomInt
  now?: Date
  id?: string
}): DrawRecord {
  const { participants, draws, prize, weighted, rand = secureRandomInt } = opts
  const count = nextRoundSize(prize, draws)
  if (count <= 0) throw new DrawError(`All ${prize.quantity} "${prize.name}" prizes have been drawn.`)
  const pool = eligiblePool(participants, draws, prize, weighted)
  if (pool.length < count) {
    throw new DrawError(`Only ${pool.length} eligible people left, but this round needs ${count}.`)
  }
  const winners = weighted
    ? weightedSample(pool, (p) => p.entries, count, rand)
    : sample(pool, count, rand)
  return {
    id: opts.id ?? crypto.randomUUID(),
    prizeId: prize.id,
    prizeName: prize.name,
    at: (opts.now ?? new Date()).toISOString(),
    poolSize: pool.length,
    totalEntries: weighted ? pool.reduce((s, p) => s + p.entries, 0) : pool.length,
    weighted,
    winners: winners.map((p) => ({ participantId: p.id, code: p.code, name: p.name, department: p.department })),
    status: 'confirmed',
  }
}
