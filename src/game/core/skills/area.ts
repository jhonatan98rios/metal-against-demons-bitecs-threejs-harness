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

/** Says when `interval` seconds have passed, at most once per call. */
export function createTimer() {
  const state = { elapsed: 0 }
  return {
    tick(dt: number, interval: number): boolean {
      state.elapsed = Math.min(state.elapsed + dt, interval)
      // ponytail: tolerance, or ten steps of 0.1 would fall short of 1
      if (state.elapsed < interval - 1e-6) return false
      state.elapsed = 0
      return true
    },
    reset() {
      state.elapsed = 0
    }
  }
}

/** Keeps an area that is always on from hitting the same enemy every frame. */
export function createHitCooldown() {
  const readyAt = new Map<number, number>()
  const state = { now: 0 }
  return {
    advance(dt: number) {
      state.now += dt
    },
    /** True if the enemy can be hit now, and then starts its wait. */
    claim(eid: number, seconds: number): boolean {
      if (state.now < (readyAt.get(eid) ?? 0) - 1e-6) return false
      readyAt.set(eid, state.now + seconds)
      return true
    },
    reset() {
      readyAt.clear()
      state.now = 0
    }
  }
}

export const formatStat = (value: number) => String(Number(value.toFixed(2)))
