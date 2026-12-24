import type { Atmosphere } from '../../core/scenarios/atmosphere'

// ponytail: pink moonlight from behind, with a haze that closes early
export const LUST_ATMOSPHERE: Atmosphere = {
  haze: 0x8f3a6c,
  hazeRange: [80, 400],
  sun: {
    color: 0xffb6cc,
    intensity: 2.6,
    position: [-190, 300, -330],
    target: [0, 0, 0]
  },
  sky: { color: 0xf4b4bc, ground: 0x6a2c3c, intensity: 1.5 },
  ambient: { color: 0x7a3a58, intensity: 0.9 },
  playerFill: { color: 0xffdce6, intensity: 40, forward: 9 },
  spriteTint: 0xecc4d2,
  shadows: true
}
