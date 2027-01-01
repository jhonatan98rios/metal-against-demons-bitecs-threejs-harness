const STORAGE_KEY = 'mad-resolution'

/** In the order of the menus. `scale` is the share of the pixels per side. */
export const RESOLUTIONS = [
  { id: 'auto', label: 'Auto' },
  { id: 'low', label: '50%', scale: 0.5 },
  { id: 'medium', label: '75%', scale: 0.75 },
  { id: 'native', label: 'Native', scale: 1 }
] as const

export type ResolutionId = (typeof RESOLUTIONS)[number]['id']

export function loadResolution(): ResolutionId {
  if (typeof window === 'undefined') return 'auto'
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    return RESOLUTIONS.find(({ id }) => id === saved)?.id ?? 'auto'
  } catch {
    return 'auto'
  }
}

export function saveResolution(id: ResolutionId): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(STORAGE_KEY, id)
}
