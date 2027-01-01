import { Not, query, World } from 'bitecs'

import { getRunStats } from '../../player/runStats'
import { Inactive } from '../../shared/components/Inactive'
import { Position } from '../../shared/components/Position'
import { Orb } from '../components/Orb'
import { ORB } from '../definitions/orb'

interface OrbWorld extends World {
  playerEid?: number
}

/** Pulls active orbs toward the player once inside the magnet radius. */
export function createOrbMagnetSystem(world: World) {
  const w = world as OrbWorld
  const run = getRunStats(world)

  return {
    update(dt: number) {
      const playerEid = w.playerEid
      if (typeof playerEid !== 'number') return

      const radiusSq = (ORB.MAGNET_RADIUS * run.pickupRadius) ** 2
      const px = Position.x[playerEid]
      const pz = Position.z[playerEid]
      const orbs = query(world, [
        Orb,
        Position,
        Not(Inactive)
      ]) as readonly number[]

      // eslint-disable-next-line functional/no-let
      for (let i = 0; i < orbs.length; i++) {
        const eid = orbs[i]
        const dx = px - Position.x[eid]
        const dz = pz - Position.z[eid]
        const distSq = dx * dx + dz * dz

        if (distSq > radiusSq || distSq === 0) continue

        const dist = Math.sqrt(distSq)
        const step = Math.min(ORB.MAGNET_SPEED * dt, dist)
        Position.x[eid] += (dx / dist) * step
        Position.z[eid] += (dz / dist) * step
      }
    }
  }
}
