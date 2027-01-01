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
import { Animation } from '../../shared/components/Animation'
import { Inactive } from '../../shared/components/Inactive'
import { Position } from '../../shared/components/Position'
import { Sprite } from '../../shared/components/Sprite'

const SHEET_COLUMNS = 4

const BASE: AreaStats = { damage: 0.5, interval: 1, radius: 5 }

const UPGRADES: SkillDefinition['upgrades'] = [
  { level: 2, patch: { damage: 0.25, radius: 1 } },
  { level: 3, patch: { damage: 0.5, interval: -0.2, radius: 1.5 } },
  { level: 4, patch: { damage: 1, interval: -0.2, radius: 3 } },
  { level: 5, patch: { damage: 1.5, interval: -0.4, radius: 5 } }
]

const sheetOf = (level: number) => `/skills/force_field_${level}.png`

function createFieldEntity(world: World): number {
  const eid = addEntity(world)
  for (const component of [Aura, Position, Sprite, Animation])
    addComponent(world, eid, component)
  Sprite.columns[eid] = SHEET_COLUMNS
  Sprite.rows[eid] = 1
  Animation.fps[eid] = 10
  Animation.endFrame[eid] = SHEET_COLUMNS - 1
  return eid
}

function createForceField(world: World, playerEid: number, level: number) {
  const eid = createFieldEntity(world)
  const timer = createTimer()
  const current = { stats: BASE }

  const follow = () => {
    Position.x[eid] = Position.x[playerEid]
    Position.z[eid] = Position.z[playerEid]
  }

  const setLevel = (next: number) => {
    current.stats = areaStatsAt(BASE, UPGRADES, next)
    Aura.radius[eid] = current.stats.radius
    Sprite.texture[eid] = sheetOf(next)
    follow()
    removeComponent(world, eid, Inactive)
  }

  setLevel(level)

  return {
    update(dt: number) {
      const { damage, interval, radius } = current.stats
      follow()
      if (!timer.tick(dt, interval)) return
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
  // ponytail: the sheets of the first levels are too faint for an icon
  icon: sheetOf(5),
  iconColumns: SHEET_COLUMNS,
  description: 'Hurts every enemy around you',
  maxLevel: 5,
  upgrades: UPGRADES,
  create: createForceField,
  getDetail
})
