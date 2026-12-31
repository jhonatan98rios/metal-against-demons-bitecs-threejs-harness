import { STATES } from '../core/shared/components/GameState'
import {
  type AudioSettings,
  loadAudioSettings,
  saveAudioSettings
} from './settings'

function createMusicBus(ctx: AudioContext) {
  // ponytail: limiter — the songs are loud enough to clip at full volume
  const limiter = ctx.createDynamicsCompressor()
  limiter.connect(ctx.destination)
  const bus = ctx.createGain()
  bus.gain.value = 0
  bus.connect(limiter)
  return bus
}

// ponytail: an audio element streams the song; decoding a whole one into
// memory takes tens of megabytes on a phone
function createMusic(ctx: AudioContext, bus: GainNode, url: string) {
  const song = new Audio(url)
  song.loop = true
  ctx.createMediaElementSource(song).connect(bus)
  return {
    // ponytail: rejects without a file or before the first gesture
    play: () => void song.play().catch(() => {}),
    pause: () => song.pause(),
    destroy: () => {
      song.pause()
      song.removeAttribute('src')
      song.load()
    }
  }
}

/** Browsers only let sound start after a click, tap or key press. */
function createUnlock(
  ctx: AudioContext,
  music: ReturnType<typeof createMusic>,
  shouldRun: () => boolean
) {
  const events = ['pointerdown', 'pointerup', 'keydown'] as const
  const sync = () => {
    if (ctx.state === 'closed') return
    if (shouldRun()) {
      void ctx.resume()
      music.play()
    } else {
      void ctx.suspend()
      music.pause()
    }
  }
  events.forEach((name) => window.addEventListener(name, sync))
  document.addEventListener('visibilitychange', sync)
  return {
    sync,
    destroy: () => {
      events.forEach((name) => window.removeEventListener(name, sync))
      document.removeEventListener('visibilitychange', sync)
    }
  }
}

export interface GameAudio {
  update(state: number): void
  toggleMute(): void
  isMuted(): boolean
  /** 0 to 1 */
  getVolume(): number
  /** 0 to 1. Also takes the mute off. */
  setVolume(volume: number): void
  destroy(): void
}

export function createAudio(musicUrl: string): GameAudio {
  const ctx = new AudioContext()
  const settings = { ...loadAudioSettings() }
  const bus = createMusicBus(ctx)
  const music = createMusic(ctx, bus, musicUrl)
  const current: { state: number } = { state: -1 }
  // ponytail: pause, level-up, game over and victory all stop the song
  const unlock = createUnlock(
    ctx,
    music,
    () => !document.hidden && current.state === STATES.PLAYING
  )

  const applyVolume = () => {
    const level = settings.muted ? 0 : settings.music
    bus.gain.setTargetAtTime(level, ctx.currentTime, 0.12)
  }
  const change = (patch: Partial<AudioSettings>) => {
    Object.assign(settings, patch)
    saveAudioSettings(settings)
    applyVolume()
  }
  applyVolume()

  return {
    update(state) {
      if (state === current.state) return
      current.state = state
      unlock.sync()
    },
    toggleMute() {
      change({ muted: !settings.muted })
    },
    isMuted: () => settings.muted,
    getVolume: () => settings.music,
    setVolume: (music) => change({ music, muted: false }),
    destroy() {
      unlock.destroy()
      music.destroy()
      void ctx.close()
    }
  }
}
