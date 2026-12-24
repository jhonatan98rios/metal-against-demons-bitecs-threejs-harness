import { describe, expect, it } from 'vitest'

import { ARENA } from '../../../core/scenarios/definitions'
import { gardenObstacles, layGarden } from './gardenLayout'

describe('lust garden', () => {
  const garden = layGarden()
  const obstacles = gardenObstacles(garden)

  it('has roses, vines and bushes', () => {
    expect(garden.roses.length).toBeGreaterThan(20)
    expect(garden.vines.length).toBeGreaterThan(20)
    expect(garden.bushes.length).toBeGreaterThan(20)
  })

  it('keeps the start of the player free and stays inside the arena', () => {
    for (const { x, z, radius } of obstacles) {
      expect(Math.hypot(x - 30, z)).toBeGreaterThan(radius + 5)
      expect(Math.abs(x)).toBeLessThan(ARENA.HALF_X)
      expect(Math.abs(z)).toBeLessThan(ARENA.HALF_Z)
    }
  })
})
