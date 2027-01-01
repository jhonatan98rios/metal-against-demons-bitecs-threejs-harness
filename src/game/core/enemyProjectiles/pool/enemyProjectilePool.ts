import { addComponent, Not, query, removeComponent, World } from 'bitecs'

import { Active } from '../../shared/components/Active'
import { Inactive } from '../../shared/components/Inactive'
import { Position } from '../../shared/components/Position'
import { TTL } from '../../shared/components/TTL'
import { Velocity } from '../../shared/components/Velocity'
import { EnemyProjectile } from '../components/EnemyProjectile'
import type { EnemyProjectileDef } from '../definitions/types'
import { createEnemyProjectile } from '../entity'

/**
 * A fixed number of shots. With all of them in use no enemy can shoot, so the
 * size of the pool is the limit of attacks at the same time.
 */
export function createEnemyProjectilePool(
  world: World,
  def: EnemyProjectileDef
) {
  const free = Array.from({ length: def.POOL_SIZE }, () =>
    createEnemyProjectile(world, def)
  )

  const active = () => [
    ...query(world, [EnemyProjectile, Position, Not(Inactive)])
  ]

  const release = (eid: number) => {
    Active.isActive[eid] = 0
    addComponent(world, eid, Inactive)
    free.push(eid)
  }

  return {
    hasFree: () => free.length > 0,
    /** A copy, so the caller can release while it iterates */
    active,
    release,

    /** Puts a shot at a point, where it waits for its windup. */
    acquire(x: number, z: number): number {
      const eid = free.pop()
      if (eid === undefined) return -1
      Active.isActive[eid] = 1
      removeComponent(world, eid, Inactive)
      EnemyProjectile.windup[eid] = def.WINDUP_S
      EnemyProjectile.stuck[eid] = 0
      Position.x[eid] = x
      Position.y[eid] = 5
      Position.z[eid] = z
      Velocity.x[eid] = 0
      Velocity.z[eid] = 0
      TTL.remaining[eid] = def.FLIGHT_S
      return eid
    },

    releaseAll: () => active().forEach(release)
  }
}

export type EnemyProjectilePool = ReturnType<typeof createEnemyProjectilePool>
