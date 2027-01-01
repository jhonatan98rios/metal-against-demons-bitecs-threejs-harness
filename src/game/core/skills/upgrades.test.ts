import { describe, expect, it } from 'vitest'

import { getAllSkills } from './registry'
import './definitions/forceField'
import './definitions/hellfireTrail'
import './definitions/lightning'
import './definitions/projectile'
import './definitions/redBolt'
import './definitions/spinningVinyls'

describe('skill upgrades', () => {
  it.each(getAllSkills().map((def) => [def.name, def] as const))(
    '%s never loses a bonus when leveling up',
    (_name, def) => {
      const best = new Map<string, number>()

      for (const { level, patch } of def.upgrades) {
        for (const [stat, bonus] of Object.entries(patch)) {
          // ponytail: intervals improve downwards, so compare magnitudes
          const size = Math.abs(bonus)
          expect(size, `${stat} at level ${level}`).toBeGreaterThanOrEqual(
            best.get(stat) ?? 0
          )
          best.set(stat, size)
        }
      }
    }
  )
})
