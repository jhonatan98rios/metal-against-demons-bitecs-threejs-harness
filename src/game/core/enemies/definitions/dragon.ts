import { FIREBALL } from '../../enemyProjectiles/definitions/fireball'
import type { EnemyDef } from './types'

/**
 * Dragon: the heaviest of the horde. Slow, tough and hits hard. Shoots fireballs.
 * Spritesheet: /enemies/dragon.png (2048×512px, 8 cols × 2 rows).
 *
 * Row mapping:
 *   0 = walking right (frames 0-7)
 *   1 = walking left (frames 0-7)
 */
export const DRAGON: EnemyDef = {
  TEXTURE: '/enemies/dragon.png',
  COLUMNS: 8,
  ROWS: 2,
  WIDTH: 10,
  HEIGHT: 10,
  Y_OFFSET: 1,
  LEFT_ROW: 1,
  HEALTH: 20,
  MAX_HEALTH: 20,
  SPEED: 0.38,
  ANIM_FPS: 7,
  START_FRAME: 0,
  END_FRAME: 7,
  XP_VALUE: 20,
  DAMAGE: 12,
  EXTRA_RADIUS: 1.5,
  PROJECTILE: FIREBALL
}
