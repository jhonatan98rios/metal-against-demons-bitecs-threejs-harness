import { addComponent, addEntity, Not, query, World } from 'bitecs'

import { Enemy } from '../../enemies/components/Enemy'
import { Inactive } from '../../shared/components/Inactive'
import { Position } from '../../shared/components/Position'
import { ShotTimer } from '../components/ShotTimer'
import type { EnemyProjectileDef } from '../definitions/types'
import type { EnemyProjectilePool } from '../pool/enemyProjectilePool'

type ShootWorld = World & { playerEid: number }

/** Picks one of the enemies that can shoot from where they are, or -1. */
function pickShooter(world: ShootWorld, def: EnemyProjectileDef): number {
  const { playerEid } = world
  const inRange = [...query(world, [Enemy, Position, Not(Inactive)])].filter(
    (eid) => {
      if (Enemy.shoots[eid] === 0) return false
      const distance = Math.hypot(
        Position.x[eid] - Position.x[playerEid],
        Position.z[eid] - Position.z[playerEid]
      )
      return distance >= def.MIN_RANGE && distance <= def.MAX_RANGE
    }
  )
  return inRange[Math.floor(Math.random() * inRange.length)] ?? -1
}

/** Lets one enemy shoot when the timer is over and the pool has a free shot. */
export function createShootSystem(
  world: ShootWorld,
  def: EnemyProjectileDef,
  pool: EnemyProjectilePool
) {
  const timer = addEntity(world)
  addComponent(world, timer, ShotTimer)
  ShotTimer.wait[timer] = def.INTERVAL_S

  return {
    update(dt: number) {
      ShotTimer.wait[timer] = Math.max(0, ShotTimer.wait[timer] - dt)
      if (ShotTimer.wait[timer] > 0 || !pool.hasFree()) return

      const shooter = pickShooter(world, def)
      if (shooter === -1) return
      pool.acquire(Position.x[shooter], Position.z[shooter])
      // ponytail: without the wait, all the shots leave and end together
      ShotTimer.wait[timer] = def.INTERVAL_S
    },

    reset() {
      ShotTimer.wait[timer] = def.INTERVAL_S
    }
  }
}
