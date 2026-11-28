import { useRaffle } from '../store/useRaffle'
import { downloadText, toCsv } from '../lib/importer'

const fmt = (iso: string) => new Date(iso).toLocaleString()

export default function WinnersPage() {
  const { draws, setDrawStatus, clearDraws } = useRaffle()
  const rounds = [...draws].reverse()
  const confirmedCount = draws.filter((d) => d.status === 'confirmed').reduce((n, d) => n + d.winners.length, 0)

  function exportCsv() {
    const rows = draws.flatMap((d, roundIndex) =>
      d.winners.map((w) => ({
        Round: roundIndex + 1,
        Prize: d.prizeName,
        Code: w.code,
        Name: w.name,
        Department: w.department,
        'Drawn at': fmt(d.at),
        'Pool size': d.poolSize,
        Status: d.status,
      })),
    )
    downloadText(`raffle-winners-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(rows))
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Winners & audit log</h1>
          <p className="text-sm text-slate-400">
            {confirmedCount} confirmed winners across {draws.length} rounds. Voiding a round (e.g. winner absent) makes
            those people eligible again and frees the prize slots; the round stays here for the record.
          </p>
        </div>
        <div className="flex gap-2">
          <button className="btn" disabled={!draws.length} onClick={exportCsv}>
            Export CSV
          </button>
          <button
            className="btn btn-danger"
            disabled={!draws.length}
            onClick={() => confirm('Erase ALL draw results and the audit log? This cannot be undone. Export first if needed.') && clearDraws()}
          >
            Reset all results
          </button>
        </div>
      </header>

      {rounds.map((d, i) => (
        <section key={d.id} className={`card ${d.status === 'voided' ? 'opacity-50' : ''}`}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="mr-2 text-xs text-slate-500">Round {draws.length - i}</span>
              <span className="font-semibold text-amber-300">{d.prizeName}</span>
              {d.status === 'voided' && <span className="ml-2 rounded bg-red-500/20 px-2 py-0.5 text-xs text-red-300">VOIDED</span>}
              <div className="text-xs text-slate-500">
                {fmt(d.at)} · drawn from {d.poolSize} eligible{d.weighted ? ` (${d.totalEntries} entries, weighted)` : ''}
              </div>
            </div>
            {d.status === 'confirmed' ? (
              <button className="btn btn-danger text-xs" onClick={() => confirm('Void this round? These winners become eligible again.') && setDrawStatus(d.id, 'voided')}>
                Void round
              </button>
            ) : (
              <button className="btn text-xs" onClick={() => setDrawStatus(d.id, 'confirmed')}>
                Restore
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {d.winners.map((w) => (
              <div key={w.participantId} className="rounded-lg border border-white/10 bg-black/20 px-3 py-1.5 text-sm">
                <span className="mr-2 font-mono text-xs text-slate-500">{w.code}</span>
                {w.name}
                {w.department && <span className="ml-2 text-xs text-slate-500">{w.department}</span>}
              </div>
            ))}
          </div>
        </section>
      ))}
      {!draws.length && <p className="card text-center text-sm text-slate-500">No draws yet.</p>}
    </div>
  )
}
