import { create } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'
import { del, get, set } from 'idb-keyval'
import type {
  BackgroundSettings,
  DrawRecord,
  Participant,
  Prize,
  Settings,
  SnowSettings,
  SoundSettings,
  TextStyle,
} from '../lib/types'

// IndexedDB holds far more than localStorage (thousands of people + prize images).
const idbStorage: StateStorage = {
  getItem: async (name) => (await get<string>(name)) ?? null,
  setItem: (name, value) => set(name, value),
  removeItem: (name) => del(name),
}

export const DEFAULT_TITLE_STYLE: TextStyle = {
  font: 'system',
  size: 64,
  weight: 900,
  color: '#f5c542',
  gradientTo: null,
  glow: 24,
  glowColor: '#f5c542',
  letterSpacing: 0.02,
  italic: false,
  uppercase: false,
}

export const DEFAULT_SUBTITLE_STYLE: TextStyle = {
  font: 'system',
  size: 24,
  weight: 400,
  color: '#cbd5e1',
  gradientTo: null,
  glow: 0,
  glowColor: '#ffffff',
  letterSpacing: 0,
  italic: false,
  uppercase: false,
}

export const DEFAULT_BACKGROUND: BackgroundSettings = {
  imageId: null,
  opacity: 60,
  blurEnabled: false,
  blur: 6,
  showStars: true,
}

export const DEFAULT_SNOW: SnowSettings = {
  enabled: true,
  amount: 40,
  speed: 35,
  inFront: false,
}

export const DEFAULT_SOUNDS: SoundSettings = {
  spin: { id: null, name: '', volume: 70 },
  win: { id: null, name: '', volume: 90 },
}

export const DEFAULT_SETTINGS: Settings = {
  title: 'Grand Raffle Draw',
  subtitle: 'Year-End Celebration',
  titleStyle: DEFAULT_TITLE_STYLE,
  subtitleStyle: DEFAULT_SUBTITLE_STYLE,
  background: DEFAULT_BACKGROUND,
  snow: DEFAULT_SNOW,
  sounds: DEFAULT_SOUNDS,
  cardColor: '#0ea5e9',
  winnerColor: '#f59e0b',
  columns: 17,
  soundOn: true,
  autoStopSeconds: 0,
  weighted: false,
}

/** Fills in missing fields and upgrades settings saved by older versions. */
export function normalizeSettings(raw: unknown): Settings {
  const { accentColor, ...s } = (raw ?? {}) as Partial<Settings> & { accentColor?: string }
  const titleStyle = { ...DEFAULT_TITLE_STYLE, ...s.titleStyle }
  // v0.1 stored a single "accentColor" for the title
  if (!s.titleStyle && accentColor) {
    titleStyle.color = accentColor
    titleStyle.glowColor = accentColor
  }
  return {
    ...DEFAULT_SETTINGS,
    ...s,
    titleStyle,
    subtitleStyle: { ...DEFAULT_SUBTITLE_STYLE, ...s.subtitleStyle },
    background: { ...DEFAULT_BACKGROUND, ...s.background },
    snow: { ...DEFAULT_SNOW, ...s.snow },
    sounds: {
      spin: { ...DEFAULT_SOUNDS.spin, ...s.sounds?.spin },
      win: { ...DEFAULT_SOUNDS.win, ...s.sounds?.win },
    },
  }
}

export interface RaffleData {
  participants: Participant[]
  prizes: Prize[]
  draws: DrawRecord[]
  settings: Settings
  currentPrizeId: string | null
}

interface RaffleState extends RaffleData {
  hydrated: boolean
  setParticipants: (list: Participant[]) => void
  addParticipants: (list: Participant[]) => void
  upsertParticipant: (p: Participant) => void
  removeParticipant: (id: string) => void
  upsertPrize: (p: Prize) => void
  removePrize: (id: string) => void
  movePrize: (id: string, dir: -1 | 1) => void
  setCurrentPrize: (id: string | null) => void
  addDraw: (d: DrawRecord) => void
  setDrawStatus: (id: string, status: DrawRecord['status']) => void
  clearDraws: () => void
  updateSettings: (s: Partial<Settings>) => void
  replaceAll: (data: RaffleData) => void
}

export const useRaffle = create<RaffleState>()(
  persist(
    (setState) => ({
      participants: [],
      prizes: [],
      draws: [],
      settings: DEFAULT_SETTINGS,
      currentPrizeId: null,
      hydrated: false,

      setParticipants: (list) => setState({ participants: list }),
      addParticipants: (list) => setState((s) => ({ participants: [...s.participants, ...list] })),
      upsertParticipant: (p) =>
        setState((s) => ({
          participants: s.participants.some((x) => x.id === p.id)
            ? s.participants.map((x) => (x.id === p.id ? p : x))
            : [...s.participants, p],
        })),
      removeParticipant: (id) => setState((s) => ({ participants: s.participants.filter((p) => p.id !== id) })),

      upsertPrize: (p) =>
        setState((s) => ({
          prizes: s.prizes.some((x) => x.id === p.id) ? s.prizes.map((x) => (x.id === p.id ? p : x)) : [...s.prizes, p],
          currentPrizeId: s.currentPrizeId ?? p.id,
        })),
      removePrize: (id) =>
        setState((s) => ({
          prizes: s.prizes.filter((p) => p.id !== id),
          currentPrizeId: s.currentPrizeId === id ? null : s.currentPrizeId,
        })),
      movePrize: (id, dir) =>
        setState((s) => {
          const i = s.prizes.findIndex((p) => p.id === id)
          const j = i + dir
          if (i < 0 || j < 0 || j >= s.prizes.length) return s
          const prizes = [...s.prizes]
          ;[prizes[i], prizes[j]] = [prizes[j], prizes[i]]
          return { prizes }
        }),
      setCurrentPrize: (id) => setState({ currentPrizeId: id }),

      addDraw: (d) => setState((s) => ({ draws: [...s.draws, d] })),
      setDrawStatus: (id, status) =>
        setState((s) => ({ draws: s.draws.map((d) => (d.id === id ? { ...d, status } : d)) })),
      clearDraws: () => setState({ draws: [] }),

      updateSettings: (patch) => setState((s) => ({ settings: { ...s.settings, ...patch } })),
      replaceAll: (data) =>
        setState({
          participants: data.participants ?? [],
          prizes: data.prizes ?? [],
          draws: data.draws ?? [],
          settings: normalizeSettings(data.settings),
          currentPrizeId: data.currentPrizeId ?? null,
        }),
    }),
    {
      name: 'raffle-drawer',
      version: 1,
      storage: createJSONStorage(() => idbStorage),
      partialize: ({ participants, prizes, draws, settings, currentPrizeId }) => ({
        participants, prizes, draws, settings, currentPrizeId,
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<RaffleData>
        return { ...current, ...p, settings: normalizeSettings(p.settings) }
      },
      onRehydrateStorage: () => () => useRaffle.setState({ hydrated: true }),
    },
  ),
)

export function snapshot(): RaffleData {
  const { participants, prizes, draws, settings, currentPrizeId } = useRaffle.getState()
  return { participants, prizes, draws, settings, currentPrizeId }
}
