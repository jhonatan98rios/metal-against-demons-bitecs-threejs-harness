/**
 * Persistent player meta-progression.
 *
 * Roguelite core: dying makes the player stronger, so this state survives
 * runs (level, XP, money, attributes). Single repository module — all
 * persistence goes through here, swap localStorage for a backend later.
 */
import { runXpRequirement } from './levelUpSystem'
import { APPARITION } from '../enemies/definitions/apparition'
import { CRAWLER } from '../enemies/definitions/crawler'

const STORAGE_KEY = 'mad-player'

export type Attribute =
  | 'health'
  | 'baseDamage'
  | 'attackSpeed'
  | 'attackRange'
  | 'movementSpeed'
  | 'luck'

export interface PlayerState {
  level: number
  experience: number
  money: number
  upgradePoints: number
  attributes: Record<Attribute, number>
}

const createDefaultState = (): PlayerState => ({
  level: 1,
  experience: 0,
  money: 0,
  upgradePoints: 0,
  // ponytail: baselines mirror live game values (Health 100, dmg 1, speed 1)
  attributes: {
    health: 100,
    baseDamage: 1,
    attackSpeed: 1,
    attackRange: 1,
    movementSpeed: 1,
    luck: 1
  }
})

// Upgrade step per point: health is chunky, the rest scale softly
const ATTRIBUTE_STEPS: Record<Attribute, number> = {
  health: 20,
  baseDamage: 0.2,
  attackSpeed: 0.2,
  attackRange: 0.2,
  // ponytail: stored as 1 base — apply movementSpeed * 20 to gameplay
  movementSpeed: 0.2,
  luck: 0.2
}

// ponytail: merge-with-defaults tolerates missing fields; strict schema later
const normalize = (raw: unknown): PlayerState => {
  if (typeof raw !== 'object' || raw === null) return createDefaultState()
  const partial = raw as Partial<PlayerState>
  const defaults = createDefaultState()
  return {
    ...defaults,
    ...partial,
    attributes: { ...defaults.attributes, ...partial.attributes }
  }
}

export function loadPlayerState(): PlayerState {
  if (typeof window === 'undefined') return createDefaultState()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    return raw === null ? createDefaultState() : normalize(JSON.parse(raw))
  } catch {
    return createDefaultState()
  }
}

export function savePlayerState(state: PlayerState): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

export function addExperience(state: PlayerState, amount: number): void {
  state.experience += amount
  // ponytail: while handles multi-level-ups from big rewards; +1 point each
  while (state.experience >= xpToNextLevel(state.level)) {
    state.experience -= xpToNextLevel(state.level)
    state.level += 1
    state.upgradePoints += 1
  }
  savePlayerState(state)
}

export function addMoney(state: PlayerState, amount: number): void {
  state.money = Math.max(0, state.money + amount)
  savePlayerState(state)
}

/** Deducts coins if the player can afford it. Returns false on overspend. */
export function spendMoney(state: PlayerState, amount: number): boolean {
  if (amount > state.money) return false
  state.money -= amount
  savePlayerState(state)
  return true
}

// Total XP earned in a run: sum of run thresholds 1..level-1 + current progress
export function runTotalXp(runLevel: number, runCurrentXp: number): number {
  // eslint-disable-next-line functional/no-let
  let total = runCurrentXp
  // eslint-disable-next-line functional/no-let
  for (let l = 1; l < runLevel; l += 1) {
    total += runXpRequirement(l)
  }
  return total
}

// ponytail: the average kill of phase 1, a 50/50 apparition/crawler split, pays
// 1 coin. The stronger enemies of later phases give more XP, so they pay more.
const AVERAGE_ENEMY_XP = (APPARITION.XP_VALUE + CRAWLER.XP_VALUE) / 2

/** Coins a run earned: 1 to 2 per common kill. A boss is worth many. */
export function runCoins(runXp: number): number {
  return Math.round(runXp / AVERAGE_ENEMY_XP)
}

// Interface between a finished run and meta progression — rewards the attempt
export function grantRunRewards(runLevel: number, runCurrentXp: number): void {
  const state = loadPlayerState()
  const total = runTotalXp(runLevel, runCurrentXp)
  addExperience(state, total)
  addMoney(state, runCoins(total))
}

// Level curve: 1000, 1500, 2250, ... — 10x the in-run curve (100, 150, ...)
export function xpToNextLevel(level: number): number {
  return Math.round(1000 * 1.5 ** (level - 1))
}

export function upgradeAttribute(
  state: PlayerState,
  attribute: Attribute
): void {
  if (state.upgradePoints <= 0) return
  state.upgradePoints -= 1
  // ponytail: round to 1 decimal — 0.2 steps drift in float otherwise
  state.attributes[attribute] =
    Math.round(
      (state.attributes[attribute] + ATTRIBUTE_STEPS[attribute]) * 10
    ) / 10
  savePlayerState(state)
}
