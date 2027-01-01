import type { World } from 'bitecs'

import type { EnemyDef } from '../enemies/definitions/types'
import { createEnemyProjectilePool } from './pool/enemyProjectilePool'
import { createFlightSystem } from './systems/flightSystem'
import { createShootSystem } from './systems/shootSystem'

/**
 * The shots of the horde of a phase.
 * ponytail: one type of shot per phase, so its enemies share one pool
 */
export function createEnemyProjectiles(
  world: World & { playerEid: number },
  enemies: readonly EnemyDef[]
) {
  const def = enemies.find((enemy) => enemy.PROJECTILE)?.PROJECTILE
  if (!def) return { update: () => {}, reset: () => {} }

  const pool = createEnemyProjectilePool(world, def)
  const shoot = createShootSystem(world, def, pool)
  const flight = createFlightSystem(world, def, pool)

  return {
    update(dt: number) {
      shoot.update(dt)
      flight.update(dt)
    },

    /** Removes every shot (called on run restart). */
    reset() {
      pool.releaseAll()
      shoot.reset()
    }
  }
}
