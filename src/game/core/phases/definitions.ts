import { APPARITION } from '../enemies/definitions/apparition'
import { BOSS_1 } from '../enemies/definitions/boss1'
import { BOSS_2 } from '../enemies/definitions/boss2'
import { BOSS_3 } from '../enemies/definitions/boss3'
import { CRAWLER } from '../enemies/definitions/crawler'
import { DRAGON } from '../enemies/definitions/dragon'
import { SCORPION } from '../enemies/definitions/scorpion'
import { SPIDER } from '../enemies/definitions/spider'
import type { BossDef, EnemyDef } from '../enemies/definitions/types'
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
  /**
   * Enemy types of the horde. Each one has the same chance to spawn.
   * At most one of them shoots.
   */
  enemies: readonly EnemyDef[]
  /** Most common enemies alive at the same time. The boss is not counted. */
  maxActive: number
  /** Seconds between enemy spawns */
  spawnInterval: number
  scenario: SCENARIOS
  /** Song that loops during the phase */
  music: string
  /** Video shown each time the phase is opened, before the game. Skippable. */
  cutscene?: string
  /** Out of the menu and not playable, until its map and boss are done */
  disabled?: boolean
}

const ALL_PHASES: PhaseDef[] = [
  {
    id: 'phase-1',
    name: 'First Contact',
    description: 'Endless horde — survive until the demon comes, then kill it',
    boss: { def: BOSS_1, spawnAtS: 60 },
    enemies: [APPARITION, SCORPION],
    maxActive: 200,
    spawnInterval: 0.6,
    scenario: SCENARIOS.LEVEL1,
    music: '/themes/prepare-to-fight.mp3',
    cutscene: '/videos/phase-1.mp4'
  },
  {
    id: 'phase-2',
    name: 'Rising Tide',
    description: 'The beast is already here — grow strong enough to kill it',
    boss: { def: BOSS_2, spawnAtS: 0 },
    enemies: [APPARITION, CRAWLER, DRAGON],
    maxActive: 200,
    spawnInterval: 0.5,
    scenario: SCENARIOS.LEVEL2,
    music: '/themes/death-is-the-enemy.mp3'
  },
  {
    id: 'phase-3',
    name: 'Full Assault',
    description: 'A thicker horde, and wings above it — kill the gargoyle',
    boss: { def: BOSS_3, spawnAtS: 90 },
    enemies: [APPARITION, CRAWLER, SPIDER],
    maxActive: 300,
    spawnInterval: 0.3,
    scenario: SCENARIOS.LEVEL3,
    music: '/themes/sixth-mass-extinction.mp3'
  },
  {
    id: 'phase-4',
    name: 'The Swarm',
    description: '5000 enemies — the true horde arrives',
    enemyCount: 5000,
    enemies: [APPARITION, CRAWLER, SCORPION, SPIDER, DRAGON],
    maxActive: 5000,
    spawnInterval: 0.12,
    scenario: SCENARIOS.LEVEL4,
    music: '/themes/dark-dust-dispatcher.mp3',
    disabled: true
  }
]

// ponytail: saved progress is an index in this list, so only disable from the end
export const PHASES = ALL_PHASES.filter((phase) => !phase.disabled)

export function getPhase(id: string): PhaseDef | undefined {
  return PHASES.find((p) => p.id === id)
}

export const DEFAULT_PHASE = PHASES[0]
