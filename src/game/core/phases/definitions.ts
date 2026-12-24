import { BOSS_1 } from '../enemies/definitions/boss1'
import { BOSS_2 } from '../enemies/definitions/boss2'
import { BOSS_3 } from '../enemies/definitions/boss3'
import type { BossDef } from '../enemies/definitions/types'
import { SCENARIOS } from '../scenarios/definitions'

interface BossEvent {
  def: BossDef
  /** Seconds of play before the boss appears. 0 = start of the run. */
  spawnAtS: number
}

/**
 * How a phase is won. With a boss, the horde never ends and the boss must die.
 * ponytail: `enemyCount` is only for a disabled phase still without a boss —
 * without one, an endless horde could never be won
 */
type PhaseGoal =
  | { boss: BossEvent; enemyCount?: undefined }
  | { boss?: undefined; enemyCount: number }

export type PhaseDef = PhaseGoal & {
  id: string
  name: string
  description: string
  /** Most common enemies alive at the same time. The boss is not counted. */
  maxActive: number
  /** Seconds between enemy spawns */
  spawnInterval: number
  scenario: SCENARIOS
  /** Out of the menu and not playable, until its map and boss are done */
  disabled?: boolean
}

const ALL_PHASES: PhaseDef[] = [
  {
    id: 'phase-1',
    name: 'First Contact',
    description: 'Endless horde — survive until the demon comes, then kill it',
    boss: { def: BOSS_1, spawnAtS: 60 },
    maxActive: 200,
    spawnInterval: 0.6,
    scenario: SCENARIOS.LEVEL1
  },
  {
    id: 'phase-2',
    name: 'Rising Tide',
    description: 'The beast is already here — grow strong enough to kill it',
    boss: { def: BOSS_2, spawnAtS: 0 },
    maxActive: 200,
    spawnInterval: 0.5,
    scenario: SCENARIOS.LEVEL2
  },
  {
    id: 'phase-3',
    name: 'Full Assault',
    description: 'A thicker horde, and wings above it — kill the gargoyle',
    boss: { def: BOSS_3, spawnAtS: 90 },
    maxActive: 300,
    spawnInterval: 0.3,
    scenario: SCENARIOS.LEVEL3
  },
  {
    id: 'phase-4',
    name: 'The Swarm',
    description: '5000 enemies — the true horde arrives',
    enemyCount: 5000,
    maxActive: 5000,
    spawnInterval: 0.12,
    scenario: SCENARIOS.LEVEL1,
    disabled: true
  }
]

// ponytail: saved progress is an index in this list, so only disable from the end
export const PHASES = ALL_PHASES.filter((phase) => !phase.disabled)

export function getPhase(id: string): PhaseDef | undefined {
  return PHASES.find((p) => p.id === id)
}

export const DEFAULT_PHASE = PHASES[0]
