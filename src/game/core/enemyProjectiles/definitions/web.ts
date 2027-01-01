import { SHOT_DEFAULTS } from './shared'
import type { EnemyProjectileDef } from './types'

/**
 * Web of the spider: does no damage, but makes the player walk slower.
 * Spritesheet: /enemies/web.png (128×32px, 4 cols × 1 row).
 */
export const WEB = {
  ...SHOT_DEFAULTS,
  TEXTURE: '/enemies/web.png',
  WIDTH: 5,
  HEIGHT: 5,
  GLOW: 90,
  DAMAGE: 0,
  SLOW: { FACTOR: 0.3, DURATION_S: 2, IMMUNITY_S: 3 }
} satisfies EnemyProjectileDef
