import { useEffect, useRef } from 'react'

/** Lightweight twinkling star background on a 2D canvas. */
export default function Starfield() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    const g = canvas.getContext('2d')!
    let frame = 0
    let stars: { x: number; y: number; r: number; phase: number; speed: number }[] = []

    const resize = () => {
      canvas.width = canvas.clientWidth * devicePixelRatio
      canvas.height = canvas.clientHeight * devicePixelRatio
      stars = Array.from({ length: Math.round((canvas.width * canvas.height) / 9000) }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 1.4 * devicePixelRatio + 0.2,
        phase: Math.random() * Math.PI * 2,
        speed: 0.5 + Math.random() * 1.5,
      }))
    }
    const draw = (t: number) => {
      g.clearRect(0, 0, canvas.width, canvas.height)
      for (const s of stars) {
        g.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(s.phase + (t / 1000) * s.speed))
        g.fillStyle = '#fff'
        g.beginPath()
        g.arc(s.x, s.y, s.r, 0, Math.PI * 2)
        g.fill()
      }
      frame = requestAnimationFrame(draw)
    }
    resize()
    window.addEventListener('resize', resize)
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" />
}
