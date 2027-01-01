import { MAX_ENTITIES, sab } from '../../shared/constants'

/**
 * A shot of an enemy. Kept apart from `Projectile`, which hits enemies.
 * The time of flight, and the time it stays on the player, are in `TTL`.
 */
export const EnemyProjectile = {
  isEnemyProjectile: sab.u8(MAX_ENTITIES),
  /** Seconds it still waits in place before it flies: the warning */
  windup: sab.f32(MAX_ENTITIES),
  /** 1 = it hit the player and stays on them while they are slowed */
  stuck: sab.u8(MAX_ENTITIES)
}
