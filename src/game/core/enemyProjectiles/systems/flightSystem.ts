import type { World } from 'bitecs'

import { Player } from '../../player/components'
import { getRunStats, PLAYER_SPEED } from '../../player/runStats'
import { Slow } from '../../player/slow'
import { Position } from '../../shared/components/Position'
import { TTL } from '../../shared/components/TTL'
import { Velocity } from '../../shared/components/Velocity'
import { applyDamage } from '../../shared/damage'
import { aimAhead } from '../aim'
import { EnemyProjectile } from '../components/EnemyProjectile'
import type { EnemyProjectileDef } from '../definitions/types'
import type { EnemyProjectilePool } from '../pool/enemyProjectilePool'

const distance = (a: number, b: number) =>
  Math.hypot(Position.x[a] - Position.x[b], Position.z[a] - Position.z[b])

/** Keeps a shot on the player it slows. */
const hold = (eid: number, player: number) => {
  Position.x[eid] = Position.x[player]
  // ponytail: a bit closer to the camera, so it is drawn over the player
  Position.z[eid] = Position.z[player] + 0.5
}

/** Slows the player, and leaves the shot on them while it lasts. */
const slow = (
  eid: number,
  player: number,
  { FACTOR, DURATION_S, IMMUNITY_S }: NonNullable<EnemyProjectileDef['SLOW']>
) => {
  Slow.factor[player] = FACTOR
  Slow.remaining[player] = DURATION_S
  Slow.immunity[player] = DURATION_S + IMMUNITY_S
  EnemyProjectile.stuck[eid] = 1
  TTL.remaining[eid] = DURATION_S
  Velocity.x[eid] = 0
  Velocity.z[eid] = 0
}

/** Sends a shot ahead of the player, in the direction they move. */
const launch = (eid: number, player: number, speed: number, lead: number) => {
  const velocity = aimAhead(
    {
      x: Position.x[player] - Position.x[eid],
      z: Position.z[player] - Position.z[eid]
    },
    { x: Player.moveX[player], z: Player.moveZ[player] },
    speed,
    lead
  )
  Velocity.x[eid] = velocity.x
  Velocity.z[eid] = velocity.z
}

/** Launches the shots, hits the player with them and ends them. */
export function createFlightSystem(
  world: World & { playerEid: number },
  def: EnemyProjectileDef,
  pool: EnemyProjectilePool
) {
  const run = getRunStats(world)

  const windUp = (eid: number, player: number, dt: number) => {
    EnemyProjectile.windup[eid] -= dt
    if (EnemyProjectile.windup[eid] <= 0)
      launch(
        eid,
        player,
        PLAYER_SPEED * run.movementSpeed * def.SPEED_RATIO,
        def.LEAD
      )
  }

  const hit = (eid: number, player: number) => {
    // ponytail: a shot that is dodged, or cannot slow again, is used up
    if (Math.random() < run.dodge) {
      pool.release(eid)
      return
    }
    if (def.DAMAGE > 0) applyDamage(player, def.DAMAGE)
    if (def.SLOW && Slow.immunity[player] === 0) slow(eid, player, def.SLOW)
    else pool.release(eid)
  }

  const updateShot = (eid: number, player: number, dt: number) => {
    if (EnemyProjectile.windup[eid] > 0) {
      windUp(eid, player, dt)
      return
    }
    TTL.remaining[eid] -= dt
    if (TTL.remaining[eid] <= 0) pool.release(eid)
    else if (EnemyProjectile.stuck[eid] === 1) hold(eid, player)
    else if (distance(eid, player) <= def.HIT_RADIUS) hit(eid, player)
  }

  return {
    update(dt: number) {
      pool.active().forEach((eid) => updateShot(eid, world.playerEid, dt))
    }
  }
}
