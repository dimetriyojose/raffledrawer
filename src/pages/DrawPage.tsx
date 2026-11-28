import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import confetti from 'canvas-confetti'
import { useRaffle } from '../store/useRaffle'
import { awardedCount, DrawError, drawRound, eligiblePool, nextRoundSize, remainingCount } from '../lib/draw'
import { playWhoosh, playWinSound, startSpinSound, stopSpinSound, stopWinSound } from '../lib/sound'
import { useMediaUrl } from '../lib/mediaStore'
import { StageController } from '../stage/StageController'
import StageBackground from '../components/StageBackground'
import Snowfall from '../components/Snowfall'
import StyledText from '../components/StyledText'
import type { DrawRecord, Prize } from '../lib/types'

type Phase = 'idle' | 'ready' | 'spinning' | 'revealed' | 'busy'

function celebrate(big: boolean) {
  const end = Date.now() + (big ? 3000 : 1500)
  const side = () => {
    confetti({ particleCount: 4, angle: 60, spread: 60, origin: { x: 0, y: 0.8 } })
    confetti({ particleCount: 4, angle: 120, spread: 60, origin: { x: 1, y: 0.8 } })
    if (Date.now() < end) requestAnimationFrame(side)
  }
  side()
  confetti({ particleCount: big ? 220 : 120, spread: 100, startVelocity: 50, origin: { y: 0.65 } })
}

