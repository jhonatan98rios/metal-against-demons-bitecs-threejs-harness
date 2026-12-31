import { afterEach, describe, expect, it, vi } from 'vitest'

import { loadAudioSettings, saveAudioSettings } from './settings'

afterEach(() => vi.unstubAllGlobals())

describe('audio settings', () => {
  const stubStorage = (raw: string | null) => {
    const store = new Map(raw === null ? [] : [['mad-audio', raw]])
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, value)
      }
    })
  }

  it('keeps what was saved', () => {
    stubStorage(null)
    const settings = { music: 0, muted: true }
    saveAudioSettings(settings)
    expect(loadAudioSettings()).toEqual(settings)
  })

  it.each(['not json', 'null', '{"music":7}'])(
    'falls back to the defaults for %s',
    (raw) => {
      stubStorage(raw)
      expect(loadAudioSettings()).toEqual({
        music: 0.5,
        muted: false
      })
    }
  )
})
