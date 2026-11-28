import { useRaffle } from '../store/useRaffle'
import { awardedCount } from '../lib/draw'
import { samplePrizes } from '../lib/sampleData'
import type { Prize } from '../lib/types'

/** Downscales an image file to a data URL so prize photos don't bloat storage. */
async function imageToDataUrl(file: File, max = 512): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.85)
}

function PrizeRow({ prize, index, total }: { prize: Prize; index: number; total: number }) {
  const { draws, upsertPrize, removePrize, movePrize } = useRaffle()
  const awarded = awardedCount(prize, draws)
  const update = (patch: Partial<Prize>) => upsertPrize({ ...prize, ...patch })
  const num = (v: string, min: number) => Math.max(min, Math.floor(Number(v) || 0))

  return (
    <div className="card flex flex-wrap items-center gap-4">
      <div className="flex flex-col gap-1">
        <button className="btn px-2 py-0.5 text-xs" disabled={index === 0} onClick={() => movePrize(prize.id, -1)} aria-label="Move up">▲</button>
        <button className="btn px-2 py-0.5 text-xs" disabled={index === total - 1} onClick={() => movePrize(prize.id, 1)} aria-label="Move down">▼</button>
      </div>

      <label className="relative grid h-20 w-20 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-lg border border-dashed border-white/20 bg-black/20 text-xs text-slate-500 hover:border-amber-400">
        {prize.image ? <img src={prize.image} alt="" className="h-full w-full object-cover" /> : 'Add image'}
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            if (f) update({ image: await imageToDataUrl(f) })
          }}
        />
      </label>

      <label className="min-w-48 flex-1 text-xs text-slate-400">
        Prize name
        <input className="input mt-1" value={prize.name} onChange={(e) => update({ name: e.target.value })} />
      </label>
      <label className="w-28 text-xs text-slate-400">
        Winners
        <input type="number" min={Math.max(1, awarded)} className="input mt-1" value={prize.quantity} onChange={(e) => update({ quantity: num(e.target.value, Math.max(1, awarded)) })} />
      </label>
      <label className="w-28 text-xs text-slate-400">
        Per round
        <input type="number" min={1} max={50} className="input mt-1" value={prize.perRound} onChange={(e) => update({ perRound: Math.min(50, num(e.target.value, 1)) })} />
      </label>
      <label className="flex w-44 items-center gap-2 text-xs text-slate-300">
        <input type="checkbox" checked={prize.allowPreviousWinners} onChange={(e) => update({ allowPreviousWinners: e.target.checked })} />
        Previous winners can win this too
      </label>
      <div className="w-24 text-center text-sm">
        <div className="text-lg font-bold text-amber-300">
          {awarded}/{prize.quantity}
        </div>
        <div className="text-xs text-slate-500">drawn</div>
      </div>
      <div className="flex flex-col gap-1">
        {prize.image && (
          <button className="btn px-2 py-0.5 text-xs" onClick={() => update({ image: undefined })}>
            Remove image
          </button>
        )}
        <button
          className="btn btn-danger px-2 py-0.5 text-xs"
          onClick={() => confirm(`Delete "${prize.name}"? Its past draws stay in the audit log.`) && removePrize(prize.id)}
        >
          Delete
        </button>
      </div>
    </div>
  )
}

export default function PrizesPage() {
  const { prizes, upsertPrize } = useRaffle()
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Prizes</h1>
          <p className="text-sm text-slate-400">
            Order here is the order shown on the stage. "Per round" is how many winners are revealed at once (max 50).
          </p>
        </div>
        <div className="flex gap-2">
          {!prizes.length && (
            <button className="btn" onClick={() => samplePrizes().forEach(upsertPrize)}>
              Add sample prizes
            </button>
          )}
          <button
            className="btn btn-primary"
            onClick={() =>
              upsertPrize({ id: crypto.randomUUID(), name: 'New prize', quantity: 1, perRound: 1, allowPreviousWinners: false })
            }
          >
            + Add prize
          </button>
        </div>
      </header>
      <div className="space-y-3">
        {prizes.map((p, i) => (
          <PrizeRow key={p.id} prize={p} index={i} total={prizes.length} />
        ))}
        {!prizes.length && <p className="card text-center text-sm text-slate-500">No prizes yet.</p>}
      </div>
    </div>
  )
}
