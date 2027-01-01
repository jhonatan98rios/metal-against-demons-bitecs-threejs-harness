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
  /** Times the walking speed of the player after a hit: 0.3 = 70% slower */
  SLOW_FACTOR: number
  SLOW_S: number
  /** After a slow ends, the player cannot be slowed again for this long */
  IMMUNITY_S: number
}
