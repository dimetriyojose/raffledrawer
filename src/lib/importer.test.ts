import { describe, expect, it } from 'vitest'
import { rowsToParticipants } from './importer'

describe('rowsToParticipants', () => {
  it('maps common header names in any order', () => {
    const { participants } = rowsToParticipants([
      ['Dept', 'Full Name', 'Ticket No', 'Tickets'],
      ['HR', 'Ana', 'A-1', '3'],
      ['IT', 'Ben', 'A-2', ''],
    ])
    expect(participants.map(({ id: _id, ...p }) => p)).toEqual([
      { name: 'Ana', department: 'HR', code: 'A-1', entries: 3 },
      { name: 'Ben', department: 'IT', code: 'A-2', entries: 1 },
    ])
  })
  it('reads the log-lottery template layout (uid, name, department, identity)', () => {
    const { participants } = rowsToParticipants([
      ['uid', 'name', 'department', 'identity'],
      ['U100156001', 'John', "King's Landing", 'King'],
    ])
    expect(participants[0]).toMatchObject({ code: 'U100156001', name: 'John', department: "King's Landing", entries: 1 })
  })
  it('falls back to positional columns without a header', () => {
    const r = rowsToParticipants([['Ana', 'HR'], ['Ben', 'IT']])
    expect(r.participants.map((p) => p.name)).toEqual(['Ana', 'Ben'])
    expect(r.participants[0].code).toBe('1')
    expect(r.warnings[0]).toMatch(/No header/)
  })
  it('skips nameless rows and flags duplicate codes', () => {
    const r = rowsToParticipants([['Name', 'Code'], ['Ana', '1'], ['', '2'], ['Ben', '1']])
    expect(r.participants).toHaveLength(2)
    expect(r.skipped).toBe(1)
    expect(r.warnings.join(' ')).toMatch(/Duplicate codes: 1/)
  })
})
