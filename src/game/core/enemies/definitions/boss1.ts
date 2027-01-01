import type { BossDef } from './types'

/**
 * Boss of the first phase: a horned demon.
 * Spritesheet: /enemies/boss-1.png (1200×400px, 6 cols × 2 rows).
 *
 * Row mapping:
 *   0 = walking right (frames 0-5)
 *   1 = walking left (frames 0-5)
 */
export const BOSS_1: BossDef = {
  TEXTURE: '/enemies/boss-1.png',
  COLUMNS: 6,
  ROWS: 2,
  WIDTH: 16,
  HEIGHT: 16,
  Y_OFFSET: 4,
  LEFT_ROW: 1,
  HEALTH: 300,
  MAX_HEALTH: 300,
  // ponytail: keep it below the scorpion (0.42), see BOSS_3
  SPEED: 0.4,
  ANIM_FPS: 6,
  START_FRAME: 0,
  END_FRAME: 5,
  // ponytail: pays for 3 store upgrades by itself, the price of a clear
  XP_VALUE: 1760,
  DAMAGE: 15,
  EXTRA_RADIUS: 3
}
