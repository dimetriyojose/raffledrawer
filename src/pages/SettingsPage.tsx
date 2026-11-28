import { useRef, useState } from 'react'
import {
  DEFAULT_SETTINGS,
  DEFAULT_SUBTITLE_STYLE,
  DEFAULT_TITLE_STYLE,
  normalizeSettings,
  snapshot,
  useRaffle,
  type RaffleData,
} from '../store/useRaffle'
import { downloadText } from '../lib/importer'
import { blobToDataUrl, dataUrlToBlob, deleteBackgroundImage, loadBackgroundBlob, putBackgroundBlob } from '../lib/background'
import type { TextStyle } from '../lib/types'
import StyledText from '../components/StyledText'
import StageBackground from '../components/StageBackground'
import BackgroundSettingsSection from '../components/BackgroundSettingsSection'
import SoundUploadRow from '../components/SoundUploadRow'
import { blobToDataUrl as mediaToDataUrl, deleteMedia, loadMedia, putMedia, type MediaKey } from '../lib/mediaStore'
import TextStyleEditor from '../components/TextStyleEditor'

const PREVIEW_SCALE = 0.45

const SOUND_KEYS = ['sound:spin', 'sound:win'] as const satisfies readonly MediaKey[]
const soundField = (key: (typeof SOUND_KEYS)[number]) => (key === 'sound:spin' ? 'spin' : 'win')

const style = (base: TextStyle, patch: Partial<TextStyle>): TextStyle => ({ ...base, ...patch })
const TITLE_PRESETS: { name: string; title: TextStyle; subtitle: TextStyle }[] = [
  { name: 'Gold glow', title: DEFAULT_TITLE_STYLE, subtitle: DEFAULT_SUBTITLE_STYLE },
  {
    name: 'Elegant',
    title: style(DEFAULT_TITLE_STYLE, { font: 'cinzel', size: 72, color: '#f8e08e', gradientTo: '#c8963e', glow: 14, glowColor: '#f5c542', letterSpacing: 0.06 }),
    subtitle: style(DEFAULT_SUBTITLE_STYLE, { font: 'greatvibes', size: 40, color: '#f8fafc' }),
  },
  {
    name: 'Neon',
    title: style(DEFAULT_TITLE_STYLE, { font: 'orbitron', size: 60, color: '#22d3ee', gradientTo: '#e879f9', glow: 30, glowColor: '#22d3ee', letterSpacing: 0.08, uppercase: true }),
    subtitle: style(DEFAULT_SUBTITLE_STYLE, { font: 'orbitron', size: 20, color: '#a5f3fc', letterSpacing: 0.3, uppercase: true, glow: 10, glowColor: '#22d3ee' }),
  },
  {
    name: 'Corporate',
    title: style(DEFAULT_TITLE_STYLE, { font: 'montserrat', size: 60, color: '#ffffff', glow: 0, letterSpacing: 0.04, uppercase: true }),
    subtitle: style(DEFAULT_SUBTITLE_STYLE, { font: 'montserrat', size: 22, color: '#94a3b8', letterSpacing: 0.35, uppercase: true }),
  },
  {
    name: 'Festive',
    title: style(DEFAULT_TITLE_STYLE, { font: 'righteous', size: 76, weight: 400, color: '#ef4444', gradientTo: '#facc15', glow: 22, glowColor: '#f97316' }),
    subtitle: style(DEFAULT_SUBTITLE_STYLE, { font: 'poppins', size: 26, weight: 700, color: '#fde68a' }),
  },
]

