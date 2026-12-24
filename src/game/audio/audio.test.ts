import { afterEach, describe, expect, it, vi } from 'vitest'

import { drainSounds, requestSound } from '../core/shared/soundEvents'
import { EFFECT_IDS, renderEffect } from './effects'
import { loadAudioSettings, saveAudioSettings } from './settings'

const peak = (track: Float32Array) =>
  track.reduce((max, v) => Math.max(max, Math.abs(v)), 0)

afterEach(() => vi.unstubAllGlobals())

describe('sound requests', () => {
  it('plays each sound once per frame, however many asked for it', () => {
    const play = vi.fn()
    requestSound('hit')
    requestSound('hit')
    requestSound('kill')
    drainSounds(play)
    drainSounds(play)
    expect(play).toHaveBeenCalledTimes(2)
  })
})

describe('synthesized sounds', () => {
  it.each(EFFECT_IDS)('renders %s without clipping', (id) => {
    const track = renderEffect(id)
    expect(peak(track)).toBeCloseTo(0.9, 2)
    // starts and ends in silence, so it never clicks
    expect(Math.abs(track[0])).toBeLessThan(0.1)
    expect(Math.abs(track[track.length - 1])).toBeLessThan(0.05)
  })
})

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
    const settings = { music: 0, effects: 1, muted: true }
    saveAudioSettings(settings)
    expect(loadAudioSettings()).toEqual(settings)
  })

  it.each(['not json', 'null', '{"music":7,"effects":"loud"}'])(
    'falls back to the defaults for %s',
    (raw) => {
      stubStorage(raw)
      expect(loadAudioSettings()).toEqual({
        music: 0.5,
        effects: 0.7,
        muted: false
      })
    }
  )
})
