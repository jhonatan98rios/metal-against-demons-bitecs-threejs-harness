/**
 * Sound requests from the game rules. Core never touches the audio API: it
 * asks for a sound, and the audio layer drains the requests once per frame.
 */
export type SoundId =
  | 'shoot'
  | 'bat'
  | 'lightning'
  | 'hit'
  | 'kill'
  | 'orb'
  | 'hurt'

// ponytail: a set, so fifty hits in one frame are one sound
const requested = new Set<SoundId>()

export function requestSound(id: SoundId): void {
  requested.add(id)
}

export function drainSounds(play: (id: SoundId) => void): void {
  requested.forEach(play)
  requested.clear()
}
