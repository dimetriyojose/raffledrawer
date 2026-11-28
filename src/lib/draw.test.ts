import { describe, expect, it } from 'vitest'
import { DrawError, drawRound, eligiblePool, nextRoundSize, remainingCount } from './draw'
import type { DrawRecord, Participant, Prize } from './types'

const people: Participant[] = Array.from({ length: 10 }, (_, i) => ({
  id: `p${i}`, code: String(i), name: `Person ${i}`, department: 'X', entries: i === 0 ? 0 : 1,
}))
const grand: Prize = { id: 'grand', name: 'Grand', quantity: 1, perRound: 1, allowPreviousWinners: false }
const small: Prize = { id: 'small', name: 'Small', quantity: 5, perRound: 3, allowPreviousWinners: false }
const open: Prize = { id: 'open', name: 'Open', quantity: 3, perRound: 3, allowPreviousWinners: true }

const record = (prize: Prize, ids: string[], status: DrawRecord['status'] = 'confirmed'): DrawRecord => ({
  id: crypto.randomUUID(), prizeId: prize.id, prizeName: prize.name, at: '', poolSize: 0, totalEntries: 0,
  weighted: false, status, winners: ids.map((id) => ({ participantId: id, code: '', name: '', department: '' })),
})

describe('round sizing', () => {
  it('caps a round at perRound and remaining', () => {
    expect(nextRoundSize(small, [])).toBe(3)
    const draws = [record(small, ['p1', 'p2', 'p3'])]
    expect(remainingCount(small, draws)).toBe(2)
    expect(nextRoundSize(small, draws)).toBe(2)
  })
  it('ignores voided rounds', () => {
    expect(remainingCount(small, [record(small, ['p1', 'p2', 'p3'], 'voided')])).toBe(5)
  })
})

describe('eligibility', () => {
  const draws = [record(grand, ['p1']), record(small, ['p2'])]
  it('excludes previous winners by default', () => {
    const ids = eligiblePool(people, draws, small).map((p) => p.id)
    expect(ids).not.toContain('p1')
    expect(ids).not.toContain('p2')
    expect(ids).toHaveLength(8)
  })
  it('allows previous winners when the prize permits, but not twice for the same prize', () => {
    const d = [...draws, record(open, ['p3'])]
    const ids = eligiblePool(people, d, open).map((p) => p.id)
    expect(ids).toContain('p1')
    expect(ids).not.toContain('p3')
  })
  it('drops zero-entry people only in weighted mode', () => {
    expect(eligiblePool(people, [], small, false).map((p) => p.id)).toContain('p0')
    expect(eligiblePool(people, [], small, true).map((p) => p.id)).not.toContain('p0')
  })
  it('counts voided winners as still eligible', () => {
    expect(eligiblePool(people, [record(grand, ['p5'], 'voided')], small).map((p) => p.id)).toContain('p5')
  })
})

describe('drawRound', () => {
  it('produces distinct eligible winners and an audit record', () => {
    const draws = [record(grand, ['p1'])]
    const r = drawRound({ participants: people, draws, prize: small, weighted: false })
    expect(r.winners).toHaveLength(3)
    expect(new Set(r.winners.map((w) => w.participantId)).size).toBe(3)
    expect(r.winners.map((w) => w.participantId)).not.toContain('p1')
    expect(r.poolSize).toBe(9)
    expect(r.status).toBe('confirmed')
  })
  it('refuses when the prize is exhausted or the pool is too small', () => {
    expect(() => drawRound({ participants: people, draws: [record(grand, ['p1'])], prize: grand, weighted: false }))
      .toThrow(DrawError)
    expect(() => drawRound({ participants: people.slice(0, 2), draws: [], prize: small, weighted: false }))
      .toThrow(DrawError)
  })
})
