import type { World } from 'bitecs'

import type { createEnemyPool } from './core/enemies/pool/enemyPool'
import type { createEnemySpawnSystem } from './core/enemies/systems/spawnSystem'
import type { createEnemyProjectiles } from './core/enemyProjectiles'
import type { createOrbPool } from './core/orbs/pool/orbPool'
import { PHASES } from './core/phases/definitions'
import { createPlayerDeathSystem } from './core/player/deathSystem'
import { runXpRequirement } from './core/player/levelUpSystem'
import { grantRunRewards } from './core/player/meta'
import { getRunStats, refreshRunStats } from './core/player/runStats'
import { clearSlow } from './core/player/slow'
import { completePhase } from './core/progress/storage'
import { DamagePopup } from './core/shared/components/DamagePopup'
import { Health } from './core/shared/components/Health'
import { HitEffect } from './core/shared/components/HitEffect'
import { Position } from './core/shared/components/Position'
import { XP } from './core/shared/components/XP'
import type { createSkillManager } from './core/skills/manager'
import { SKILL_ID } from './core/skills/skillIds'
import type { createGameStateSystem } from './systems/gameStateSystem'
import { createVictorySystem } from './systems/victorySystem'

// ponytail: roguelite rewards the attempt — grant run XP on win AND death
export function wireRunEndings(
  world: World & { playerEid: number },
  gameState: ReturnType<typeof createGameStateSystem>,
  phaseIndex: number,
  collectOrbs: () => void
) {
  const grant = (onEnd: () => void) => () => {
    grantRunRewards(
      XP.level[world.playerEid],
      XP.current[world.playerEid],
      getRunStats(world).coins
    )
    onEnd()
  }
  const finish = grant(() => {
    completePhase(phaseIndex)
    gameState.setVictory()
  })
  return {
    playerDeath: createPlayerDeathSystem(
      world,
      grant(() => gameState.setGameOver())
    ),
    victory: createVictorySystem(
      world,
      () => {
        // ponytail: victory lands on the same frame as the last kill, so its
        // orb can never be picked up by walking — grant it before the rewards
        collectOrbs()
        finish()
      },
      PHASES[phaseIndex].boss !== undefined
    )
  }
}

function resetPlayer(pid: number, health: number) {
  Health.max[pid] = health
  Health.current[pid] = health
  DamagePopup.timer[pid] = 0
  HitEffect.timer[pid] = 0
  clearSlow(pid)
  Position.x[pid] = 30
  Position.y[pid] = 5
  Position.z[pid] = 0
  // ponytail: run XP is per-run — reset so rewards count this run only
  XP.current[pid] = 0
  XP.level[pid] = 1
  XP.next[pid] = runXpRequirement(1)
}

interface RunParts {
  enemyPool: ReturnType<typeof createEnemyPool>
  enemySpawn: ReturnType<typeof createEnemySpawnSystem>
  enemyProjectiles: ReturnType<typeof createEnemyProjectiles>
  orbPool: ReturnType<typeof createOrbPool>
  skillManager: ReturnType<typeof createSkillManager>
}

/** Skills every run begins with. */
export function giveStartingSkills(
  skillManager: ReturnType<typeof createSkillManager>
) {
  skillManager.activate(SKILL_ID.PROJECTILE, 1)
}

/** Puts the world back to the first frame of a run, without a page reload. */
export function restartRun(
  world: World & { playerEid: number },
  parts: RunParts
) {
  // ponytail: before the skills, which read the stats when they start
  refreshRunStats(world)
  resetPlayer(world.playerEid, getRunStats(world).health)
  parts.enemyPool.releaseAll()
  parts.enemySpawn.reset()
  parts.enemyProjectiles.reset()
  parts.orbPool.releaseAll()
  parts.skillManager.reset()
  giveStartingSkills(parts.skillManager)
}
