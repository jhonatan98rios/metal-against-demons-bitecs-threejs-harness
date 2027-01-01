import { Not, query, World } from 'bitecs'

import { Enemy } from '../../enemies/components/Enemy'
import { Inactive } from '../../shared/components/Inactive'
import { Position } from '../../shared/components/Position'
import { tickTimer } from '../../shared/componentFields'
import { Caster } from '../components/Caster'
import { Projectile } from '../components/Projectile'

function findNearestEnemy(world: World, px: number, pz: number): number | null {
  const enemies = query(world, [
    Enemy,
    Position,
    Not(Inactive)
  ]) as readonly number[]

  // eslint-disable-next-line functional/no-let
  let nearest = -1
  // eslint-disable-next-line functional/no-let
  let nearestDistSq = Infinity

  // eslint-disable-next-line functional/no-let
  for (let i = 0; i < enemies.length; i++) {
    const eid = enemies[i]
    const dx = Position.x[eid] - px
    const dz = Position.z[eid] - pz
    const dsq = dx * dx + dz * dz
    if (dsq < nearestDistSq) {
      nearestDistSq = dsq
      nearest = eid
    }
  }

  return nearest === -1 ? null : nearest
}

/** Fires at the nearest enemy, with the stats and timer of the caster. */
export function createProjectileSpawnSystem(
  world: World,
  acquire: (x: number, z: number, vx: number, vz: number) => number,
  casterEid: number
) {
  return {
    update(dt: number) {
      const interval = Caster.interval[casterEid]
      if (!tickTimer(Caster.sinceCast, casterEid, dt, interval)) return

      const playerEid = (world as { playerEid?: number }).playerEid
      if (playerEid === undefined) return

      const px = Position.x[playerEid]
      const pz = Position.z[playerEid]

      const nearest = findNearestEnemy(world, px, pz)
      if (nearest === null) return

      const dx = Position.x[nearest] - px
      const dz = Position.z[nearest] - pz
      const perUnit = Caster.speed[casterEid] / Math.sqrt(dx * dx + dz * dz)
      const eid = acquire(px, pz, dx * perUnit, dz * perUnit)
      if (eid >= 0) Projectile.damage[eid] = Caster.damage[casterEid]
    }
  }
}
