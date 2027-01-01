import {
  addComponent,
  addEntity,
  Not,
  query,
  removeComponent,
  type World
} from 'bitecs'

import { registerSkill } from '../registry'
import { SKILL_ID } from '../skillIds'
import type { SkillDefinition } from '../types'
import { areaStatsAt, damageAreas, formatStat, type AreaStats } from '../area'
import { Vinyl } from '../components/Vinyl'
import { Enemy } from '../../enemies/components/Enemy'
import { HitCooldown } from '../../shared/components/HitCooldown'
import { Inactive } from '../../shared/components/Inactive'
import { writeStats } from '../../shared/componentFields'
import { Position } from '../../shared/components/Position'

const TURN = Math.PI * 2
/**
 * Distance from the player to the center of a record, in record radii. The
 * smallest that fits 6 records without overlap: the gap around the player,
 * where nothing is cut, is then as small as it can be.
 */
const ORBIT_RATIO = 2
/** Part of a turn before the same enemy can be cut again. */
const COOLDOWN_TURNS = 0.4

/** `interval` is the time of one turn, and `radius` is that of one record. */
type VinylStats = AreaStats & { count: number }

const BASE: VinylStats = { damage: 1, interval: 2, radius: 1.8, count: 2 }

const UPGRADES: SkillDefinition['upgrades'] = [
  { level: 2, patch: { damage: 0.25, radius: 0.2, count: 1 } },
  { level: 3, patch: { damage: 0.5, interval: -0.4, radius: 0.5, count: 2 } },
  { level: 4, patch: { damage: 1, interval: -0.4, radius: 0.8, count: 3 } },
  { level: 5, patch: { damage: 2, interval: -0.8, radius: 1.2, count: 4 } }
]

/** Every record made so far. The ones in use are not `Inactive`. */
const allVinyls = (world: World) => [...query(world, [Vinyl])]
const activeVinyls = (world: World) => [...query(world, [Vinyl, Not(Inactive)])]

function addMissingVinyls(world: World, count: number) {
  const missing = Math.max(0, count - allVinyls(world).length)
  Array.from({ length: missing }, () => {
    const eid = addEntity(world)
    for (const component of [Vinyl, Position, Inactive])
      addComponent(world, eid, component)
  })
}

function placeVinyl(eid: number, playerEid: number) {
  const orbit = Vinyl.radius[eid] * ORBIT_RATIO
  const angle = Vinyl.angle[eid]
  Position.x[eid] = Position.x[playerEid] + Math.cos(angle) * orbit
  Position.y[eid] = Position.y[playerEid]
  Position.z[eid] = Position.z[playerEid] + Math.sin(angle) * orbit
}

/** Puts the records of a level around the player, evenly spaced. */
function arrangeVinyls(world: World, playerEid: number, level: number) {
  const { count, ...stats } = areaStatsAt(BASE, UPGRADES, level)
  addMissingVinyls(world, count)
  const eids = allVinyls(world).slice(0, count)
  const start = Vinyl.angle[eids[0]]
  for (const [index, eid] of eids.entries()) {
    writeStats(Vinyl, eid, stats)
    Vinyl.level[eid] = level
    Vinyl.angle[eid] = (start + (index / count) * TURN) % TURN
    placeVinyl(eid, playerEid)
    removeComponent(world, eid, Inactive)
  }
}

function coolDown(world: World, dt: number) {
  const { remaining } = HitCooldown
  for (const eid of query(world, [Enemy, Not(Inactive)]))
    remaining[eid] = Math.max(0, remaining[eid] - dt)
}

/** True if the enemy can be cut now, and then starts its wait. */
function claimCut(enemyEid: number, wait: number): boolean {
  // ponytail: tolerance, or eight steps of 0.1 could fall short of 0.8
  if (HitCooldown.remaining[enemyEid] > 1e-4) return false
  HitCooldown.remaining[enemyEid] = wait
  return true
}

function cut(world: World, eid: number) {
  const wait = Vinyl.interval[eid] * COOLDOWN_TURNS
  const area = {
    x: Position.x[eid],
    z: Position.z[eid],
    radius: Vinyl.radius[eid]
  }
  damageAreas(world, [area], Vinyl.damage[eid], (enemyEid) =>
    claimCut(enemyEid, wait)
  )
}

function createSpinningVinyls(world: World, playerEid: number, level: number) {
  const setLevel = (next: number) => arrangeVinyls(world, playerEid, next)

  setLevel(level)

  return {
    update(dt: number) {
      coolDown(world, dt)
      for (const eid of activeVinyls(world)) {
        const turned = (dt / Vinyl.interval[eid]) * TURN
        Vinyl.angle[eid] = (Vinyl.angle[eid] + turned) % TURN
        placeVinyl(eid, playerEid)
        cut(world, eid)
      }
    },
    destroy() {
      for (const eid of activeVinyls(world)) {
        Vinyl.angle[eid] = 0
        addComponent(world, eid, Inactive)
      }
    },
    setLevel
  }
}

function getDetail(level: number): string {
  const stats = areaStatsAt(BASE, UPGRADES, level)
  return [
    'Sharp records circle you and cut every enemy they touch.',
    `Damage: ${formatStat(stats.damage)}`,
    `Records: ${stats.count}`,
    `Turn time: ${stats.interval.toFixed(2)}s`,
    `Radius: ${formatStat(stats.radius * (ORBIT_RATIO + 1))}`
  ].join('\n')
}

registerSkill({
  id: SKILL_ID.SPINNING_VINYLS,
  name: 'Spinning Vinyls',
  icon: '/skills/spinning_vinyl.png',
  iconColumns: 4,
  description: 'Sharp records circle around you',
  maxLevel: 5,
  upgrades: UPGRADES,
  create: createSpinningVinyls,
  getDetail
})
