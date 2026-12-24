import type { Atmosphere } from '../../core/scenarios/atmosphere'
import { ARENA } from '../../core/scenarios/definitions'

// ponytail: sunset sandstorm — pink dust haze and diffuse light. Near walls stay
// dark, and the haze closes at the length of the arena, so the opposite wall
// cannot be seen from the other end
export const DESERT_ATMOSPHERE: Atmosphere = {
  haze: 0xefcac4,
  hazeRange: [250, ARENA.HALF_Z * 2],
  sun: {
    color: 0xffd8d2,
    intensity: 0.5,
    position: [140, 120, 30],
    target: [30, 5, 30]
  },
  sky: { color: 0xffeeea, ground: 0xefcac4, intensity: 1.8 },
  ambient: { color: 0x7c6458, intensity: 0.9 },
  playerFill: { color: 0xffe0d8, intensity: 1.5, forward: 0 },
  spriteTint: 0xffffff,
  shadows: false
}
