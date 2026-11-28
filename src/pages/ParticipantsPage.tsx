import { useMemo, useRef, useState } from 'react'
import { useRaffle } from '../store/useRaffle'
import { winnerIds } from '../lib/draw'
import { downloadText, importFile, TEMPLATE_CSV } from '../lib/importer'
import { sampleParticipants } from '../lib/sampleData'
import type { Participant } from '../lib/types'

const PAGE = 200

export default function ParticipantsPage() {
  const { participants, draws, settings, setParticipants, addParticipants, upsertParticipant, removeParticipant } = useRaffle()
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [message, setMessage] = useState<{ kind: 'ok' | 'warn' | 'error'; text: string } | null>(null)
  const [mode, setMode] = useState<'replace' | 'append'>('replace')
  const fileRef = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState({ code: '', name: '', department: '', entries: 1 })

  const won = useMemo(() => winnerIds(draws), [draws])
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return participants
    return participants.filter((p) => `${p.code} ${p.name} ${p.department}`.toLowerCase().includes(q))
  }, [participants, query])

  async function onFile(file: File | undefined) {
    if (!file) return
    try {
      const res = await importFile(file)
      if (!res.participants.length) {
        setMessage({ kind: 'error', text: res.warnings.join(' ') || 'No participants found.' })
        return
      }
      if (mode === 'replace') {
        if (participants.length && !confirm(`Replace all ${participants.length} existing participants?`)) return
        setParticipants(res.participants)
      } else addParticipants(res.participants)
      setMessage({
        kind: res.warnings.length ? 'warn' : 'ok',
        text: `Imported ${res.participants.length} participants. ${res.warnings.join(' ')}`,
      })
    } catch (e) {
      setMessage({ kind: 'error', text: (e as Error).message })
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  function addOne(e: React.FormEvent) {
    e.preventDefault()
    if (!draft.name.trim()) return
    const p: Participant = {
      id: crypto.randomUUID(),
      code: draft.code.trim() || String(participants.length + 1),
      name: draft.name.trim(),
      department: draft.department.trim(),
      entries: Math.max(0, Math.floor(draft.entries)),
    }
    upsertParticipant(p)
    setDraft({ code: '', name: '', department: '', entries: 1 })
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Participants</h1>
          <p className="text-sm text-slate-400">
            {participants.length} total · {won.size} have won · {Math.max(0, participants.length - won.size)} not yet won
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={() => downloadText('participants-template.csv', TEMPLATE_CSV)}>Download template</button>
          <button
            className="btn"
            onClick={() => {
              if (participants.length && !confirm('Replace current participants with 200 sample people?')) return
              setParticipants(sampleParticipants())
            }}
          >
            Load sample data
          </button>
          <button
            className="btn btn-danger"
            disabled={!participants.length}
            onClick={() => confirm('Remove all participants? Draw history is kept.') && setParticipants([])}
          >
            Clear all
          </button>
        </div>
      </header>

      <section className="card space-y-3">
        <h2 className="font-semibold">Import from Excel or CSV</h2>
        <p className="text-sm text-slate-400">
          First row should be a header. Recognised columns: <b>Name</b> (required), <b>Code</b> / Ticket / Employee ID,{' '}
          <b>Department</b> / Team, and <b>Entries</b> / Tickets (only used when weighted draws are on).
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <select className="input w-auto" value={mode} onChange={(e) => setMode(e.target.value as 'replace' | 'append')}>
            <option value="replace">Replace existing list</option>
            <option value="append">Add to existing list</option>
          </select>
          <input ref={fileRef} type="file" accept=".xlsx,.csv,.txt,.tsv" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          <button className="btn btn-primary" onClick={() => fileRef.current?.click()}>Choose file…</button>
        </div>
        {message && (
          <p className={`text-sm ${message.kind === 'error' ? 'text-red-300' : message.kind === 'warn' ? 'text-amber-300' : 'text-emerald-300'}`}>
            {message.text}
          </p>
        )}
      </section>

      <form className="card flex flex-wrap items-end gap-3" onSubmit={addOne}>
        <label className="w-28 text-xs text-slate-400">
          Code
          <input className="input mt-1" value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value })} />
        </label>
        <label className="min-w-48 flex-1 text-xs text-slate-400">
          Name
          <input className="input mt-1" required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
        </label>
        <label className="w-48 text-xs text-slate-400">
          Department
          <input className="input mt-1" value={draft.department} onChange={(e) => setDraft({ ...draft, department: e.target.value })} />
        </label>
        {settings.weighted && (
          <label className="w-24 text-xs text-slate-400">
            Entries
            <input type="number" min={0} className="input mt-1" value={draft.entries} onChange={(e) => setDraft({ ...draft, entries: Number(e.target.value) })} />
          </label>
        )}
        <button className="btn btn-primary">Add person</button>
      </form>

      <section className="card p-0">
        <div className="p-4">
          <input
            className="input max-w-sm"
            placeholder="Search name, code or department…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setLimit(PAGE)
            }}
          />
        </div>
        <table className="table w-full">
          <thead>
            <tr>
              <th>Code</th>
              <th>Name</th>
              <th>Department</th>
              {settings.weighted && <th>Entries</th>}
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {filtered.slice(0, limit).map((p) => (
              <tr key={p.id}>
                <td className="font-mono text-slate-400">{p.code}</td>
                <td>{p.name}</td>
                <td className="text-slate-400">{p.department}</td>
                {settings.weighted && <td>{p.entries}</td>}
                <td>{won.has(p.id) ? <span className="text-amber-300">Winner</span> : <span className="text-slate-500">—</span>}</td>
                <td className="text-right">
                  <button className="btn btn-danger px-2 py-0.5 text-xs" onClick={() => removeParticipant(p.id)}>
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length > limit && (
          <div className="p-4 text-center">
            <button className="btn" onClick={() => setLimit(limit + PAGE)}>
              Show more ({filtered.length - limit} left)
            </button>
          </div>
        )}
        {!filtered.length && <p className="p-6 text-center text-sm text-slate-500">No participants yet. Import a file or load sample data.</p>}
      </section>
    </div>
  )
}
