import type { Participant, Prize } from './types'

const FIRST = ['Ana', 'Ben', 'Carla', 'Dante', 'Elena', 'Felix', 'Gina', 'Hugo', 'Iris', 'Jose', 'Kaye', 'Leo', 'Mara', 'Nico', 'Olive', 'Paolo', 'Rhea', 'Sam', 'Tess', 'Vince']
const LAST = ['Reyes', 'Santos', 'Cruz', 'Bautista', 'Garcia', 'Mendoza', 'Torres', 'Flores', 'Ramos', 'Aquino', 'Lim', 'Tan']
const DEPTS = ['Finance', 'Operations', 'Sales', 'IT', 'HR', 'Marketing', 'Logistics']

export function sampleParticipants(count = 200): Participant[] {
  return Array.from({ length: count }, (_, i) => ({
    id: crypto.randomUUID(),
    code: String(1001 + i),
    name: `${FIRST[i % FIRST.length]} ${LAST[(i * 7) % LAST.length]}`,
    department: DEPTS[(i * 3) % DEPTS.length],
    entries: 1,
  }))
}

export function samplePrizes(): Prize[] {
  const p = (name: string, quantity: number, perRound: number, allowPreviousWinners = false): Prize => ({
    id: crypto.randomUUID(), name, quantity, perRound, allowPreviousWinners,
  })
  return [p('Consolation Prize', 30, 10), p('Third Prize', 10, 5), p('Second Prize', 3, 1), p('Grand Prize', 1, 1)]
}
