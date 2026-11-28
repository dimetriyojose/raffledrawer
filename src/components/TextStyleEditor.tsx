import { FONTS } from '../lib/fonts'
import type { TextStyle } from '../lib/types'

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="grid grid-cols-[7.5rem_1fr] items-center gap-3 text-xs text-slate-400">
    <span>{label}</span>
    <div className="flex items-center gap-2 text-sm text-slate-200">{children}</div>
  </label>
)

const Color = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
  <input
    type="color"
    className="h-8 w-10 shrink-0 cursor-pointer rounded border border-white/15 bg-transparent"
    value={value}
    onChange={(e) => onChange(e.target.value)}
  />
)

export default function TextStyleEditor({
  value,
  onChange,
  onReset,
  maxSize,
}: {
  value: TextStyle
  onChange: (patch: Partial<TextStyle>) => void
  onReset: () => void
  maxSize: number
}) {
  return (
    <div className="space-y-3">
      <Row label="Font">
        <select className="input" value={value.font} onChange={(e) => onChange({ font: e.target.value })}>
          {FONTS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </select>
      </Row>
      <Row label={`Size (${value.size}px)`}>
        <input type="range" min={12} max={maxSize} className="w-full accent-amber-400" value={value.size} onChange={(e) => onChange({ size: Number(e.target.value) })} />
      </Row>
      <Row label="Weight">
        <div className="flex overflow-hidden rounded-lg border border-white/15">
          {([400, 700, 900] as const).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => onChange({ weight: w })}
              className={`px-3 py-1 text-xs ${value.weight === w ? 'bg-amber-400 text-slate-900' : 'hover:bg-white/10'}`}
            >
              {w === 400 ? 'Regular' : w === 700 ? 'Bold' : 'Black'}
            </button>
          ))}
        </div>
      </Row>
      <Row label="Colour">
        <Color value={value.color} onChange={(color) => onChange({ color })} />
        <label className="flex items-center gap-1.5 text-xs text-slate-300">
          <input type="checkbox" checked={value.gradientTo !== null} onChange={(e) => onChange({ gradientTo: e.target.checked ? '#ffffff' : null })} />
          Gradient to
        </label>
        {value.gradientTo !== null && <Color value={value.gradientTo} onChange={(gradientTo) => onChange({ gradientTo })} />}
      </Row>
      <Row label={`Glow (${value.glow}px)`}>
        <input type="range" min={0} max={60} className="w-full accent-amber-400" value={value.glow} onChange={(e) => onChange({ glow: Number(e.target.value) })} />
        <Color value={value.glowColor} onChange={(glowColor) => onChange({ glowColor })} />
      </Row>
      <Row label={`Letter spacing (${value.letterSpacing.toFixed(2)}em)`}>
        <input
          type="range"
          min={-0.05}
          max={0.5}
          step={0.01}
          className="w-full accent-amber-400"
          value={value.letterSpacing}
          onChange={(e) => onChange({ letterSpacing: Number(e.target.value) })}
        />
      </Row>
      <Row label="Style">
        <label className="flex items-center gap-1.5 text-xs text-slate-300">
          <input type="checkbox" checked={value.italic} onChange={(e) => onChange({ italic: e.target.checked })} /> Italic
        </label>
        <label className="ml-3 flex items-center gap-1.5 text-xs text-slate-300">
          <input type="checkbox" checked={value.uppercase} onChange={(e) => onChange({ uppercase: e.target.checked })} /> ALL CAPS
        </label>
        <button type="button" className="btn ml-auto px-2 py-0.5 text-xs" onClick={onReset}>
          Reset
        </button>
      </Row>
    </div>
  )
}
