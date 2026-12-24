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

const BPM = 150
const STEPS_PER_BAR = 16
const STEP_S = 60 / BPM / 4
/** Low E */
const ROOT_HZ = 82.41

// ponytail: one character per 16th note. Digits and letters are semitones above
// low E (a = 10), "." is silence, and "!" in a bar lets its notes ring
const RIFF = [
  '0.000.003.000.65',
  '0.000.006.5.3.1.',
  '0.000.003.000.65',
  '8.8.7.7.6.6.5.3.',
  '0.000.003.000.65',
  '0.000.006.5.3.1.',
  '1.111.115.111.33',
  '!8...!7...!6...!5...'
]
const KICK = [
  'x..xx..xx..xx.x.',
  'x..xx..xx..xx.x.',
  'x..xx..xx..xx.x.',
  'x.x.x.x.x.x.x.x.',
  'x..xx..xx..xx.x.',
  'x..xx..xx..xx.x.',
  'xxxxxxxxxxxxxxxx',
  'x...x...x...xxxx'
]
const SNARE = '....x.......x...'
const FILL = '....x.......x.xx'

interface Note {
  step: number
  semitones: number
  ringing: boolean
}

export function parseRiff(bars: readonly string[]): Note[] {
  return bars.flatMap((bar, barIndex) => {
    const rings = bar.includes('!')
    return [...bar.replaceAll('!', '')].flatMap((char, i) =>
      char === '.'
        ? []
        : [
            {
              step: barIndex * STEPS_PER_BAR + i,
              semitones: parseInt(char, 36),
              ringing: rings
            }
          ]
    )
  })
}

const hz = (semitones: number) => ROOT_HZ * 2 ** (semitones / 12)

type Pluck = (frequency: number, ringing: boolean) => Float32Array

// ponytail: the riff repeats a few notes, so each one is rendered once
function createPluck(): Pluck {
  const rendered = new Map<string, Float32Array>()
  return (frequency, ringing) => {
    const key = `${frequency}:${ringing}`
    const cached = rendered.get(key)
    if (cached) return cached
    const samples = renderTone({
      seconds: ringing ? STEP_S * 4 : STEP_S * 1.6,
      from: frequency,
      to: frequency,
      decay: ringing ? 1.5 : 14,
      voice: mix(saw, square, 0.35)
    })
    rendered.set(key, samples)
    return samples
  }
}

function renderGuitar(length: number): Float32Array {
  const track = new Float32Array(length)
  const pluck = createPluck()
  for (const { step, semitones, ringing } of parseRiff(RIFF)) {
    const at = step * STEP_S
    // ponytail: power chord — root, fifth and octave, the root doubled a little
    // out of tune to sound like two guitars
    addTo(track, pluck(hz(semitones), ringing), at, 0.5)
    addTo(track, pluck(hz(semitones) * 1.006, ringing), at, 0.4)
    addTo(track, pluck(hz(semitones + 7), ringing), at, 0.4)
    addTo(track, pluck(hz(semitones + 12), ringing), at, 0.2)
  }
  return lowPass(lowPass(distort(track, 5), 3800), 4500)
}

function renderBass(length: number): Float32Array {
  const track = new Float32Array(length)
  const pluck = createPluck()
  for (const { step, semitones, ringing } of parseRiff(RIFF))
    addTo(track, pluck(hz(semitones - 12), ringing), step * STEP_S, 1)
  return lowPass(track, 320)
}

function renderDrums(length: number): Float32Array {
  const track = new Float32Array(length)
  const kick = renderTone({
    seconds: 0.18,
    from: 170,
    to: 42,
    decay: 16,
    voice: mix(sine, noise, 0.06)
  })
  const snare = renderTone({
    seconds: 0.2,
    from: 240,
    to: 160,
    decay: 20,
    voice: mix(noise, sine, 0.35)
  })
  const hat = renderTone({
    seconds: 0.05,
    from: 1,
    to: 1,
    decay: 80,
    voice: noise
  })
  const crash = renderTone({
    seconds: 1.4,
    from: 1,
    to: 1,
    decay: 3.2,
    voice: noise
  })

  KICK.forEach((bar, barIndex) => {
    const start = barIndex * STEPS_PER_BAR
    const snares = barIndex % 4 === 3 ? FILL : SNARE
    // eslint-disable-next-line functional/no-let
    for (let i = 0; i < STEPS_PER_BAR; i++) {
      const at = (start + i) * STEP_S
      if (bar[i] === 'x') addTo(track, kick, at, 1)
      if (snares[i] === 'x') addTo(track, snare, at, 0.75)
      if (i % 2 === 0) addTo(track, hat, at, i % 4 === 0 ? 0.22 : 0.13)
    }
    if (barIndex % 4 === 0) addTo(track, crash, start * STEP_S, 0.3)
  })
  return track
}

/**
 * The layers of the song. Each one takes a while on a phone, so the caller can
 * render them apart and mix them later.
 */
export const MUSIC_LAYERS = [
  { id: 'guitar', render: renderGuitar, gain: 0.42 },
  { id: 'bass', render: renderBass, gain: 0.4 },
  { id: 'drums', render: renderDrums, gain: 0.75 }
] as const

export type MusicLayer = (typeof MUSIC_LAYERS)[number]

const MUSIC_LENGTH = Math.round(
  RIFF.length * STEPS_PER_BAR * STEP_S * SAMPLE_RATE
)

export const renderLayer = (layer: MusicLayer): Float32Array =>
  normalize(layer.render(MUSIC_LENGTH), 1)

/** Eight bars that loop without a seam. */
export function mixMusic(
  getLayer: (layer: MusicLayer) => Float32Array
): Float32Array {
  const track = new Float32Array(MUSIC_LENGTH)
  for (const layer of MUSIC_LAYERS) addTo(track, getLayer(layer), 0, layer.gain)
  return normalize(distort(track, 1.2), 0.9)
}
