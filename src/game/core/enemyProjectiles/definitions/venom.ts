import { SHOT_DEFAULTS } from './shared'
import type { EnemyProjectileDef } from './types'

/**
 * Venom bubble of the scorpion. Hurts once, as much as its contact.
 * Spritesheet: /enemies/venom.png (128×32px, 4 cols × 1 row).
 */
export const VENOM: EnemyProjectileDef = {
  ...SHOT_DEFAULTS,
  TEXTURE: '/enemies/venom.png',
  WIDTH: 2.5,
  HEIGHT: 2.5,
  GLOW: 120,
  DAMAGE: 8
}
