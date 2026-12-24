/**
 * Small synthesizer: every sound is computed as samples, so the game ships no
 * audio files. Pure functions, no browser API.
 */
export const SAMPLE_RATE = 22050

const TAU = Math.PI * 2

export type Voice = (time: number, phase: number) => number

interface Tone {
  seconds: number
  /** Start and end frequency in Hz; the pitch slides between them. */
  from: number
  to: number
  /** Higher fades faster. */
  decay: number
  voice: Voice
}

export const sine: Voice = (_time, phase) => Math.sin(phase * TAU)
export const saw: Voice = (_time, phase) => 2 * (phase % 1) - 1
export const square: Voice = (_time, phase) => (phase % 1 < 0.5 ? 1 : -1)
export const noise: Voice = () => Math.random() * 2 - 1

export const mix =
  (a: Voice, b: Voice, amountB: number): Voice =>
  (time, phase) =>
    a(time, phase) * (1 - amountB) + b(time, phase) * amountB

/** One pitched or noisy hit with an exponential fade. */
export function renderTone(tone: Tone): Float32Array {
  const { seconds, from, to, decay, voice } = tone
  const samples = new Float32Array(Math.floor(seconds * SAMPLE_RATE))
  // eslint-disable-next-line functional/no-let
  let phase = 0
  // eslint-disable-next-line functional/no-let
  for (let i = 0; i < samples.length; i++) {
    const time = i / SAMPLE_RATE
    const progress = i / samples.length
    phase += (from * (to / from) ** progress) / SAMPLE_RATE
    // ponytail: 2 ms fade in and a fade to zero at the end, so nothing clicks
    const edges = Math.min(1, time / 0.002) * Math.min(1, (1 - progress) * 10)
    samples[i] = voice(time, phase) * Math.exp(-decay * time) * edges
  }
  return samples
}

/** Adds a sound into a track; what passes the end wraps to the start. */
export function addTo(
  track: Float32Array,
  sound: Float32Array,
  atSeconds: number,
  gain: number
): void {
  const start = Math.round(atSeconds * SAMPLE_RATE)
  // eslint-disable-next-line functional/no-let
  for (let i = 0; i < sound.length; i++)
    track[(start + i) % track.length] += sound[i] * gain
}

/** One-pole low-pass filter, in place. */
export function lowPass(track: Float32Array, cutoff: number): Float32Array {
  const k = 1 - Math.exp((-TAU * cutoff) / SAMPLE_RATE)
  // eslint-disable-next-line functional/no-let
  let last = 0
  // eslint-disable-next-line functional/no-let
  for (let i = 0; i < track.length; i++) {
    last += k * (track[i] - last)
    track[i] = last
  }
  return track
}

/** Tube-like distortion, in place. */
export function distort(track: Float32Array, drive: number): Float32Array {
  // eslint-disable-next-line functional/no-let
  for (let i = 0; i < track.length; i++) track[i] = Math.tanh(track[i] * drive)
  return track
}

/** Scales the loudest sample to `peak`, in place. */
export function normalize(track: Float32Array, peak: number): Float32Array {
  const loudest = track.reduce((max, v) => Math.max(max, Math.abs(v)), 0)
  if (loudest === 0) return track
  // eslint-disable-next-line functional/no-let
  for (let i = 0; i < track.length; i++) track[i] *= peak / loudest
  return track
}
