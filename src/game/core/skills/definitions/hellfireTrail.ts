import type { World } from 'bitecs'

import { registerSkill } from '../registry'
import { SKILL_ID } from '../skillIds'
import type { SkillDefinition } from '../types'
import {
  areaStatsAt,
  createTimer,
  damageAreas,
  formatStat,
  type AreaStats
} from '../area'
import { createProjectilePool } from '../../projectiles/pool/projectilePool'
import { Projectile } from '../../projectiles/components/Projectile'
import { Position } from '../../shared/components/Position'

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

type Flame = {
  eid: number
  x: number
  z: number
  radius: number
  timeLeft: number
  pool: FlamePool
}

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

/** The flames on the ground, oldest first. */
function createFlames(world: World) {
  // ponytail: a pool per level, made when the level is reached. A sprite keeps
  // the size and sheet it was made with, so old flames keep their look
  const pools = new Map<string, FlamePool>()
  const flames: Flame[] = []

  const remove = (index: number) => {
    const [flame] = flames.splice(index, 1)
    flame.pool.release(flame.eid)
  }

  const getPool = (level: number, radius: number) => {
    // the radius also changes between runs, with the attributes
    const key = `${level}:${radius}`
    const pool = pools.get(key) ?? createFlamePool(world, level, radius)
    pools.set(key, pool)
    return pool
  }

  return {
    all: flames as readonly Flame[],
    drop(x: number, z: number, level: number, stats: FlameStats) {
      const { radius, duration } = stats
      const pool = getPool(level, radius)
      if (flames.filter((flame) => flame.pool === pool).length >= POOL_SIZE)
        remove(flames.findIndex((flame) => flame.pool === pool))
      const eid = pool.acquire(x, z, 0, 0, duration)
      Projectile.poolId[eid] = POOL_ID
      Position.y[eid] = FEET_Y + radius
      flames.push({ eid, x, z, radius, timeLeft: duration, pool })
    },
    age(dt: number) {
      // eslint-disable-next-line functional/no-let
      for (let i = flames.length - 1; i >= 0; i--) {
        flames[i].timeLeft -= dt
        if (flames[i].timeLeft <= 0) remove(i)
      }
    },
    clear() {
      while (flames.length > 0) remove(flames.length - 1)
    }
  }
}

function createHellfireTrail(world: World, playerEid: number, level: number) {
  const flames = createFlames(world)
  const dropTimer = createTimer()
  const damageTimer = createTimer()
  const current = { level, stats: areaStatsAt(BASE, UPGRADES, level) }

  return {
    update(dt: number) {
      const { stats } = current
      flames.age(dt)
      if (dropTimer.tick(dt, stats.interval)) {
        const { x, z } = Position
        flames.drop(x[playerEid], z[playerEid], current.level, stats)
      }
      if (damageTimer.tick(dt, DAMAGE_TICK_S))
        damageAreas(world, flames.all, stats.damage * DAMAGE_TICK_S)
    },
    destroy() {
      flames.clear()
      dropTimer.reset()
      damageTimer.reset()
    },
    setLevel(next: number) {
      current.level = next
      current.stats = areaStatsAt(BASE, UPGRADES, next)
    }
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
