import Papa from 'papaparse'
import type { Participant } from './types'

type Field = 'code' | 'name' | 'department' | 'entries'

const ALIASES: Record<Field, string[]> = {
  name: ['name', 'full name', 'fullname', 'participant', 'employee name', 'employee'],
  code: ['code', 'id', 'ticket', 'ticket no', 'ticket number', 'employee id', 'emp id', 'number', 'no', 'no.', 'uid'],
  department: ['department', 'dept', 'team', 'group', 'division', 'company', 'branch'],
  entries: ['entries', 'tickets', 'weight', 'chances', 'entry count'],
}

const norm = (v: unknown) => String(v ?? '').trim()

function detectColumns(header: string[]): Partial<Record<Field, number>> | null {
  const cols: Partial<Record<Field, number>> = {}
  header.forEach((h, i) => {
    const key = h.toLowerCase().replace(/[_\s]+/g, ' ').trim()
    for (const field of Object.keys(ALIASES) as Field[]) {
      if (cols[field] === undefined && ALIASES[field].includes(key)) cols[field] = i
    }
  })
  return cols.name === undefined ? null : cols
}

export interface ImportResult {
  participants: Participant[]
  skipped: number
  warnings: string[]
}

/** Turns a 2D table (first row may be a header) into participants. */
export function rowsToParticipants(rows: unknown[][]): ImportResult {
  const table = rows.map((r) => r.map(norm)).filter((r) => r.some((c) => c !== ''))
  const warnings: string[] = []
  if (table.length === 0) return { participants: [], skipped: 0, warnings: ['The file is empty.'] }

  let cols = detectColumns(table[0])
  let body = table.slice(1)
  if (!cols) {
    // No recognisable header: assume Name[, Department[, Code]] columns.
    cols = { name: 0, department: 1, code: 2 }
    body = table
    warnings.push('No header row found — treating columns as Name, Department, Code.')
  }

  let skipped = 0
  const participants: Participant[] = []
  body.forEach((r, i) => {
    const name = r[cols.name!] ?? ''
    if (!name) {
      skipped++
      return
    }
    const rawEntries = cols.entries !== undefined && r[cols.entries] ? Number(r[cols.entries]) : 1
    participants.push({
      id: crypto.randomUUID(),
      name,
      code: (cols.code !== undefined ? r[cols.code] : '') || String(i + 1),
      department: cols.department !== undefined ? (r[cols.department] ?? '') : '',
      entries: Number.isFinite(rawEntries) && rawEntries >= 0 ? Math.floor(rawEntries) : 1,
    })
  })

  const seen = new Map<string, number>()
  for (const p of participants) seen.set(p.code, (seen.get(p.code) ?? 0) + 1)
  const dupes = [...seen].filter(([, n]) => n > 1).map(([c]) => c)
  if (dupes.length) {
    warnings.push(`Duplicate codes: ${dupes.slice(0, 10).join(', ')}${dupes.length > 10 ? '…' : ''}`)
  }
  if (skipped) warnings.push(`${skipped} row(s) without a name were skipped.`)
  return { participants, skipped, warnings }
}

export async function importFile(file: File): Promise<ImportResult> {
  const lower = file.name.toLowerCase()
  if (lower.endsWith('.xlsx')) {
    const { readSheet } = await import('read-excel-file/browser')
    const rows = (await readSheet(file)) as unknown[][]
    return rowsToParticipants(rows)
  }
  if (lower.endsWith('.csv') || lower.endsWith('.txt') || lower.endsWith('.tsv')) {
    const text = await file.text()
    const parsed = Papa.parse<string[]>(text.replace(/^\uFEFF/, ''), { skipEmptyLines: true })
    return rowsToParticipants(parsed.data)
  }
  throw new Error('Unsupported file type. Use .xlsx or .csv.')
}

export function toCsv(rows: Record<string, unknown>[]): string {
  return '\uFEFF' + Papa.unparse(rows)
}

export function downloadText(filename: string, text: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const TEMPLATE_CSV = toCsv([
  { Code: '1001', Name: 'Juan Dela Cruz', Department: 'Finance', Entries: 1 },
  { Code: '1002', Name: 'Maria Santos', Department: 'Operations', Entries: 2 },
])
