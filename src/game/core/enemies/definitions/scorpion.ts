import { VENOM } from '../../enemyProjectiles/definitions/venom'
import type { EnemyDef } from './types'

/**
 * Scorpion: armored. Slower than the crawler, but takes and deals more damage. Shoots venom.
 * Spritesheet: /enemies/scorpion.png (1224×410px, 6 cols × 2 rows).
 *
 * Row mapping:
 *   0 = walking right (frames 0-5)
 *   1 = walking left (frames 0-5)
 */
export const SCORPION: EnemyDef = {
  TEXTURE: '/enemies/scorpion.png',
  COLUMNS: 6,
  ROWS: 2,
  WIDTH: 7,
  HEIGHT: 7,
  Y_OFFSET: -0.5,
  LEFT_ROW: 1,
  HEALTH: 10,
  MAX_HEALTH: 10,
  SPEED: 0.42,
  ANIM_FPS: 6,
  START_FRAME: 0,
  END_FRAME: 5,
  XP_VALUE: 11,
  DAMAGE: 8,
  EXTRA_RADIUS: 0.5,
  PROJECTILE: VENOM
}
