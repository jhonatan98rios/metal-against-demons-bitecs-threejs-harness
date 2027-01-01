import { addComponent, addEntity, removeComponent, type World } from 'bitecs'

import { registerSkill } from '../registry'
import { SKILL_ID } from '../skillIds'
import type { SkillDefinition } from '../types'
import {
  areaStatsAt,
  createHitCooldown,
  damageAreas,
  formatStat,
  type AreaStats
} from '../area'
import { Vinyl } from '../components/Vinyl'
import { Inactive } from '../../shared/components/Inactive'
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

function createVinylEntity(world: World): number {
  const eid = addEntity(world)
  for (const component of [Vinyl, Position, Inactive])
    addComponent(world, eid, component)
  return eid
}

/** The records around the player, always evenly spaced. */
function createVinyls(world: World, playerEid: number) {
  const eids: number[] = []
  const state = { count: 0, angle: 0 }

  return {
    setLevel(level: number, { count, radius }: VinylStats) {
      while (eids.length < count) eids.push(createVinylEntity(world))
      state.count = count
      for (const eid of eids.slice(0, count)) {
        Vinyl.radius[eid] = radius
        Vinyl.level[eid] = level
        removeComponent(world, eid, Inactive)
      }
    },
    /** Moves the records by part of a turn and returns what they cover. */
    turn(turns: number, radius: number) {
      state.angle = (state.angle + turns * TURN) % TURN
      return eids.slice(0, state.count).map((eid, index) => {
        const angle = (state.angle + (index / state.count) * TURN) % TURN
        const x = Position.x[playerEid] + Math.cos(angle) * radius * ORBIT_RATIO
        const z = Position.z[playerEid] + Math.sin(angle) * radius * ORBIT_RATIO
        Vinyl.angle[eid] = angle
        Position.x[eid] = x
        Position.y[eid] = Position.y[playerEid]
        Position.z[eid] = z
        return { x, z, radius }
      })
    },
    clear() {
      state.count = 0
      state.angle = 0
      for (const eid of eids) addComponent(world, eid, Inactive)
    }
  }
}

function createSpinningVinyls(world: World, playerEid: number, level: number) {
  const vinyls = createVinyls(world, playerEid)
  const cooldown = createHitCooldown()
  const current = { stats: BASE }

  const setLevel = (next: number) => {
    current.stats = areaStatsAt(BASE, UPGRADES, next)
    vinyls.setLevel(next, current.stats)
    vinyls.turn(0, current.stats.radius)
  }

  setLevel(level)

  return {
    update(dt: number) {
      const { damage, interval, radius } = current.stats
      cooldown.advance(dt)
      const areas = vinyls.turn(dt / interval, radius)
      const claim = (eid: number) =>
        cooldown.claim(eid, interval * COOLDOWN_TURNS)
      damageAreas(world, areas, damage, claim)
    },
    destroy() {
      vinyls.clear()
      cooldown.reset()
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
