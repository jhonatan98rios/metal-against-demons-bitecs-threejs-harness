import { describe, expect, it } from 'vitest'

import { setupWorld } from '../core/bootstrap/setup'
import { ARENA } from '../core/scenarios/definitions'
import { Position } from '../core/shared/components/Position'
import { createCharacterController } from './characterController'

function walk(axis: { x: number; z: number }, seconds: number) {
  const world = setupWorld()
  const controller = createCharacterController(world, { getAxis: () => axis })
  controller.update(seconds)
  return {
    x: Position.x[world.playerEid],
    z: Position.z[world.playerEid]
  }
}

describe('arena limits', () => {
  it('moves freely inside the arena', () => {
    expect(walk({ x: 1, z: 0 }, 1)).toEqual({ x: 50, z: 0 })
  })

  it.each([
    [1, 1],
    [-1, -1]
  ])('stops the player at the corner %d, %d', (x, z) => {
    expect(walk({ x, z }, 1000)).toEqual({
      x: x * ARENA.HALF_X,
      z: z * ARENA.HALF_Z
    })
  })
})
