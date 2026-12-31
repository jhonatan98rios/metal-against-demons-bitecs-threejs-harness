import { afterEach, describe, expect, it, vi } from 'vitest'

import { STATES } from '../core/shared/components/GameState'
import { createAudio } from './createAudio'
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

const stubAudio = () => {
  const song = { play: vi.fn(() => Promise.resolve()), pause: vi.fn() }
  const gain = { value: 0, setTargetAtTime: vi.fn() }
  const node = { connect: () => node, gain }
  const events = { addEventListener: vi.fn(), removeEventListener: vi.fn() }
  vi.stubGlobal('window', {
    ...events,
    localStorage: { getItem: () => null, setItem: vi.fn() }
  })
  vi.stubGlobal('document', { ...events, hidden: false })
  vi.stubGlobal('Audio', function () {
    return song
  })
  vi.stubGlobal('AudioContext', function () {
    return {
      state: 'running',
      currentTime: 0,
      resume: vi.fn(),
      suspend: vi.fn(),
      createGain: () => node,
      createDynamicsCompressor: () => node,
      createMediaElementSource: () => node
    }
  })
  return { song, gain }
}

describe('song of the map', () => {
  it.each(['PAUSED', 'LEVEL_UP', 'GAME_OVER', 'VICTORY'] as const)(
    'stops on %s and comes back when the game does',
    (name) => {
      const { song } = stubAudio()
      const audio = createAudio('/themes/song.mp3')
      audio.update(STATES.PLAYING)
      expect(song.play).toHaveBeenCalledTimes(1)
      audio.update(STATES[name])
      expect(song.pause).toHaveBeenCalledTimes(1)
      audio.update(STATES.PLAYING)
      expect(song.play).toHaveBeenCalledTimes(2)
    }
  )

  it('takes the mute off when the volume changes', () => {
    const { gain } = stubAudio()
    const audio = createAudio('/themes/song.mp3')
    audio.toggleMute()
    expect(gain.setTargetAtTime).toHaveBeenLastCalledWith(0, 0, 0.12)
    audio.setVolume(0.8)
    expect(audio.isMuted()).toBe(false)
    expect(gain.setTargetAtTime).toHaveBeenLastCalledWith(0.8, 0, 0.12)
  })
})
