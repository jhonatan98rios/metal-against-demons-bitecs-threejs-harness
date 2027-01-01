import { addComponent, addEntity, removeComponent, type World } from 'bitecs'

import { registerSkill } from '../registry'
import { SKILL_ID } from '../skillIds'
import type { SkillDefinition } from '../types'
import { areaStatsAt, damageAreas, formatStat, type AreaStats } from '../area'
import { Aura } from '../components/Aura'
import { Inactive } from '../../shared/components/Inactive'
import { tickTimer, writeStats } from '../../shared/componentFields'
import { Position } from '../../shared/components/Position'

const BASE: AreaStats = { damage: 0.5, interval: 1, radius: 5 }

const UPGRADES: SkillDefinition['upgrades'] = [
  { level: 2, patch: { damage: 0.25, radius: 1 } },
  { level: 3, patch: { damage: 0.5, interval: -0.2, radius: 1.5 } },
  { level: 4, patch: { damage: 1, interval: -0.2, radius: 3 } },
  { level: 5, patch: { damage: 1.5, interval: -0.4, radius: 5 } }
]

function createFieldEntity(world: World): number {
  const eid = addEntity(world)
  addComponent(world, eid, Aura)
  addComponent(world, eid, Position)
  return eid
}

function createForceField(world: World, playerEid: number, level: number) {
  const eid = createFieldEntity(world)

  const follow = () => {
    Position.x[eid] = Position.x[playerEid]
    Position.y[eid] = Position.y[playerEid]
    Position.z[eid] = Position.z[playerEid]
  }

  const setLevel = (next: number) => {
    writeStats(Aura, eid, areaStatsAt(BASE, UPGRADES, next))
    Aura.level[eid] = next
    follow()
    removeComponent(world, eid, Inactive)
  }

  setLevel(level)

  return {
    update(dt: number) {
      follow()
      if (!tickTimer(Aura.sinceHit, eid, dt, Aura.interval[eid])) return
      const radius = Aura.radius[eid]
      const area = { x: Position.x[eid], z: Position.z[eid], radius }
      damageAreas(world, [area], Aura.damage[eid])
    },
    destroy() {
      addComponent(world, eid, Inactive)
      Aura.sinceHit[eid] = 0
    },
    setLevel
  }
}

function getDetail(level: number): string {
  const stats = areaStatsAt(BASE, UPGRADES, level)
  return [
    'Surrounds you with a field that hurts every enemy inside it.',
    `Damage: ${formatStat(stats.damage)}`,
    `Interval: ${stats.interval.toFixed(2)}s`,
    `Radius: ${formatStat(stats.radius)}`
  ].join('\n')
}

registerSkill({
  id: SKILL_ID.FORCE_FIELD,
  name: 'Force Field',
  icon: '/skills/force_field_5.png',
  iconColumns: 4,
  description: 'Hurts every enemy around you',
  maxLevel: 5,
  upgrades: UPGRADES,
  create: createForceField,
  getDetail
})
