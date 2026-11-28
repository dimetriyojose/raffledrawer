import { useEffect, useRef, useState } from 'react'
import { deleteMedia, putMedia, resolveMediaUrl, type MediaKey } from '../lib/mediaStore'
import { playFanfare, startTicking, stopTicking } from '../lib/sound'
import type { CustomSound } from '../lib/types'

const MAX_MB = 25

/** Reads an audio file's duration, rejecting files the browser can't play. */
function probeDuration(blob: Blob): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const a = new Audio()
    a.preload = 'metadata'
    a.onloadedmetadata = () => {
      URL.revokeObjectURL(url)
      resolve(a.duration)
    }
    a.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error("This browser can't play that file. Try MP3, WAV, OGG or M4A."))
    }
    a.src = url
  })
}

const fmtDuration = (s: number) =>
  Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : ''

export default function SoundUploadRow({
  label,
  hint,
  mediaKey,
  builtInName,
  value,
  onChange,
}: {
  label: string
  hint: string
  mediaKey: MediaKey
  builtInName: string
  value: CustomSound
  onChange: (next: CustomSound) => void
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const isSpin = mediaKey === 'sound:spin'

  const stopPreview = () => {
    audioRef.current?.pause()
    audioRef.current = null
    stopTicking()
    setPlaying(false)
  }
  useEffect(() => stopPreview, [])
  // keep a playing preview in sync with the volume slider
  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = value.volume / 100
  }, [value.volume])

  async function preview() {
    if (playing) return stopPreview()
    setPlaying(true)
    if (!value.id) {
      // built-in sounds
      if (isSpin) {
        startTicking()
        window.setTimeout(() => {
          stopTicking()
          setPlaying(false)
        }, 3000)
      } else {
        playFanfare()
        window.setTimeout(() => setPlaying(false), 1800)
      }
      return
    }
    const url = await resolveMediaUrl(mediaKey, value.id)
    if (!url) return setPlaying(false)
    const a = new Audio(url)
    a.volume = value.volume / 100
    a.onended = () => setPlaying(false)
    audioRef.current = a
    a.play().catch(() => setPlaying(false))
  }

  async function onFile(file?: File) {
    if (!file) return
    setError(null)
    if (!file.type.startsWith('audio/') && !/\.(mp3|wav|ogg|m4a|aac|flac|webm)$/i.test(file.name)) {
      return setError('Please choose an audio file (MP3, WAV, OGG or M4A).')
    }
    if (file.size > MAX_MB * 1024 * 1024) return setError(`That file is over ${MAX_MB} MB. Please use a shorter or compressed file.`)
    setBusy(true)
    try {
      const duration = await probeDuration(file)
      stopPreview()
      await putMedia(mediaKey, file)
      onChange({ ...value, id: crypto.randomUUID(), name: `${file.name}${duration ? ` (${fmtDuration(duration)})` : ''}` })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  async function remove() {
    stopPreview()
    await deleteMedia(mediaKey)
    onChange({ ...value, id: null, name: '' })
  }

  return (
    <div className="space-y-2 rounded-lg border border-white/10 bg-black/20 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-medium">{label}</div>
          <div className="text-xs text-slate-500">{hint}</div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn px-2 py-1 text-xs" onClick={preview}>
            {playing ? '■ Stop' : '▶ Preview'}
          </button>
          <input ref={fileRef} type="file" accept="audio/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          <button type="button" className="btn btn-primary px-2 py-1 text-xs" disabled={busy} onClick={() => fileRef.current?.click()}>
            {busy ? 'Saving…' : value.id ? 'Change…' : 'Upload sound…'}
          </button>
          {value.id && (
            <button type="button" className="btn btn-danger px-2 py-1 text-xs" onClick={remove}>
              Use built-in
            </button>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <span className={`min-w-0 flex-1 truncate ${value.id ? 'text-amber-300' : 'text-slate-400'}`} title={value.name}>
          {value.id ? `🎵 ${value.name}` : `Built-in: ${builtInName}`}
        </span>
        <label className="flex items-center gap-2 text-slate-400">
          Volume
          <input
            type="range"
            min={0}
            max={100}
            className="w-28 accent-amber-400"
            value={value.volume}
            disabled={!value.id}
            onChange={(e) => onChange({ ...value, volume: Number(e.target.value) })}
          />
          <span className="w-8 text-right text-slate-200">{value.volume}%</span>
        </label>
      </div>
      {error && <p className="text-xs text-red-300">{error}</p>}
    </div>
  )
}