export default function DrawPage() {
  const { participants, prizes, draws, settings, currentPrizeId, setCurrentPrize, addDraw, setDrawStatus } = useRaffle()
  // preload custom sounds so they start instantly on Space
  const spinUrl = useMediaUrl('sound:spin', settings.sounds.spin.id)
  const winUrl = useMediaUrl('sound:win', settings.sounds.win.id)
  const containerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<StageController | null>(null)
  const autoStopRef = useRef<number | undefined>(undefined)
  const [phase, setPhase] = useState<Phase>('idle')
  const [current, setCurrent] = useState<DrawRecord | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [showPrizes, setShowPrizes] = useState(true)

  const prize: Prize | undefined =
    prizes.find((p) => p.id === currentPrizeId) ?? prizes.find((p) => remainingCount(p, draws) > 0) ?? prizes[0]
  const remaining = prize ? remainingCount(prize, draws) : 0
  const roundSize = prize ? nextRoundSize(prize, draws) : 0
  const poolSize = useMemo(
    () => (prize ? eligiblePool(participants, draws, prize, settings.weighted).length : 0),
    [participants, draws, prize, settings.weighted],
  )

  const flash = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast((t) => (t === msg ? null : t)), 4500)
  }, [])

  // --- stage lifecycle -------------------------------------------------------
  useEffect(() => {
    const stage = new StageController(containerRef.current!, settings.columns)
    stageRef.current = stage
    return () => {
      stopSpinSound(0)
      stopWinSound(0)
      clearTimeout(autoStopRef.current)
      stage.dispose()
      stageRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const stage = stageRef.current!
    stage.setColumns(settings.columns)
    // display order is cosmetic only, so Math.random is fine here
    const shown = [...participants].sort(() => Math.random() - 0.5)
    stage.setPeople(shown)
    setCurrent(null)
    setPhase('idle')
    void stage.toGrid(1800)
  }, [participants, settings.columns])

  // --- actions ---------------------------------------------------------------
  async function enterReady() {
    setPhase('busy')
    playWhoosh()
    await stageRef.current!.toSphere()
    setPhase('ready')
  }

  async function backToGrid() {
    setPhase('busy')
    await stageRef.current!.toGrid()
    setPhase('idle')
  }

  function spin() {
    if (!prize) return flash('Add a prize first (Admin → Prizes).')
    if (remaining <= 0) return flash(`All "${prize.name}" winners have been drawn. Pick another prize.`)
    if (poolSize < roundSize) return flash(`Only ${poolSize} eligible people left — this round needs ${roundSize}.`)
    stageRef.current!.startSpin()
    if (settings.soundOn) startSpinSound(spinUrl, settings.sounds.spin.volume)
    setPhase('spinning')
    if (settings.autoStopSeconds > 0) {
      autoStopRef.current = window.setTimeout(() => stopRef.current(), settings.autoStopSeconds * 1000)
    }
  }

  async function stop() {
    clearTimeout(autoStopRef.current)
    if (!prize) return
    let record: DrawRecord
    try {
      // The winners are decided here, at the moment the operator stops the spin.
      record = drawRound({ participants, draws, prize, weighted: settings.weighted })
    } catch (e) {
      stopSpinSound(0)
      stopWinSound(0)
      await stageRef.current!.stopSpin()
      setPhase('ready')
      return flash(e instanceof DrawError ? e.message : String(e))
    }
    // Log immediately so a refresh can't silently discard a result.
    addDraw(record)
    setCurrent(record)
    setPhase('busy')
    stopSpinSound()
    await stageRef.current!.stopSpin()
    await stageRef.current!.reveal(record.winners)
    if (settings.soundOn) playWinSound(winUrl, settings.sounds.win.volume)
    celebrate(record.winners.length <= 3)
    setPhase('revealed')
  }

  async function next() {
    setPhase('busy')
    await stageRef.current!.clearWinners()
    setCurrent(null)
    // move on to the next unfinished prize once this one is complete
    const state = useRaffle.getState()
    if (prize && remainingCount(prize, state.draws) === 0) {
      const nextPrize = state.prizes.find((p) => remainingCount(p, state.draws) > 0)
      if (nextPrize) setCurrentPrize(nextPrize.id)
    }
    setPhase('ready')
  }

  async function voidAndRedraw() {
    if (!current) return
    if (!confirm('Void this round? It stays in the audit log as VOIDED and these people become eligible again.')) return
    setDrawStatus(current.id, 'voided')
    setPhase('busy')
    await stageRef.current!.clearWinners()
    setCurrent(null)
    setPhase('ready')
  }

  async function cancelSpin() {
    clearTimeout(autoStopRef.current)
    stopSpinSound()
    setPhase('busy')
    await stageRef.current!.stopSpin()
    setPhase('ready')
  }

  const primary: Record<Phase, { label: string; run?: () => void }> = {
    idle: { label: 'Start', run: enterReady },
    ready: { label: roundSize > 1 ? `Draw ${roundSize} winners` : 'Draw winner', run: spin },
    spinning: { label: 'Stop!', run: stop },
    revealed: { label: remaining > 0 ? 'Next round' : 'Continue', run: next },
    busy: { label: '…' },
  }
  const secondary: Partial<Record<Phase, { label: string; run: () => void }>> = {
    ready: { label: 'Back to grid', run: backToGrid },
    spinning: { label: 'Cancel', run: cancelSpin },
    revealed: { label: 'Void & redraw', run: voidAndRedraw },
  }

  // keyboard: Space/Enter = main action, Esc = secondary
  const stopRef = useRef(stop)
  stopRef.current = stop
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {})
  keyRef.current = (e) => {
    if ((e.target as HTMLElement).closest('input, textarea, select')) return
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault()
      if (!e.repeat) primary[phase].run?.()
    } else if (e.code === 'Escape') {
      secondary[phase]?.run()
    }
  }
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyRef.current(e)
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  const locked = phase === 'spinning' || phase === 'busy' || phase === 'revealed'
  const empty = !participants.length || !prizes.length

  return (
    <div
      className="relative h-full overflow-hidden bg-[#070b1a]"
      style={{ ['--card' as string]: settings.cardColor, ['--winner' as string]: settings.winnerColor }}
    >
      <StageBackground bg={settings.background} />
      {settings.snow.enabled && !settings.snow.inFront && <Snowfall amount={settings.snow.amount} speed={settings.snow.speed} />}
      <div ref={containerRef} className="absolute inset-0" />
      {settings.snow.enabled && settings.snow.inFront && <Snowfall amount={settings.snow.amount} speed={settings.snow.speed} />}

      {/* title */}
      <header className="pointer-events-none absolute inset-x-0 top-6 text-center">
        <StyledText as="h1" style={settings.titleStyle} text={settings.title} className="px-4 lg:px-72" />
        {settings.subtitle && <StyledText as="p" style={settings.subtitleStyle} text={settings.subtitle} className="mt-1 px-4 lg:px-72" />}
        {/* prize banner only while winners are on screen; the prize list shows progress otherwise */}
        {phase === 'revealed' && current && (
          <p className="mt-4 inline-block rounded-full border border-white/15 bg-black/40 px-5 py-1.5 text-xl font-semibold">
            {`🎉 ${current.prizeName} — ${current.winners.length} winner${current.winners.length > 1 ? 's' : ''}`}
          </p>
        )}
      </header>

      {/* top-right tools */}
      <div className="absolute right-4 top-4 flex gap-2">
        <button
          className="btn bg-black/40"
          onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())}
          title="Toggle fullscreen"
        >
          ⛶
        </button>
        <Link to="/admin" className="btn bg-black/40" title="Admin">
          ⚙ Admin
        </Link>
      </div>

      {/* prize list */}
      {/* hidden while winners are on screen so it never covers a winner card */}
      {prizes.length > 0 && !current && (
        <aside className="absolute left-4 top-4 w-64">
          <button className="btn mb-2 bg-black/40 text-xs" onClick={() => setShowPrizes((v) => !v)}>
            {showPrizes ? '◂ Hide prizes' : '▸ Prizes'}
          </button>
          {showPrizes && (
            <ul className="max-h-[70vh] space-y-2 overflow-y-auto pr-1">
              {prizes.map((p) => {
                const done = awardedCount(p, draws)
                const active = p.id === prize?.id
                return (
                  <li key={p.id}>
                    <button
                      disabled={locked}
                      onClick={() => setCurrentPrize(p.id)}
                      className={`flex w-full items-center gap-3 rounded-xl border p-2 text-left backdrop-blur transition disabled:cursor-not-allowed ${
                        active ? 'border-amber-400 bg-amber-400/15' : 'border-white/10 bg-black/40 hover:bg-white/10'
                      } ${done >= p.quantity ? 'opacity-50' : ''}`}
                    >
                      {p.image ? (
                        <img src={p.image} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                      ) : (
                        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-white/5 text-xl">🎁</div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold">{p.name}</div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded bg-white/10">
                          <div className="h-full bg-amber-400" style={{ width: `${(done / p.quantity) * 100}%` }} />
                        </div>
                        <div className="mt-0.5 text-xs text-slate-400">
                          {done}/{p.quantity} drawn
                        </div>
                      </div>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </aside>
      )}

      {/* controls */}
      <footer className="absolute inset-x-0 bottom-8 flex flex-col items-center gap-3">
        {!empty && (
          <div className="flex items-center gap-3">
            {secondary[phase] && (
              <button className="btn bg-black/50 px-5 py-3" onClick={secondary[phase]!.run}>
                {secondary[phase]!.label}
              </button>
            )}
            <button
              className="btn btn-primary min-w-56 px-8 py-3 text-lg shadow-[0_0_30px_rgba(245,197,66,0.4)]"
              disabled={phase === 'busy'}
              onClick={primary[phase].run}
            >
              {primary[phase].label}
            </button>
          </div>
        )}
        {!empty && (
          <p className="text-xs text-slate-500">
            Space = {primary[phase].label.toLowerCase()} {secondary[phase] && `· Esc = ${secondary[phase]!.label.toLowerCase()}`} ·{' '}
            {poolSize} eligible{settings.weighted ? ' (weighted)' : ''}
          </p>
        )}
      </footer>

      {empty && (
        <div className="absolute inset-0 grid place-items-center">
          <div className="card max-w-md bg-black/70 text-center backdrop-blur">
            <h2 className="mb-2 text-xl font-bold">Let's set up your raffle</h2>
            <p className="mb-4 text-sm text-slate-400">
              {!participants.length ? 'Import participants' : 'Add prizes'} in the admin area to get started.
            </p>
            <Link to={!participants.length ? '/admin/participants' : '/admin/prizes'} className="btn btn-primary">
              Open admin
            </Link>
          </div>
        </div>
      )}

      {toast && (
        <div className="absolute left-1/2 top-40 -translate-x-1/2 rounded-lg border border-amber-400/40 bg-black/80 px-5 py-3 text-amber-200 shadow-lg">
          {toast}
        </div>
      )}
    </div>
  )
}
