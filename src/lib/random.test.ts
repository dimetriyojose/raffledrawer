import { describe, expect, it } from 'vitest'
import { sample, secureRandomInt, shuffle, weightedSample } from './random'

describe('secureRandomInt', () => {
  it('stays in range', () => {
    for (let i = 0; i < 2000; i++) {
      const v = secureRandomInt(7)
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(7)
      expect(Number.isInteger(v)).toBe(true)
    }
  })
  it('rejects bad bounds', () => {
    expect(() => secureRandomInt(0)).toThrow()
    expect(() => secureRandomInt(1.5)).toThrow()
  })
  it('is roughly uniform', () => {
    const n = 10, trials = 50_000
    const counts = new Array(n).fill(0)
    for (let i = 0; i < trials; i++) counts[secureRandomInt(n)]++
    // chi-square with 9 dof; 27.88 is the p=0.001 critical value
    const expected = trials / n
    const chi = counts.reduce((s, c) => s + (c - expected) ** 2 / expected, 0)
    expect(chi).toBeLessThan(27.88)
  })
})

describe('sample / shuffle', () => {
  it('returns distinct items', () => {
    const items = Array.from({ length: 100 }, (_, i) => i)
    const s = sample(items, 40)
    expect(new Set(s).size).toBe(40)
    expect(shuffle(items).sort((a, b) => a - b)).toEqual(items)
  })
  it('throws when asking for too many', () => {
    expect(() => sample([1, 2], 3)).toThrow()
  })
  it('gives every item an equal chance', () => {
    const counts = [0, 0, 0, 0, 0]
    for (let i = 0; i < 20_000; i++) counts[sample([0, 1, 2, 3, 4], 1)[0]]++
    for (const c of counts) expect(Math.abs(c - 4000)).toBeLessThan(300)
  })
})

describe('weightedSample', () => {
  it('favours heavier items proportionally', () => {
    const items = [{ id: 'a', w: 1 }, { id: 'b', w: 3 }]
    let b = 0
    for (let i = 0; i < 20_000; i++) if (weightedSample(items, (x) => x.w, 1)[0].id === 'b') b++
    expect(b / 20_000).toBeGreaterThan(0.72)
    expect(b / 20_000).toBeLessThan(0.78)
  })
  it('never picks zero-weight items or duplicates', () => {
    const items = [{ id: 'a', w: 0 }, { id: 'b', w: 5 }, { id: 'c', w: 1 }]
    for (let i = 0; i < 500; i++) {
      const s = weightedSample(items, (x) => x.w, 2)
      expect(s.map((x) => x.id).sort()).toEqual(['b', 'c'])
    }
    expect(() => weightedSample(items, (x) => x.w, 3)).toThrow()
  })
})
