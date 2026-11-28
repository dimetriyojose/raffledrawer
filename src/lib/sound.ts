// Tiny synthesized sound effects (Web Audio) — no audio files to license.

let ctx: AudioContext | null = null
const ac = () => (ctx ??= new AudioContext())

function tone(freq: number, start: number, duration: number, type: OscillatorType = 'sine', volume = 0.15) {
  const a = ac()
  const osc = a.createOscillator()
  const gain = a.createGain()
  osc.type = type
  osc.frequency.value = freq
  gain.gain.setValueAtTime(0, a.currentTime + start)
  gain.gain.linearRampToValueAtTime(volume, a.currentTime + start + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + start + duration)
  osc.connect(gain).connect(a.destination)
  osc.start(a.currentTime + start)
  osc.stop(a.currentTime + start + duration + 0.05)
}

let tickTimer: number | undefined

/** Drum-roll style ticking while the ball spins. */
export function startTicking() {
  stopTicking()
  void ac().resume()
  tickTimer = window.setInterval(() => tone(900 + Math.random() * 500, 0, 0.04, 'square', 0.03), 85)
}

export function stopTicking() {
  if (tickTimer !== undefined) clearInterval(tickTimer)
  tickTimer = undefined
}

/** Short rising fanfare for the reveal. */
export function playFanfare() {
  void ac().resume()
  const notes = [523.25, 659.25, 783.99, 1046.5]
  notes.forEach((f, i) => tone(f, i * 0.12, 0.35, 'triangle', 0.18))
  ;[523.25, 659.25, 783.99, 1046.5].forEach((f) => tone(f, 0.55, 1.2, 'triangle', 0.1))
}

// ---- custom uploaded sounds (fall back to the synthesized ones) -------------

let spinAudio: HTMLAudioElement | null = null
let winAudio: HTMLAudioElement | null = null

function fadeOut(audio: HTMLAudioElement, ms: number) {
  const start = audio.volume
  const steps = Math.max(1, Math.round(ms / 30))
  let i = 0
  const t = window.setInterval(() => {
    i++
    audio.volume = Math.max(0, start * (1 - i / steps))
    if (i >= steps) {
      clearInterval(t)
      audio.pause()
    }
  }, 30)
}

/** Loops the custom spin sound, or the built-in ticking when `url` is null. */
export function startSpinSound(url: string | null, volume: number) {
  stopSpinSound(0)
  stopWinSound() // a long winner track shouldn't overlap the next spin
  if (!url) return startTicking()
  const a = new Audio(url)
  a.loop = true
  a.volume = volume / 100
  spinAudio = a
  a.play().catch(() => {
    if (spinAudio === a) startTicking()
  })
}

export function stopSpinSound(fadeMs = 400) {
  stopTicking()
  if (!spinAudio) return
  if (fadeMs > 0) fadeOut(spinAudio, fadeMs)
  else spinAudio.pause()
  spinAudio = null
}

/** Plays the custom winner sound once, or the built-in fanfare when `url` is null. */
export function playWinSound(url: string | null, volume: number) {
  stopWinSound()
  if (!url) return playFanfare()
  const a = new Audio(url)
  a.volume = volume / 100
  winAudio = a
  a.play().catch(() => playFanfare())
}

export function stopWinSound(fadeMs = 600) {
  if (!winAudio) return
  fadeOut(winAudio, fadeMs)
  winAudio = null
}

export function playWhoosh() {
  void ac().resume()
  tone(220, 0, 0.25, 'sawtooth', 0.04)
  tone(330, 0.05, 0.25, 'sawtooth', 0.03)
}
