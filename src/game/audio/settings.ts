const STORAGE_KEY = 'mad-audio'

export interface AudioSettings {
  /** 0 to 1 */
  music: number
  /** 0 to 1 */
  effects: number
  muted: boolean
}

const DEFAULTS: AudioSettings = { music: 0.5, effects: 0.7, muted: false }

const volume = (value: unknown, fallback: number) =>
  typeof value === 'number' && value >= 0 && value <= 1 ? value : fallback

export function loadAudioSettings(): AudioSettings {
  if (typeof window === 'undefined') return DEFAULTS
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    const saved = JSON.parse(raw ?? '{}') as Partial<AudioSettings> | null
    return {
      music: volume(saved?.music, DEFAULTS.music),
      effects: volume(saved?.effects, DEFAULTS.effects),
      muted: saved?.muted === true
    }
  } catch {
    return DEFAULTS
  }
}

export function saveAudioSettings(settings: AudioSettings): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
}
