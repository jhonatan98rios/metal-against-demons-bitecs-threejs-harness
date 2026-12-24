import { describe, expect, it } from 'vitest'

import { ARENA } from '../../core/scenarios/definitions'
import { wallPoint } from './rockSurface'

const steps = Array.from({ length: 121 }, (_, i) => (i - 60) * 5)
const heights = [-3, 0, 5, 20, 60, 110]

describe('arena walls', () => {
  it('never enter the area where the player can walk', () => {
    for (const along of steps)
      for (const y of heights) {
        expect(wallPoint('north', along, y)[2]).toBeLessThan(-ARENA.HALF_Z)
        expect(wallPoint('south', along, y)[2]).toBeGreaterThan(ARENA.HALF_Z)
        expect(wallPoint('west', along, y)[0]).toBeLessThan(-ARENA.HALF_X)
        expect(wallPoint('east', along, y)[0]).toBeGreaterThan(ARENA.HALF_X)
      }
  })

  it('start right where the player stops', () => {
    for (const along of steps) {
      expect(wallPoint('north', along, 0)[2]).toBeGreaterThan(-ARENA.HALF_Z - 4)
      expect(wallPoint('south', along, 0)[2]).toBeLessThan(ARENA.HALF_Z + 4)
      expect(wallPoint('west', along, 0)[0]).toBeGreaterThan(-ARENA.HALF_X - 4)
      expect(wallPoint('east', along, 0)[0]).toBeLessThan(ARENA.HALF_X + 4)
    }
  })
})
