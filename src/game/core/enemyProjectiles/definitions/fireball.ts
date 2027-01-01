import { SHOT_DEFAULTS } from './shared'
import type { EnemyProjectileDef } from './types'

/**
 * Fireball of the dragon. Hurts once, as much as its contact.
 * Spritesheet: /enemies/fireball.png (128×32px, 4 cols × 1 row).
 */
export const FIREBALL: EnemyProjectileDef = {
  ...SHOT_DEFAULTS,
  TEXTURE: '/enemies/fireball.png',
  WIDTH: 5,
  HEIGHT: 5,
  GLOW: 200,
  DAMAGE: 12
}
