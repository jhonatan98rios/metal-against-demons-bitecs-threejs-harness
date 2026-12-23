import { World } from 'bitecs'

import { XP } from '../shared/components/XP'

interface LevelUpWorld extends World {
  playerEid?: number
}

/**
 * RPG level-up formula: next = prev × 1.5
 * Level 1→2: 100 XP, 2→3: 150 XP, 3→4: 225 XP, etc.
 * Excess XP carries over (e.g., gain 250 XP at level 1 → level 3 with 0 XP),
 * one level per update so each level gets its own upgrade choice.
 */
export function runXpRequirement(level: number): number {
  return Math.round(100 * 1.5 ** (level - 1))
}

export function createLevelUpSystem(world: World, onLevelUp: () => void) {
  const w = world as LevelUpWorld

  return {
    update() {
      const playerEid = w.playerEid
      if (typeof playerEid !== 'number') return

      // ponytail: one level per update — onLevelUp stops the game, and the
      // leftover XP triggers the next level once the player has chosen
      if (XP.current[playerEid] >= XP.next[playerEid]) {
        XP.current[playerEid] -= XP.next[playerEid]
        XP.level[playerEid] += 1
        if (XP.level[playerEid] > 255) XP.level[playerEid] = 255 // u8 cap
        // ponytail: recompute from formula — single source, no rounding drift
        XP.next[playerEid] = runXpRequirement(XP.level[playerEid])
        onLevelUp()
      }
    }
  }
}
