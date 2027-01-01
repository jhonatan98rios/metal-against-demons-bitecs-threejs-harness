import { addComponent, addEntity, removeComponent, type World } from 'bitecs'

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
import { Aura } from '../components/Aura'
import { Inactive } from '../../shared/components/Inactive'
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
  const timer = createTimer()
  const current = { stats: BASE }

  const follow = () => {
    Position.x[eid] = Position.x[playerEid]
    Position.y[eid] = Position.y[playerEid]
    Position.z[eid] = Position.z[playerEid]
  }

  const setLevel = (next: number) => {
    current.stats = areaStatsAt(BASE, UPGRADES, next)
    Aura.radius[eid] = current.stats.radius
    Aura.level[eid] = next
    follow()
    removeComponent(world, eid, Inactive)
  }

  setLevel(level)

  return {
    update(dt: number) {
      const { damage, interval, radius } = current.stats
      follow()
      Aura.sinceHit[eid] += dt
      if (!timer.tick(dt, interval)) return
      Aura.sinceHit[eid] = 0
      const area = { x: Position.x[eid], z: Position.z[eid], radius }
      damageAreas(world, [area], damage)
    },
    destroy() {
      addComponent(world, eid, Inactive)
      timer.reset()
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
