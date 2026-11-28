export interface Participant {
  id: string
  /** Ticket number / employee ID shown on the card. */
  code: string
  name: string
  department: string
  /** Number of entries (tickets). Only used when weighted draws are on. */
  entries: number
}

export interface Prize {
  id: string
  name: string
  /** Total number of winners for this prize. */
  quantity: number
  /** Max winners revealed per round (big prizes: 1, small prizes: 10+). */
  perRound: number
  /** If true, people who already won another prize can still win this one. */
  allowPreviousWinners: boolean
  /** Optional image as a data URL. */
  image?: string
}

export interface DrawWinner {
  participantId: string
  code: string
  name: string
  department: string
}

export interface DrawRecord {
  id: string
  prizeId: string
  prizeName: string
  /** ISO timestamp of the draw. */
  at: string
  /** How many people were eligible when this round was drawn. */
  poolSize: number
  /** Sum of entries in the pool (equals poolSize for unweighted draws). */
  totalEntries: number
  weighted: boolean
  winners: DrawWinner[]
  /** Voided rounds are kept for the audit log but don't count. */
  status: 'confirmed' | 'voided'
}

export interface TextStyle {
  /** Font id from lib/fonts.ts */
  font: string
  /** Font size in px at a 1080p-tall screen; scales with the window. */
  size: number
  weight: 400 | 700 | 900
  color: string
  /** Second colour for a left→right gradient fill, or null for a solid colour. */
  gradientTo: string | null
  /** Glow radius in px (0 = none). */
  glow: number
  glowColor: string
  /** Letter spacing in em. */
  letterSpacing: number
  italic: boolean
  uppercase: boolean
}

export interface BackgroundSettings {
  /**
   * Changes whenever a new image is uploaded (null = no image). The image itself
   * is stored separately in IndexedDB so it isn't re-saved on every state change.
   */
  imageId: string | null
  /** Image opacity, 0–100 (lower = darker, since the base underneath is dark). */
  opacity: number
  blurEnabled: boolean
  /** Blur radius in px when blur is enabled. */
  blur: number
  showStars: boolean
}

export interface SnowSettings {
  enabled: boolean
  /** Density, 1–100. */
  amount: number
  /** Fall speed, 1–100. */
  speed: number
  /** Draw over the cards instead of behind them. */
  inFront: boolean
}

export interface CustomSound {
  /** Changes on each upload; null = use the built-in sound. The file is in IndexedDB. */
  id: string | null
  /** Original file name, for display. */
  name: string
  /** 0–100 */
  volume: number
}

export interface SoundSettings {
  /** Loops while the ball spins. */
  spin: CustomSound
  /** Plays once when winners are revealed. */
  win: CustomSound
}

export interface Settings {
  title: string
  snow: SnowSettings
  sounds: SoundSettings
  subtitle: string
  titleStyle: TextStyle
  subtitleStyle: TextStyle
  background: BackgroundSettings
  cardColor: string
  winnerColor: string
  /** Cards per row in the grid layout. */
  columns: number
  soundOn: boolean
  /** Auto-stop the spin after N seconds (0 = manual stop). */
  autoStopSeconds: number
  /** Use participant entries as weights. */
  weighted: boolean
}
