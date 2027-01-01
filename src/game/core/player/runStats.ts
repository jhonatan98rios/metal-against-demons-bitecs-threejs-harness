/**
 * Final player stats of a run: base values, plus the player level, plus the
 * store items. Single source for gameplay.
 */
import type { World } from 'bitecs'

import { loadPlayerState } from './meta'
import {
  STORE_ITEMS,
  itemBonus,
  loadItemLevels,
  type ItemStat
} from '../store/upgrades'

type RunStats = Record<ItemStat, number>

/** Walking speed in units per second, before `movementSpeed`. */
export const PLAYER_SPEED = 20

/** Stats of a level 1 player without items. All but health and dodge are multipliers. */
export const BASE_STATS: Readonly<RunStats> = {
  health: 100,
  baseDamage: 1,
  attackSpeed: 1,
  attackRange: 1,
  movementSpeed: 1,
  luck: 1,
  holyBoltDamage: 1,
  vampireHordeDamage: 1,
  skyfallDamage: 1,
  pickupRadius: 1,
  coins: 1,
  dodge: 0
}

/**
 * What each player level adds, for free. Smaller than one level of the item of
 * the same stat, so coins stay worth it but are not needed to win.
 */
const LEVEL_STEPS: Partial<RunStats> = {
  health: 5,
  baseDamage: 0.02,
  attackSpeed: 0.02,
  attackRange: 0.02,
  movementSpeed: 0.01,
  luck: 0.02
}

/** Total bonus of a stat at a player level. Level 1 gives none. */
export function levelBonus(stat: ItemStat, level: number): number {
  return (LEVEL_STEPS[stat] ?? 0) * (level - 1)
}

/** Reads the saved level and items. In a run, use `getRunStats` instead. */
export function loadRunStats(): RunStats {
  const levels = loadItemLevels()
  const { level } = loadPlayerState()
  const stats: RunStats = { ...BASE_STATS }
  for (const stat of Object.keys(stats) as ItemStat[])
    stats[stat] += levelBonus(stat, level)
  for (const item of STORE_ITEMS)
    stats[item.stat] += itemBonus(item, levels[item.id])
  return stats
}

const instances = new WeakMap<World, RunStats>()

/**
 * The stats of the run in this world. Always the same object: a restart
 * refreshes it, so keep the object and read the fields when they are needed.
 */
export function getRunStats(world: World): RunStats {
  const current = instances.get(world)
  if (current) return current
  const stats = loadRunStats()
  instances.set(world, stats)
  return stats
}

/** The player can level up at the end of a run, so a restart reads it again. */
export function refreshRunStats(world: World): void {
  Object.assign(getRunStats(world), loadRunStats())
}

type SkillDamageStat = 'holyBoltDamage' | 'vampireHordeDamage' | 'skyfallDamage'

/** Applies the run stats every skill shares, plus its own item if it has one. */
export function boostSkill<T extends { damage: number; interval: number }>(
  skill: T,
  run: RunStats,
  damageStat?: SkillDamageStat
): T {
  return {
    ...skill,
    damage: skill.damage * run.baseDamage * (damageStat ? run[damageStat] : 1),
    interval: skill.interval / run.attackSpeed
  }
}
