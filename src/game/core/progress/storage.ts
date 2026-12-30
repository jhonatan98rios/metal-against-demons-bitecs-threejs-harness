const STORAGE_KEY = 'mad-progress'
const INTRO_KEY = 'mad-intro-seen'

// ponytail: every phase is open while the maps are being tested. Set it to false
// to unlock them in order again
export const UNLOCK_ALL: boolean = true

export function getHighestCompletedIndex(): number {
  if (typeof window === 'undefined') return -1
  const raw = window.localStorage.getItem(STORAGE_KEY)
  if (raw === null) return -1
  const value = Number(raw)
  return Number.isInteger(value) && value >= 0 ? value : -1
}

// ponytail: max() keeps replays idempotent — beating phase 1 twice never skips to phase 3
export function completePhase(index: number): void {
  if (typeof window === 'undefined') return
  if (index > getHighestCompletedIndex()) {
    window.localStorage.setItem(STORAGE_KEY, String(index))
  }
}

export function isUnlocked(index: number, unlockAll = UNLOCK_ALL): boolean {
  return unlockAll || index <= getHighestCompletedIndex() + 1
}

/** Whether the opening video was already watched to the end. */
export function isIntroSeen(): boolean {
  if (typeof window === 'undefined') return false
  return window.localStorage.getItem(INTRO_KEY) === 'true'
}

export function markIntroSeen(): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(INTRO_KEY, 'true')
}
