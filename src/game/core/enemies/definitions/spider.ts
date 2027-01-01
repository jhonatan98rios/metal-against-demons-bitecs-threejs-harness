import { WEB } from '../../enemyProjectiles/definitions/web'
import type { EnemyDef } from './types'

/**
 * Spider: the fastest of the horde, with little health. Shoots webs.
 * Spritesheet: /enemies/spider.png (1224×410px, 6 cols × 2 rows).
 *
 * Row mapping:
 *   0 = walking right (frames 0-5)
 *   1 = walking left (frames 0-5)
 */
export const SPIDER: EnemyDef = {
  TEXTURE: '/enemies/spider.png',
  COLUMNS: 6,
  ROWS: 2,
  WIDTH: 7,
  HEIGHT: 7,
  Y_OFFSET: -0.5,
  LEFT_ROW: 1,
  HEALTH: 6,
  MAX_HEALTH: 6,
  SPEED: 0.7,
  ANIM_FPS: 10,
  START_FRAME: 0,
  END_FRAME: 5,
  XP_VALUE: 9,
  DAMAGE: 6,
  EXTRA_RADIUS: 0.5,
  PROJECTILE: WEB
}
