import { useRef, useState } from 'react'
import { DEFAULT_BACKGROUND, DEFAULT_SNOW, useRaffle } from '../store/useRaffle'
import { deleteBackgroundImage, saveBackgroundImage } from '../lib/background'
import type { BackgroundSettings } from '../lib/types'
import StageBackground from './StageBackground'
import StyledText from './StyledText'
import Snowfall from './Snowfall'
import type { SnowSettings } from '../lib/types'

/** Preview box width ÷ a 1920px screen, used to scale blur and text in the preview. */
const PREVIEW_SCALE = 0.32

const Switch = ({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="flex items-center gap-2 text-sm text-slate-200"
  >
    <span className={`relative h-5 w-9 rounded-full transition ${checked ? 'bg-amber-400' : 'bg-white/15'}`}>
      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${checked ? 'left-[18px]' : 'left-0.5'}`} />
    </span>
    {label}
  </button>
)

export default function BackgroundSettingsSection() {
  const { settings, updateSettings } = useRaffle()
  const bg = settings.background
  const fileRef = useRef<HTMLInputElement>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const update = (patch: Partial<BackgroundSettings>) => updateSettings({ background: { ...bg, ...patch } })
  const snow = settings.snow
  const updateSnow = (patch: Partial<SnowSettings>) => updateSettings({ snow: { ...snow, ...patch } })

  async function onFile(file?: File) {
    if (!file) return
    setBusy(true)
    setStatus(null)
    try {
      const blob = await saveBackgroundImage(file)
      const bitmap = await createImageBitmap(blob)
      const small = bitmap.width < 1920 || bitmap.height < 1080
      setStatus(
        `Saved ${bitmap.width}×${bitmap.height} (${(blob.size / 1024 / 1024).toFixed(1)} MB).` +
          (small ? ' Tip: 1920×1080 or larger looks sharper on a projector.' : ''),
      )
      bitmap.close()
      update({ imageId: crypto.randomUUID() })
    } catch (e) {
      setStatus((e as Error).message)
    } finally {
      setBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function removeImage() {
    await deleteBackgroundImage()
    update({ imageId: null })
    setStatus(null)
  }

  return (
    <section className="card space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Background</h2>
          <p className="text-xs text-slate-500">Recommended: 1920×1080 (16:9) JPG or WebP, dark, with a calm centre.</p>
        </div>
        <button type="button" className="btn px-2 py-1 text-xs" onClick={() => update({ ...DEFAULT_BACKGROUND, imageId: bg.imageId })}>
          Reset effects
        </button>
      </div>

      <div className="grid gap-6 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        {/* 16:9 preview of the stage background */}
        <div className="relative aspect-video overflow-hidden rounded-xl border border-white/10 bg-[#070b1a]">
          <StageBackground bg={bg} blurScale={PREVIEW_SCALE} />
          {snow.enabled && <Snowfall amount={snow.amount} speed={snow.speed} />}
          <div className="absolute inset-x-0 top-3 text-center">
            <StyledText style={settings.titleStyle} text={settings.title || 'Title'} fixedScale={PREVIEW_SCALE} />
          </div>
          {/* rough stand-in for the card sphere, to judge readability */}
          <div className="absolute left-1/2 top-[58%] grid -translate-x-1/2 -translate-y-1/2 grid-cols-6 gap-1">
            {Array.from({ length: 18 }, (_, i) => (
              <div
                key={i}
                className="h-7 w-6 rounded-sm border"
                style={{ borderColor: settings.cardColor, background: `${settings.cardColor}38`, boxShadow: `0 0 6px ${settings.cardColor}88` }}
              />
            ))}
          </div>
          {!bg.imageId && (
            <div className="absolute inset-x-0 bottom-3 text-center text-xs text-slate-400">Default background (no image)</div>
          )}
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => fileRef.current?.click()}>
              {busy ? 'Processing…' : bg.imageId ? 'Change image…' : 'Upload image…'}
            </button>
            {bg.imageId && (
              <button type="button" className="btn btn-danger" onClick={removeImage}>
                Remove image
              </button>
            )}
          </div>
          {status && <p className="text-xs text-amber-300">{status}</p>}

          <fieldset disabled={!bg.imageId} className="space-y-4 disabled:opacity-40">
            <label className="block text-xs text-slate-400">
              <span className="flex justify-between">
                <span>Image opacity</span>
                <span className="text-slate-200">{bg.opacity}%</span>
              </span>
              <input
                type="range"
                min={5}
                max={100}
                className="mt-1 w-full accent-amber-400"
                value={bg.opacity}
                onChange={(e) => update({ opacity: Number(e.target.value) })}
              />
              <span className="text-[11px] text-slate-500">Lower = darker, which makes cards and names easier to read.</span>
            </label>

            <div className="space-y-2">
              <Switch checked={bg.blurEnabled} onChange={(blurEnabled) => update({ blurEnabled })} label="Blur image" />
              {bg.blurEnabled && (
                <label className="block text-xs text-slate-400">
                  <span className="flex justify-between">
                    <span>Blur strength</span>
                    <span className="text-slate-200">{bg.blur}px</span>
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={30}
                    className="mt-1 w-full accent-amber-400"
                    value={bg.blur}
                    onChange={(e) => update({ blur: Number(e.target.value) })}
                  />
                </label>
              )}
            </div>
          </fieldset>

          <Switch checked={bg.showStars} onChange={(showStars) => update({ showStars })} label="Twinkling stars" />

          <div className="space-y-3 border-t border-white/10 pt-4">
            <div className="flex items-center justify-between">
              <Switch checked={snow.enabled} onChange={(enabled) => updateSnow({ enabled })} label="❄ Falling snowflakes" />
              {snow.enabled && (
                <button type="button" className="btn px-2 py-0.5 text-xs" onClick={() => updateSnow({ ...DEFAULT_SNOW, enabled: true })}>
                  Reset
                </button>
              )}
            </div>
            {snow.enabled && (
              <>
                <label className="block text-xs text-slate-400">
                  <span className="flex justify-between">
                    <span>Amount</span>
                    <span className="text-slate-200">{snow.amount}</span>
                  </span>
                  <input type="range" min={5} max={100} className="mt-1 w-full accent-amber-400" value={snow.amount} onChange={(e) => updateSnow({ amount: Number(e.target.value) })} />
                </label>
                <label className="block text-xs text-slate-400">
                  <span className="flex justify-between">
                    <span>Fall speed</span>
                    <span className="text-slate-200">{snow.speed}</span>
                  </span>
                  <input type="range" min={5} max={100} className="mt-1 w-full accent-amber-400" value={snow.speed} onChange={(e) => updateSnow({ speed: Number(e.target.value) })} />
                </label>
                <Switch checked={snow.inFront} onChange={(inFront) => updateSnow({ inFront })} label="Snow in front of cards" />
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
