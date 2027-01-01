import type { EnemyProjectileDef } from '../../enemyProjectiles/definitions/types'

/** Everything an enemy type needs. Sizes are in world units. */
export interface EnemyDef {
  /** Spritesheet path relative to /public */
  TEXTURE: string
  COLUMNS: number
  ROWS: number
  WIDTH: number
  HEIGHT: number
  /** Moves the sprite up or down from the entity position */
  Y_OFFSET: number
  /** Spritesheet row that faces left; the other one faces right */
  LEFT_ROW: 0 | 1
  HEALTH: number
  MAX_HEALTH: number
  /** Multiplies the default enemy speed */
  SPEED: number
  ANIM_FPS: number
  START_FRAME: number
  END_FRAME: number
  /** XP granted to the player on kill */
  XP_VALUE: number
  /** Contact damage dealt to the player per hit */
  DAMAGE: number
  /** How much wider than a crawler it is, for shots and contact. Default: 0 */
  EXTRA_RADIUS?: number
  /** What it shoots. Leave it out for an enemy that only chases. */
  PROJECTILE?: EnemyProjectileDef
}

/**
 * The frame of a boss ends at its feet, and Y_OFFSET is HEIGHT / 2 - 4. That puts
 * the feet at the height of the feet of the player.
 */
export interface BossDef extends EnemyDef {
  EXTRA_RADIUS: number
}
