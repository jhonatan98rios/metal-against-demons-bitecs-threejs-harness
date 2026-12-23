import { afterEach, describe, expect, it, vi } from 'vitest'

import { setupWorld } from '../../bootstrap/setup'
import { BOIDS_DEFAULTS } from '../../shared/components/Boids'
import { Position } from '../../shared/components/Position'
import { Velocity } from '../../shared/components/Velocity'
import { setupApparition } from '../entity'
import { createEnemyPool } from '../pool/enemyPool'
import { createBoidsSystem } from './boidsSystem'

afterEach(() => vi.restoreAllMocks())

/** Sideways speed of an enemy with a neighbor `gap` units to its left. */
function pushFromNeighbor(gap: number) {
  const world = setupWorld()
  Position.x[world.playerEid] = 0
  Position.z[world.playerEid] = 0
  const pool = createEnemyPool(world, 2)
  const [enemy, neighbor] = [pool.acquire(), pool.acquire()]
  // straight ahead of the player, so pursuit never adds sideways speed
  setupApparition(enemy, 0, 10, false)
  setupApparition(neighbor, -gap, 10, false)
  vi.spyOn(performance, 'now').mockReturnValue(50)
  createBoidsSystem(world).update()
  return Velocity.x[enemy]
}

describe('separation radius', () => {
  const radius = BOIDS_DEFAULTS.SEPARATION_RADIUS

  it('pushes a neighbor inside the radius, in world units', () => {
    expect(pushFromNeighbor(radius - 0.1)).toBeGreaterThan(0)
  })

  it('ignores a neighbor outside the radius', () => {
    expect(pushFromNeighbor(radius + 0.1)).toBeCloseTo(0)
  })
})
