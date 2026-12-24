import { STATES } from '../core/shared/components/GameState'
import { drainSounds } from '../core/shared/soundEvents'
import { EFFECT_IDS, type EffectId, renderEffect } from './effects'
import { mixMusic, MUSIC_LAYERS, type MusicLayer, renderLayer } from './music'
import { loadAudioSettings, saveAudioSettings } from './settings'
import { SAMPLE_RATE } from './synth'

/** Loudness of each effect, and the shortest gap between two of them. */
const EFFECT_MIX: Record<EffectId, { gain: number; gapS: number }> = {
  shoot: { gain: 0.25, gapS: 0.08 },
  bat: { gain: 0.22, gapS: 0.08 },
  lightning: { gain: 0.5, gapS: 0.15 },
  hit: { gain: 0.25, gapS: 0.06 },
  kill: { gain: 0.35, gapS: 0.08 },
  orb: { gain: 0.2, gapS: 0.05 },
  hurt: { gain: 0.6, gapS: 0.2 },
  levelUp: { gain: 0.6, gapS: 0 },
  gameOver: { gain: 0.8, gapS: 0 },
  victory: { gain: 0.8, gapS: 0 }
}

/** Music level per game state. States left out are silent. */
const MUSIC_LEVEL: Partial<Record<number, number>> = {
  [STATES.PLAYING]: 1,
  [STATES.LEVEL_UP]: 0.35
}

const STATE_SOUND: Partial<Record<number, EffectId>> = {
  [STATES.LEVEL_UP]: 'levelUp',
  [STATES.GAME_OVER]: 'gameOver',
  [STATES.VICTORY]: 'victory'
}

// ponytail: samples never change, so a second game reuses them
const samples = new Map<string, Float32Array>()

const getSamples = (id: string, render: () => Float32Array) => {
  const cached = samples.get(id)
  if (cached) return cached
  const rendered = render()
  samples.set(id, rendered)
  return rendered
}

const getLayer = (layer: MusicLayer) =>
  getSamples(layer.id, () => renderLayer(layer))

const toBuffer = (ctx: AudioContext, data: Float32Array) => {
  const buffer = ctx.createBuffer(1, data.length, SAMPLE_RATE)
  buffer.getChannelData(0).set(data)
  return buffer
}

function createMixer(ctx: AudioContext) {
  // ponytail: limiter — the horde can trigger every effect at once
  const limiter = ctx.createDynamicsCompressor()
  limiter.connect(ctx.destination)
  const createBus = () => {
    const bus = ctx.createGain()
    bus.gain.value = 0
    bus.connect(limiter)
    return bus
  }
  return { music: createBus(), effects: createBus() }
}

type Mixer = ReturnType<typeof createMixer>

function createEffectPlayer(ctx: AudioContext, bus: GainNode) {
  const buffers = new Map<EffectId, AudioBuffer>()
  const lastPlayed = new Map<EffectId, number>()

  return (id: EffectId) => {
    const { gain, gapS } = EFFECT_MIX[id]
    const now = ctx.currentTime
    if (ctx.state !== 'running') return
    if (now - (lastPlayed.get(id) ?? -Infinity) < gapS) return
    lastPlayed.set(id, now)

    const buffer =
      buffers.get(id) ??
      toBuffer(
        ctx,
        getSamples(id, () => renderEffect(id))
      )
    buffers.set(id, buffer)

    const source = ctx.createBufferSource()
    source.buffer = buffer
    // ponytail: small random pitch, so repeated hits do not sound like a machine
    source.playbackRate.value = gapS > 0 ? 0.92 + Math.random() * 0.16 : 1
    const volume = ctx.createGain()
    volume.gain.value = gain
    source.connect(volume).connect(bus)
    source.start()
  }
}

/** Renders everything after the first frame, one sound per task. */
function prepareSounds(ctx: AudioContext, mixer: Mixer) {
  const jobs = [
    ...EFFECT_IDS.map(
      (id) => () => void getSamples(id, () => renderEffect(id))
    ),
    ...MUSIC_LAYERS.map((layer) => () => void getLayer(layer)),
    () => {
      const music = ctx.createBufferSource()
      music.buffer = toBuffer(
        ctx,
        getSamples('music', () => mixMusic(getLayer))
      )
      music.loop = true
      music.connect(mixer.music)
      music.start()
    }
  ]
  const next = () => {
    if (ctx.state === 'closed') return
    jobs.shift()?.()
    if (jobs.length > 0) setTimeout(next, 0)
  }
  setTimeout(next, 0)
}

/** Browsers only let sound start after a click, tap or key press. */
function createUnlock(ctx: AudioContext, shouldRun: () => boolean) {
  const events = ['pointerdown', 'pointerup', 'keydown'] as const
  const sync = () => {
    if (ctx.state === 'closed') return
    void (shouldRun() ? ctx.resume() : ctx.suspend())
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
  /** Returns whether the game is muted now. */
  toggleMute(): boolean
  isMuted(): boolean
  destroy(): void
}

export function createAudio(): GameAudio {
  const ctx = new AudioContext()
  const settings = loadAudioSettings()
  const mixer = createMixer(ctx)
  const play = createEffectPlayer(ctx, mixer.effects)
  const current: { state: number } = { state: -1 }
  const unlock = createUnlock(
    ctx,
    () => !document.hidden && current.state !== STATES.PAUSED
  )

  const applyVolume = () => {
    const on = settings.muted ? 0 : 1
    const music = settings.music * (MUSIC_LEVEL[current.state] ?? 0) * on
    mixer.music.gain.setTargetAtTime(music, ctx.currentTime, 0.12)
    mixer.effects.gain.setTargetAtTime(
      settings.effects * on,
      ctx.currentTime,
      0.01
    )
  }

  prepareSounds(ctx, mixer)

  return {
    update(state) {
      drainSounds(play)
      if (state === current.state) return
      current.state = state
      const sound = STATE_SOUND[state]
      if (sound) play(sound)
      applyVolume()
      unlock.sync()
    },
    toggleMute() {
      settings.muted = !settings.muted
      saveAudioSettings(settings)
      applyVolume()
      return settings.muted
    },
    isMuted: () => settings.muted,
    destroy() {
      unlock.destroy()
      void ctx.close()
    }
  }
}
