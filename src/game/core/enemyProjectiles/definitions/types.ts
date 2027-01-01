/** Everything a type of enemy shot needs. Sizes are in world units. */
export interface EnemyProjectileDef {
  TEXTURE: string
  COLUMNS: number
  ROWS: number
  WIDTH: number
  HEIGHT: number
  ANIM_FPS: number
  /** 0-255, see the `Glow` component */
  GLOW: number
  /** Shots that can exist at the same time. This is the limit of attacks. */
  POOL_SIZE: number
  /** Shortest time between two shots, whoever fires them */
  INTERVAL_S: number
  /** An enemy shoots only from this far from the player */
  MIN_RANGE: number
  MAX_RANGE: number
  /** The shot waits this long in place before it flies */
  WINDUP_S: number
  /** Times the current speed of the player */
  SPEED_RATIO: number
  FLIGHT_S: number
  HIT_RADIUS: number
  /** The player cannot walk for this long. Skills still fire. */
  LOCK_S: number
  /** After a lock, the player cannot be locked again for this long */
  IMMUNITY_S: number
}