export default function SettingsPage() {
  const { settings, updateSettings, replaceAll } = useRaffle()
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')

  async function exportBackup() {
    const snap = snapshot()
    const blob = snap.settings.background.imageId ? await loadBackgroundBlob() : undefined
    const sounds: Partial<Record<MediaKey, string>> = {}
    for (const [key, sound] of SOUND_KEYS.map((k) => [k, snap.settings.sounds[soundField(k)]] as const)) {
      const b = sound.id ? await loadMedia(key) : undefined
      if (b) sounds[key] = await mediaToDataUrl(b)
    }
    const data = {
      app: 'raffle-drawer',
      version: 1,
      exportedAt: new Date().toISOString(),
      ...snap,
      backgroundImage: blob ? await blobToDataUrl(blob) : null,
      sounds,
    }
    downloadText(`raffle-backup-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`, JSON.stringify(data, null, 2), 'application/json')
  }

  async function importBackup(file?: File) {
    if (!file) return
    try {
      const data = JSON.parse(await file.text()) as Partial<RaffleData> & {
        app?: string
        backgroundImage?: string | null
        sounds?: Partial<Record<MediaKey, string>>
      }
      if (data.app !== 'raffle-drawer' || !Array.isArray(data.participants)) throw new Error('This is not a Raffle Drawer backup file.')
      if (!confirm('Replace ALL current data (participants, prizes, results, settings) with this backup?')) return
      const settings = normalizeSettings(data.settings)
      if (data.backgroundImage) {
        await putBackgroundBlob(await dataUrlToBlob(data.backgroundImage))
        settings.background.imageId = crypto.randomUUID()
      } else {
        await deleteBackgroundImage()
        settings.background.imageId = null
      }
      for (const key of SOUND_KEYS) {
        const sound = settings.sounds[soundField(key)]
        const dataUrl = data.sounds?.[key]
        if (dataUrl) {
          await putMedia(key, await dataUrlToBlob(dataUrl))
          sound.id = crypto.randomUUID()
        } else {
          await deleteMedia(key)
          sound.id = null
          sound.name = ''
        }
      }
      replaceAll({ ...(data as RaffleData), settings })
      setMsg(`Restored ${data.participants.length} participants, ${data.prizes?.length ?? 0} prizes, ${data.draws?.length ?? 0} rounds.`)
    } catch (e) {
      setMsg((e as Error).message)
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const text = (key: 'title' | 'subtitle', label: string) => (
    <label className="block text-xs text-slate-400">
      {label}
      <input className="input mt-1" value={settings[key]} onChange={(e) => updateSettings({ [key]: e.target.value })} />
    </label>
  )
  const color = (key: 'cardColor' | 'winnerColor', label: string) => (
    <label className="flex items-center gap-3 text-sm">
      <input type="color" className="h-9 w-12 cursor-pointer rounded border border-white/15 bg-transparent" value={settings[key]} onChange={(e) => updateSettings({ [key]: e.target.value })} />
      {label}
    </label>
  )

  return (
    <div className="max-w-5xl space-y-6">
      <h1 className="text-2xl font-bold">Settings & backup</h1>

      <section className="card space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Title & subtitle</h2>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500">Presets:</span>
            {TITLE_PRESETS.map((p) => (
              <button key={p.name} className="btn px-2 py-1 text-xs" onClick={() => updateSettings({ titleStyle: p.title, subtitleStyle: p.subtitle })}>
                {p.name}
              </button>
            ))}
          </div>
        </div>

        {/* live preview, drawn like the stage at ~40% scale */}
        <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#070b1a] px-6 py-8 text-center">
          <StageBackground bg={settings.background} blurScale={0.5} />
          <div className="relative">
            <StyledText style={settings.titleStyle} text={settings.title || 'Title'} fixedScale={PREVIEW_SCALE} />
            {settings.subtitle && <StyledText style={settings.subtitleStyle} text={settings.subtitle} fixedScale={PREVIEW_SCALE} className="mt-1" />}
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-3">
            {text('title', 'Title')}
            <TextStyleEditor
              value={settings.titleStyle}
              maxSize={140}
              onChange={(patch) => updateSettings({ titleStyle: { ...settings.titleStyle, ...patch } })}
              onReset={() => updateSettings({ titleStyle: DEFAULT_TITLE_STYLE })}
            />
          </div>
          <div className="space-y-3">
            {text('subtitle', 'Subtitle (leave empty to hide)')}
            <TextStyleEditor
              value={settings.subtitleStyle}
              maxSize={80}
              onChange={(patch) => updateSettings({ subtitleStyle: { ...settings.subtitleStyle, ...patch } })}
              onReset={() => updateSettings({ subtitleStyle: DEFAULT_SUBTITLE_STYLE })}
            />
          </div>
        </div>
      </section>

      <BackgroundSettingsSection />

      <section className="card space-y-4">
        <h2 className="font-semibold">Stage</h2>
        <div className="flex flex-wrap gap-6">
          {color('cardColor', 'Card glow')}
          {color('winnerColor', 'Winner highlight')}
        </div>
        <div className="flex flex-wrap gap-6">
          <label className="w-40 text-xs text-slate-400">
            Cards per row (grid)
            <input type="number" min={8} max={30} className="input mt-1" value={settings.columns} onChange={(e) => updateSettings({ columns: Math.min(30, Math.max(8, Number(e.target.value) || 17)) })} />
          </label>
          <label className="w-48 text-xs text-slate-400">
            Auto-stop spin after (seconds, 0 = manual)
            <input type="number" min={0} max={60} className="input mt-1" value={settings.autoStopSeconds} onChange={(e) => updateSettings({ autoStopSeconds: Math.min(60, Math.max(0, Number(e.target.value) || 0)) })} />
          </label>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={settings.soundOn} onChange={(e) => updateSettings({ soundOn: e.target.checked })} />
          Sound effects
        </label>
        <div className={`grid gap-3 md:grid-cols-2 ${settings.soundOn ? '' : 'pointer-events-none opacity-40'}`}>
          <SoundUploadRow
            label="While spinning"
            hint="Loops until you press Stop, then fades out."
            mediaKey="sound:spin"
            builtInName="drum-roll ticking"
            value={settings.sounds.spin}
            onChange={(spin) => updateSettings({ sounds: { ...settings.sounds, spin } })}
          />
          <SoundUploadRow
            label="Winner revealed"
            hint="Plays once when the winners appear."
            mediaKey="sound:win"
            builtInName="fanfare"
            value={settings.sounds.win}
            onChange={(win) => updateSettings({ sounds: { ...settings.sounds, win } })}
          />
        </div>
        <button
          className="btn text-xs"
          onClick={() => {
            const { titleStyle, subtitleStyle, cardColor, winnerColor, columns } = DEFAULT_SETTINGS
            updateSettings({ titleStyle, subtitleStyle, cardColor, winnerColor, columns })
          }}
        >
          Restore default look
        </button>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">Draw rules</h2>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={settings.weighted} onChange={(e) => updateSettings({ weighted: e.target.checked })} />
          <span>
            Weighted draw — each person's chance is proportional to their <b>Entries</b> (tickets). People with 0 entries can't win.
            When off, everyone has exactly the same chance.
          </span>
        </label>
        <p className="text-xs text-slate-500">
          Winners are picked with the browser's cryptographically secure random generator (crypto.getRandomValues) using unbiased
          rejection sampling. Each round is logged with its time and pool size.
        </p>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">Backup & restore</h2>
        <p className="text-sm text-slate-400">
          Data is saved in this browser only. Export a backup before the event and to move to another computer.
        </p>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary" onClick={exportBackup}>Export backup (.json)</button>
          <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={(e) => importBackup(e.target.files?.[0])} />
          <button className="btn" onClick={() => fileRef.current?.click()}>Restore from backup…</button>
          <button
            className="btn btn-danger"
            onClick={() =>
              confirm('Erase EVERYTHING (participants, prizes, results, settings, background)? This cannot be undone.') &&
              Promise.all([deleteBackgroundImage(), ...SOUND_KEYS.map(deleteMedia)]).then(() =>
                replaceAll({ participants: [], prizes: [], draws: [], settings: DEFAULT_SETTINGS, currentPrizeId: null }),
              )
            }
          >
            Erase all data
          </button>
        </div>
        {msg && <p className="text-sm text-amber-300">{msg}</p>}
      </section>
    </div>
  )
}
