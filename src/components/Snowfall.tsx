import { useEffect, useRef } from 'react'

interface Flake {
  x: number
  y: number
  r: number
  vy: number
  swayAmp: number
  swayFreq: number
  phase: number
  alpha: number
  /** Larger flakes are drawn as ❄ crystals, the rest as soft dots. */
  crystal: boolean
  rot: number
  spin: number
}

/**
 * Randomly falling snowflakes on a 2D canvas. Fills its positioned parent.
 * `amount` 1–100 sets density, `speed` 1–100 sets fall speed.
 */
export default function Snowfall({ amount = 50, speed = 40 }: { amount?: number; speed?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const params = useRef({ amount, speed })
  params.current = { amount, speed }

  useEffect(() => {
    const canvas = ref.current!
    const g = canvas.getContext('2d')!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    let flakes: Flake[] = []
    let frame = 0
    let last = performance.now()

    const spawn = (anywhere: boolean): Flake => {
      const r = (Math.random() ** 2 * 5 + 1) * dpr // mostly small, a few big
      return {
        x: Math.random() * canvas.width,
        y: anywhere ? Math.random() * canvas.height : -r * 4,
        r,
        vy: (0.4 + Math.random() * 0.6) * (r / dpr) * 0.35 + 0.3, // bigger = closer = faster
        swayAmp: (8 + Math.random() * 25) * dpr,
        swayFreq: 0.3 + Math.random() * 0.8,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.45 + Math.random() * 0.5,
        crystal: r > 4.2 * dpr && Math.random() < 0.7,
        rot: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 1.2,
      }
    }

    const target = () => {
      // density scales with screen area: ~250 flakes on 1080p at amount 50
      const area = (canvas.width * canvas.height) / (dpr * dpr)
      return Math.round((area / (1920 * 1080)) * params.current.amount * 5)
    }

    const resize = () => {
      canvas.width = Math.max(1, canvas.clientWidth * dpr)
      canvas.height = Math.max(1, canvas.clientHeight * dpr)
      flakes = Array.from({ length: target() }, () => spawn(true))
    }

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const want = target()
      // grow/shrink gradually when the amount setting changes
      if (flakes.length < want) flakes.push(spawn(false))
      const fall = (params.current.speed / 40) * 60 * dpr

      g.clearRect(0, 0, canvas.width, canvas.height)
      g.fillStyle = '#ffffff'
      g.strokeStyle = '#ffffff'
      g.lineCap = 'round'
      for (let i = flakes.length - 1; i >= 0; i--) {
        const f = flakes[i]
        f.y += f.vy * fall * dt
        f.phase += f.swayFreq * dt
        f.rot += f.spin * dt
        const x = f.x + Math.sin(f.phase) * f.swayAmp
        if (f.y - f.r * 4 > canvas.height) {
          if (flakes.length > want) flakes.splice(i, 1)
          else flakes[i] = spawn(false)
          continue
        }
        g.globalAlpha = f.alpha
        if (f.crystal) {
          // six-armed crystal with small side branches
          g.lineWidth = Math.max(1, f.r * 0.18)
          g.save()
          g.translate(x, f.y)
          g.rotate(f.rot)
          const len = f.r * 2.2
          for (let a = 0; a < 6; a++) {
            g.rotate(Math.PI / 3)
            g.beginPath()
            g.moveTo(0, 0)
            g.lineTo(0, -len)
            g.moveTo(0, -len * 0.55)
            g.lineTo(len * 0.25, -len * 0.75)
            g.moveTo(0, -len * 0.55)
            g.lineTo(-len * 0.25, -len * 0.75)
            g.stroke()
          }
          g.restore()
        } else {
          g.beginPath()
          g.arc(x, f.y, f.r, 0, Math.PI * 2)
          g.fill()
        }
      }
      g.globalAlpha = 1
      frame = requestAnimationFrame(draw)
    }

    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
    }
  }, [])

  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" style={{ filter: 'drop-shadow(0 0 2px rgba(255,255,255,0.6))' }} />
}
