/** How every enemy shot is fired and flies. A type can change any of these. */
export const SHOT_DEFAULTS = {
  COLUMNS: 4,
  ROWS: 1,
  ANIM_FPS: 8,
  POOL_SIZE: 3,
  INTERVAL_S: 1.5,
  MIN_RANGE: 20,
  MAX_RANGE: 35,
  WINDUP_S: 0.5,
  SPEED_RATIO: 1.4,
  LEAD: 0.5,
  // ponytail: a shot from MAX_RANGE needs 5.6 s to reach a player who runs
  // straight away from it. Less than that and running straight is safe again
  FLIGHT_S: 6,
  HIT_RADIUS: 2
} as const
