// Fonts are bundled (via @fontsource) so the stage looks right even with no
// internet at the venue. Each font's CSS is loaded only when it's first used.

export interface FontOption {
  id: string
  label: string
  family: string
  load?: () => Promise<unknown>
}

export const FONTS: FontOption[] = [
  { id: 'system', label: 'System (Segoe UI)', family: '"Segoe UI", system-ui, sans-serif' },
  {
    id: 'poppins', label: 'Poppins', family: '"Poppins", sans-serif',
    load: () => Promise.all([import('@fontsource/poppins/400.css'), import('@fontsource/poppins/700.css'), import('@fontsource/poppins/900.css')]),
  },
  {
    id: 'montserrat', label: 'Montserrat', family: '"Montserrat", sans-serif',
    load: () => Promise.all([import('@fontsource/montserrat/400.css'), import('@fontsource/montserrat/700.css'), import('@fontsource/montserrat/900.css')]),
  },
  {
    id: 'oswald', label: 'Oswald', family: '"Oswald", sans-serif',
    load: () => Promise.all([import('@fontsource/oswald/400.css'), import('@fontsource/oswald/700.css')]),
  },
  { id: 'bebas', label: 'Bebas Neue', family: '"Bebas Neue", sans-serif', load: () => import('@fontsource/bebas-neue/400.css') },
  {
    id: 'orbitron', label: 'Orbitron (futuristic)', family: '"Orbitron", sans-serif',
    load: () => Promise.all([import('@fontsource/orbitron/400.css'), import('@fontsource/orbitron/700.css'), import('@fontsource/orbitron/900.css')]),
  },
  { id: 'righteous', label: 'Righteous (retro)', family: '"Righteous", sans-serif', load: () => import('@fontsource/righteous/400.css') },
  {
    id: 'cinzel', label: 'Cinzel (classic)', family: '"Cinzel", serif',
    load: () => Promise.all([import('@fontsource/cinzel/400.css'), import('@fontsource/cinzel/700.css'), import('@fontsource/cinzel/900.css')]),
  },
  {
    id: 'playfair', label: 'Playfair Display (elegant)', family: '"Playfair Display", serif',
    load: () => Promise.all([import('@fontsource/playfair-display/400.css'), import('@fontsource/playfair-display/700.css'), import('@fontsource/playfair-display/900.css')]),
  },
  { id: 'greatvibes', label: 'Great Vibes (script)', family: '"Great Vibes", cursive', load: () => import('@fontsource/great-vibes/400.css') },
  { id: 'georgia', label: 'Georgia', family: 'Georgia, serif' },
  { id: 'impact', label: 'Impact', family: 'Impact, "Arial Black", sans-serif' },
]

const loaded = new Set<string>()

export function fontFamily(id: string): string {
  const font = FONTS.find((f) => f.id === id) ?? FONTS[0]
  if (font.load && !loaded.has(font.id)) {
    loaded.add(font.id)
    void font.load()
  }
  return font.family
}
