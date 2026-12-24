import type { SoundId } from '../core/shared/soundEvents'
import {
  addTo,
  distort,
  lowPass,
  mix,
  noise,
  normalize,
  renderTone,
  SAMPLE_RATE,
  saw,
  sine,
  square
} from './synth'

export type EffectId = SoundId | 'levelUp' | 'gameOver' | 'victory'

/** Notes one after the other, in Hz, as distorted power chords. */
function renderFanfare(notes: number[], step: number): Float32Array {
  const tail = 1
  const track = new Float32Array(
    Math.floor((notes.length * step + tail) * SAMPLE_RATE)
  )
  notes.forEach((from, i) => {
    const last = i === notes.length - 1
    const seconds = last ? step + tail : step * 1.2
    const chord = { seconds, decay: last ? 2.5 : 5, voice: saw }
    addTo(track, renderTone({ ...chord, from, to: from }), i * step, 0.6)
    const fifth = from * 1.5
    addTo(
      track,
      renderTone({ ...chord, from: fifth, to: fifth }),
      i * step,
      0.4
    )
  })
  return lowPass(distort(track, 3), 4000)
}

const RENDER: Record<EffectId, () => Float32Array> = {
  // plucked string
  shoot: () =>
    lowPass(
      renderTone({
        seconds: 0.14,
        from: 660,
        to: 330,
        decay: 22,
        voice: mix(saw, square, 0.5)
      }),
      3000
    ),
  bat: () =>
    renderTone({
      seconds: 0.16,
      from: 1100,
      to: 500,
      decay: 18,
      voice: mix(sine, noise, 0.4)
    }),
  lightning: () =>
    lowPass(
      renderTone({
        seconds: 0.55,
        from: 200,
        to: 45,
        decay: 7,
        voice: mix(noise, saw, 0.4)
      }),
      5000
    ),
  hit: () =>
    lowPass(
      renderTone({
        seconds: 0.07,
        from: 220,
        to: 110,
        decay: 45,
        voice: mix(noise, square, 0.4)
      }),
      2600
    ),
  kill: () =>
    distort(
      renderTone({
        seconds: 0.24,
        from: 190,
        to: 48,
        decay: 13,
        voice: mix(saw, noise, 0.45)
      }),
      2
    ),
  orb: () =>
    renderTone({
      seconds: 0.13,
      from: 880,
      to: 1320,
      decay: 18,
      voice: sine
    }),
  hurt: () =>
    distort(
      renderTone({
        seconds: 0.3,
        from: 150,
        to: 60,
        decay: 9,
        voice: mix(square, noise, 0.3)
      }),
      2
    ),
  levelUp: () => renderFanfare([164.8, 196, 246.9, 329.6], 0.09),
  gameOver: () => renderFanfare([164.8, 155.6, 116.5, 82.4], 0.28),
  victory: () => renderFanfare([164.8, 164.8, 196, 220, 246.9, 329.6], 0.14)
}

export const EFFECT_IDS = Object.keys(RENDER) as EffectId[]

export const renderEffect = (id: EffectId): Float32Array =>
  normalize(RENDER[id](), 0.9)
