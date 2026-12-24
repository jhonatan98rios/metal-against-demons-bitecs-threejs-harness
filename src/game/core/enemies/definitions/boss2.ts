import type { BossDef } from './types'

/**
 * Boss of the second phase: a blue brute. Slow, tough and hits hard.
 * Spritesheet: /enemies/boss-2.png (1800×600px, 6 cols × 2 rows).
 *
 * Row mapping:
 *   0 = right (frames 0-5)
 *   1 = left (frames 0-5)
 */
export const BOSS_2: BossDef = {
  TEXTURE: '/enemies/boss-2.png',
  COLUMNS: 6,
  ROWS: 2,
  WIDTH: 18,
  HEIGHT: 18,
  Y_OFFSET: 5,
  LEFT_ROW: 1,
  HEALTH: 450,
  MAX_HEALTH: 450,
  SPEED: 0.45,
  ANIM_FPS: 6,
  START_FRAME: 0,
  END_FRAME: 5,
  // ponytail: worth the 200 kills this phase used to ask for
  XP_VALUE: 1760,
  DAMAGE: 20,
  EXTRA_RADIUS: 3.5
}
