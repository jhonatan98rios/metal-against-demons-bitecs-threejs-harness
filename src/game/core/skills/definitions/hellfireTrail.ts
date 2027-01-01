import { addComponent, addEntity, Not, query, type World } from 'bitecs'

import { registerSkill } from '../registry'
import { SKILL_ID } from '../skillIds'
import type { SkillDefinition } from '../types'
import { areaStatsAt, damageAreas, formatStat, type AreaStats } from '../area'
import { Flame } from '../components/Flame'
import { FlameTrail } from '../components/FlameTrail'
import { createProjectilePool } from '../../projectiles/pool/projectilePool'
import { Projectile } from '../../projectiles/components/Projectile'
import {
  createDespawnSystem,
  releasePoolProjectiles
} from '../../projectiles/systems/despawnSystem'
import { Inactive } from '../../shared/components/Inactive'
import { tickTimer, writeStats } from '../../shared/componentFields'
import { Position } from '../../shared/components/Position'
import { TTL } from '../../shared/components/TTL'

// pool 1 = holy bolt, 2 = vampire horde, 3 = lightning strike. The collision
// system does not know this one: it would remove a flame on its first hit
const POOL_ID = 4
// ponytail: level 5 keeps 24 flames on the ground; the rest is for attackSpeed
const POOL_SIZE = 64
const DAMAGE_TICK_S = 0.5
/** Height of the feet of the player. */
const FEET_Y = 1
/** Frames in the sheet of each level. */
const SHEET_COLUMNS = [4, 4, 4, 6, 6]

/** `damage` is per second. */
type FlameStats = AreaStats & { duration: number }

const BASE: FlameStats = { damage: 1, interval: 1, radius: 1.5, duration: 5 }

const UPGRADES: SkillDefinition['upgrades'] = [
  { level: 2, patch: { damage: 0.5, radius: 0.5, duration: 1 } },
  { level: 3, patch: { damage: 1, interval: -0.25, radius: 1, duration: 2 } },
  { level: 4, patch: { damage: 2, interval: -0.25, radius: 1.5, duration: 3 } },
  { level: 5, patch: { damage: 3, interval: -0.5, radius: 2, duration: 7 } }
]

type FlamePool = ReturnType<typeof createProjectilePool>

function createFlamePool(world: World, level: number, radius: number) {
  const columns = SHEET_COLUMNS[level - 1]
  return createProjectilePool(world, POOL_SIZE, {
    texture: `/skills/fire_walk_${level}.png`,
    columns,
    rows: 1,
    width: radius * 2,
    height: radius * 2,
    fps: 10,
    startFrame: 0,
    endFrame: columns - 1,
    glow: 120
  })
}

/**
 * Free entities for each look of a flame. Everything about a flame in use is in
 * its components.
 */
function createFlamePools(world: World) {
  // ponytail: a pool per level, made when the level is reached. A sprite keeps
  // the size and sheet it was made with, so old flames keep their look
  const pools = new Map<string, FlamePool>()

  return (level: number, radius: number): FlamePool => {
    // the radius also changes between runs, with the attributes
    const key = `${level}:${radius}`
    const pool = pools.get(key) ?? createFlamePool(world, level, radius)
    pools.set(key, pool)
    return pool
  }
}

const activeFlames = (world: World) => [...query(world, [Flame, Not(Inactive)])]

/** The flame with this look that is closest to going out. */
function oldestFlame(world: World, level: number, radius: number): number {
  return activeFlames(world)
    .filter((eid) => Flame.level[eid] === level && Flame.radius[eid] === radius)
    .reduce((a, b) => (TTL.remaining[b] < TTL.remaining[a] ? b : a))
}

function createFlames(world: World) {
  const poolOf = createFlamePools(world)
  const release = (eid: number) =>
    poolOf(Flame.level[eid], Flame.radius[eid]).release(eid)

  return {
    release,
    /** Drops a flame of the trail at the feet of the player. */
    drop(trailEid: number, playerEid: number) {
      const level = FlameTrail.level[trailEid]
      const radius = FlameTrail.radius[trailEid]
      const acquire = () =>
        poolOf(level, radius).acquire(
          Position.x[playerEid],
          Position.z[playerEid],
          0,
          0,
          FlameTrail.duration[trailEid]
        )
      const free = acquire()
      if (free === -1) release(oldestFlame(world, level, radius))
      const eid = free === -1 ? acquire() : free
      addComponent(world, eid, Flame)
      Flame.level[eid] = level
      Flame.radius[eid] = radius
      Projectile.poolId[eid] = POOL_ID
      Position.y[eid] = FEET_Y + radius
    }
  }
}

function burn(world: World, damage: number) {
  const areas = activeFlames(world).map((eid) => ({
    x: Position.x[eid],
    z: Position.z[eid],
    radius: Flame.radius[eid]
  }))
  damageAreas(world, areas, damage)
}

function createHellfireTrail(world: World, playerEid: number, level: number) {
  const trail = addEntity(world)
  addComponent(world, trail, FlameTrail)
  const flames = createFlames(world)
  const despawn = createDespawnSystem(world, POOL_ID, flames.release)

  const setLevel = (next: number) => {
    writeStats(FlameTrail, trail, areaStatsAt(BASE, UPGRADES, next))
    FlameTrail.level[trail] = next
  }

  setLevel(level)

  return {
    update(dt: number) {
      const { sinceDrop, sinceBurn, interval, damage } = FlameTrail
      despawn.update(dt)
      if (tickTimer(sinceDrop, trail, dt, interval[trail]))
        flames.drop(trail, playerEid)
      if (tickTimer(sinceBurn, trail, dt, DAMAGE_TICK_S))
        burn(world, damage[trail] * DAMAGE_TICK_S)
    },
    destroy() {
      releasePoolProjectiles(world, POOL_ID, flames.release)
      FlameTrail.sinceDrop[trail] = 0
      FlameTrail.sinceBurn[trail] = 0
    },
    setLevel
  }
}

function getDetail(level: number): string {
  const stats = areaStatsAt(BASE, UPGRADES, level)
  return [
    'Leaves flames where you walk, burning every enemy that touches them.',
    `Damage per second: ${formatStat(stats.damage)}`,
    `Interval: ${stats.interval.toFixed(2)}s`,
    `Duration: ${stats.duration}s`,
    `Radius: ${formatStat(stats.radius)}`
  ].join('\n')
}

registerSkill({
  id: SKILL_ID.HELLFIRE_TRAIL,
  name: 'Hellfire Trail',
  icon: '/skills/fire_walk_3.png',
  iconColumns: SHEET_COLUMNS[2],
  description: 'Leaves burning flames where you walk',
  maxLevel: 5,
  upgrades: UPGRADES,
  create: createHellfireTrail,
  getDetail
})
