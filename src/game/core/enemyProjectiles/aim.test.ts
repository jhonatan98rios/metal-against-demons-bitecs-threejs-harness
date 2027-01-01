import { describe, expect, it } from 'vitest'

import { aimAhead } from './aim'

// The shot meets this target at 30, 40: 50 units in 2 s
const OFFSET = { x: 30, z: 0 }
const TARGET = { x: 0, z: 20 }
const SPEED = 25

describe('aimAhead', () => {
  it.each([
    ['where the target is', 0, 0],
    ['halfway to the meeting point', 0.5, 20],
    ['the meeting point', 1, 40]
  ])('aims at %s with a lead of %d', (_, lead, z) => {
    const velocity = aimAhead(OFFSET, TARGET, SPEED, lead)
    expect(velocity.z / velocity.x).toBeCloseTo(z / OFFSET.x)
    expect(Math.hypot(velocity.x, velocity.z)).toBeCloseTo(SPEED)
  })
})
