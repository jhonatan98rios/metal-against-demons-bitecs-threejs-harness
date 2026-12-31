import { useEffect, useState } from 'react'

import {
  type AudioSettings,
  loadAudioSettings,
  saveAudioSettings
} from '@/src/game/audio/settings'

/** The saved audio settings, null until read, and a function that changes them. */
export function useAudioSettings() {
  const [settings, setSettings] = useState<AudioSettings | null>(null)

  useEffect(() => {
    // ponytail: localStorage only exists in the browser
    setSettings(loadAudioSettings())
  }, [])

  const change = (patch: Partial<AudioSettings>) => {
    if (!settings) return
    const next = { ...settings, ...patch }
    saveAudioSettings(next)
    setSettings(next)
  }

  return { settings, change }
}
