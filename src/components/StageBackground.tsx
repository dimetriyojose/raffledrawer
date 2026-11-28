import { useBackgroundUrl } from '../lib/background'
import type { BackgroundSettings } from '../lib/types'
import Starfield from './Starfield'

/**
 * Stage backdrop: dark gradient base, optional user image (opacity + blur),
 * and optional twinkling stars. Fills its positioned parent.
 */
export default function StageBackground({ bg, blurScale = 1 }: { bg: BackgroundSettings; blurScale?: number }) {
  const url = useBackgroundUrl(bg.imageId)
  const blur = bg.blurEnabled ? bg.blur * blurScale : 0
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden bg-[radial-gradient(ellipse_at_center,#13204a_0%,#070b1a_70%)]">
      {url && (
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: `url("${url}")`,
            opacity: bg.opacity / 100,
            filter: blur ? `blur(${blur}px)` : undefined,
            // enlarge slightly when blurred so soft edges don't show the base colour
            transform: blur ? `scale(${1 + Math.min(0.15, blur / 200)})` : undefined,
          }}
        />
      )}
      {bg.showStars && <Starfield />}
    </div>
  )
}
