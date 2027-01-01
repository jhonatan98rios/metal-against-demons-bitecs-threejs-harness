/** What the skills that damage an area have in common. */
import { Not, query, type World } from 'bitecs'

import { Enemy } from '../enemies/components/Enemy'
import { boostSkill, loadRunStats } from '../player/runStats'
import { Inactive } from '../shared/components/Inactive'
import { Position } from '../shared/components/Position'
import { applyDamage } from '../shared/damage'
import type { LevelUpgrade } from './types'

export type AreaStats = {
  damage: number
  /** Seconds between two flames or two hits of the field, or of one orbit. */
  interval: number
  radius: number
}

type Area = { x: number; z: number; radius: number }

/** Stats of a level, with the bonuses of the player level and the store in. */
export function areaStatsAt<T extends AreaStats>(
  base: T,
  upgrades: readonly LevelUpgrade[],
  level: number
): T {
  const stats: Record<string, number> = { ...base }
  for (const { level: from, patch } of upgrades) {
    if (from > level) break
    for (const [stat, bonus] of Object.entries(patch))
      stats[stat] = (base[stat as keyof T & string] as number) + bonus
  }
  const run = loadRunStats()
  const boosted = boostSkill(stats as T, run)
  return { ...boosted, radius: boosted.radius * run.attackRange }
}

function touches(eid: number, { x, z, radius }: Area): boolean {
  const dx = Position.x[eid] - x
  const dz = Position.z[eid] - z
  const reach = radius + Enemy.extraRadius[eid]
  return dx * dx + dz * dz <= reach * reach
}

/**
 * Hits every enemy in any of the areas. Areas that overlap hit it once.
 * `claim` is asked only about enemies in reach, and can refuse the hit.
 */
export function damageAreas(
  world: World,
  areas: readonly Area[],
  damage: number,
  claim: (eid: number) => boolean = () => true
): void {
  if (areas.length === 0) return
  for (const eid of query(world, [Enemy, Position, Not(Inactive)])) {
    if (areas.some((area) => touches(eid, area)) && claim(eid))
      applyDamage(eid, damage)
  }
}

/** Writes the stats of a level into the component of the entity that uses them. */
export function writeStats<K extends string>(
  component: Record<NoInfer<K>, Float32Array>,
  eid: number,
  stats: Record<K, number>
): void {
  for (const stat of Object.keys(stats) as K[])
    component[stat][eid] = stats[stat]
}

/**
 * Adds to a timer kept in a component field. Says when `interval` seconds have
 * passed, at most once per call, and then starts over.
 */
export function tickTimer(
  elapsed: Float32Array,
  eid: number,
  dt: number,
  interval: number
): boolean {
  elapsed[eid] += dt
  // ponytail: tolerance, or ten steps of 0.1 could fall short of 1
  if (elapsed[eid] < interval - 1e-4) return false
  elapsed[eid] = 0
  return true
}

export const formatStat = (value: number) => String(Number(value.toFixed(2)))
