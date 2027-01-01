import type { EnemyProjectileDef } from './types'

/**
 * Web of the spider: does no damage, but makes the player walk slower.
 * Spritesheet: /enemies/web.png (128×32px, 4 cols × 1 row).
 */
export const WEB: EnemyProjectileDef = {
  TEXTURE: '/enemies/web.png',
  COLUMNS: 4,
  ROWS: 1,
  WIDTH: 5,
  HEIGHT: 5,
  ANIM_FPS: 8,
  GLOW: 90,
  POOL_SIZE: 3,
  INTERVAL_S: 1.5,
  MIN_RANGE: 20,
  MAX_RANGE: 35,
  WINDUP_S: 0.5,
  SPEED_RATIO: 1.4,
  // ponytail: a shot from MAX_RANGE needs 5.6 s to reach a player who runs
  // straight away from it. Less than that and running straight is safe again
  FLIGHT_S: 6,
  HIT_RADIUS: 2,
  SLOW_FACTOR: 0.3,
  SLOW_S: 2,
  IMMUNITY_S: 3
}
