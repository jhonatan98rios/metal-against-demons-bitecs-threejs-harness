import type { Atmosphere } from '../../core/scenarios/atmosphere'

// ponytail: the haze has the color of flesh. A green one turned it into a swamp
export const GLUTTONY_ATMOSPHERE: Atmosphere = {
  haze: 0x5c2c1a,
  hazeRange: [80, 360],
  sun: {
    color: 0xffd9a0,
    intensity: 3.6,
    position: [190, 300, -330],
    target: [0, 0, 0]
  },
  sky: { color: 0xe0b080, ground: 0x5a2418, intensity: 2 },
  ambient: { color: 0x8a5a3c, intensity: 1.2 },
  playerFill: { color: 0xffe4c0, intensity: 40, forward: 9 },
  spriteTint: 0xecd4b4,
  shadows: true
}
