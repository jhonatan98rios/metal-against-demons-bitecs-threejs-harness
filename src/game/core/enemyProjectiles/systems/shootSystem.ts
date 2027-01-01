import { addComponent, addEntity, Not, query, World } from 'bitecs'

import { Enemy } from '../../enemies/components/Enemy'
import { Inactive } from '../../shared/components/Inactive'
import { Position } from '../../shared/components/Position'
import { ShotTimer } from '../components/ShotTimer'
import type { EnemyProjectileDef } from '../definitions/types'
import type { EnemyProjectilePool } from '../pool/enemyProjectilePool'

type ShootWorld = World & { playerEid: number }

const canShoot = (eid: number, player: number, def: EnemyProjectileDef) => {
  if (Enemy.shoots[eid] === 0) return false
  const dx = Position.x[eid] - Position.x[player]
  const dz = Position.z[eid] - Position.z[player]
  const distSq = dx * dx + dz * dz
  return distSq >= def.MIN_RANGE ** 2 && distSq <= def.MAX_RANGE ** 2
}

/**
 * Picks one of the enemies that can shoot from where they are, or -1.
 * ponytail: counts first and picks later, without a list — while nobody is in
 * range this runs on every frame
 */
function pickShooter(world: ShootWorld, def: EnemyProjectileDef): number {
  const { playerEid } = world
  const enemies = query(world, [Enemy, Position, Not(Inactive)])
  const ready = { count: 0 }
  for (const eid of enemies) if (canShoot(eid, playerEid, def)) ready.count += 1
  if (ready.count === 0) return -1

  const pick = { left: Math.floor(Math.random() * ready.count) }
  for (const eid of enemies)
    if (canShoot(eid, playerEid, def) && pick.left-- === 0) return eid
  return -1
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
