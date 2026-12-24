import type { BossDef } from './types'

/**
 * Boss of the third phase: a winged gargoyle. It hovers.
 * Spritesheet: /enemies/boss-3.png (1500×370px, 6 cols × 2 rows).
 *
 * Row mapping:
 *   0 = right (frames 0-5)
 *   1 = left (frames 0-5)
 */
export const BOSS_3: BossDef = {
  TEXTURE: '/enemies/boss-3.png',
  COLUMNS: 6,
  ROWS: 2,
  WIDTH: 20,
  HEIGHT: 14.8,
  Y_OFFSET: 3.4,
  LEFT_ROW: 1,
  HEALTH: 600,
  MAX_HEALTH: 600,
  // ponytail: keep it below the crawler (0.55). A boss as fast as the horde is
  // always the nearest target, takes every shot, and the player never levels up
  SPEED: 0.5,
  ANIM_FPS: 8,
  START_FRAME: 0,
  END_FRAME: 5,
  // ponytail: worth the 300 kills this phase used to ask for
  XP_VALUE: 2550,
  DAMAGE: 25,
  EXTRA_RADIUS: 3
}
