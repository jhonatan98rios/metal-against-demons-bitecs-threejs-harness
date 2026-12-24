import type { Atmosphere } from '../../core/scenarios/atmosphere'

// ponytail: cold blue-green moonlight from behind the trees, so their shadows
// fall towards the camera
export const LIMBO_ATMOSPHERE: Atmosphere = {
  haze: 0x1d4142,
  hazeRange: [65, 360],
  sun: {
    color: 0xb4e4e6,
    intensity: 2.2,
    position: [190, 300, -330],
    target: [0, 0, 0]
  },
  sky: { color: 0x7fb4ba, ground: 0x1c2e30, intensity: 0.9 },
  ambient: { color: 0x35565a, intensity: 0.7 },
  playerFill: { color: 0xc8f0f0, intensity: 40, forward: 9 },
  spriteTint: 0xb4cccd,
  shadows: true
}
