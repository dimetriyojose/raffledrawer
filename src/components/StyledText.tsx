import type { CSSProperties, ElementType } from 'react'
import { fontFamily } from '../lib/fonts'
import type { TextStyle } from '../lib/types'

/** CSS for a title/subtitle style. `fixedScale` renders at px size × scale (for previews). */
export function textStyleCss(s: TextStyle, fixedScale?: number): CSSProperties {
  const css: CSSProperties = {
    fontFamily: fontFamily(s.font),
    // sizes are designed for a 1920×1080 screen and scale with the window
    fontSize: fixedScale ? s.size * fixedScale : `min(${(s.size / 10.8).toFixed(2)}vh, ${(s.size / 19.2).toFixed(2)}vw)`,
    fontWeight: s.weight,
    fontStyle: s.italic ? 'italic' : 'normal',
    textTransform: s.uppercase ? 'uppercase' : 'none',
    letterSpacing: `${s.letterSpacing}em`,
    lineHeight: 1.15,
    color: s.color,
  }
  if (s.gradientTo) {
    css.backgroundImage = `linear-gradient(90deg, ${s.color}, ${s.gradientTo})`
    css.WebkitBackgroundClip = 'text'
    css.backgroundClip = 'text'
    css.color = 'transparent'
  }
  if (s.glow > 0) {
    const g = s.glow * (fixedScale ?? 1)
    // drop-shadow (not text-shadow) so the glow also works on gradient text
    css.filter = `drop-shadow(0 0 ${g / 3}px ${s.glowColor}) drop-shadow(0 0 ${g}px ${s.glowColor}99)`
  }
  return css
}

export default function StyledText({
  as: Tag = 'div',
  style,
  text,
  fixedScale,
  className,
}: {
  as?: ElementType
  style: TextStyle
  text: string
  fixedScale?: number
  className?: string
}) {
  return (
    <Tag className={className}>
      {/*
        Gradient text (background-clip: text) is only painted inside the element's box, and
        script fonts' swashes and descenders reach outside it. Padding gives them room;
        the matching negative margin keeps the layout where it was.
      */}
      <span
        style={{
          ...textStyleCss(style, fixedScale),
          display: 'inline-block',
          padding: '0.2em 0.4em',
          margin: '-0.2em -0.4em',
        }}
      >
        {text}
      </span>
    </Tag>
  )
}
