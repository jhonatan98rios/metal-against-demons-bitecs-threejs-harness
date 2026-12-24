import { describe, expect, it } from 'vitest'

import { ARENA } from '../../../core/scenarios/definitions'
import { layTrees, trunkOf } from './treeLayout'

const trunks = layTrees().map(trunkOf)

describe('limbo trees', () => {
  it('stand inside the arena, away from where the player starts', () => {
    expect(trunks.length).toBeGreaterThan(80)
    for (const { x, z, radius } of trunks) {
      expect(Math.abs(x) + radius).toBeLessThan(ARENA.HALF_X)
      expect(Math.abs(z) + radius).toBeLessThan(ARENA.HALF_Z)
      expect(Math.hypot(x - 30, z)).toBeGreaterThan(radius + 20)
    }
  })

  it('always leave a way between two trunks', () => {
    trunks.forEach((a, i) => {
      for (const b of trunks.slice(i + 1)) {
        const gap = Math.hypot(a.x - b.x, a.z - b.z) - a.radius - b.radius
        expect(gap).toBeGreaterThan(8)
      }
    })
  })
})
