import { afterEach, describe, expect, it, vi } from 'vitest'

import { setupWorld } from '../../bootstrap/setup'
import { ARENA } from '../../scenarios/definitions'
import { Position } from '../../shared/components/Position'
import { createEnemyPool } from '../pool/enemyPool'
import { createEnemySpawnSystem, MIN_SPAWN_DISTANCE } from './spawnSystem'

afterEach(() => vi.restoreAllMocks())

/** Spawns one enemy exactly where the player stands. */
function spawnOnPlayer(x: number, z: number) {
  const world = setupWorld()
  Position.x[world.playerEid] = x
  Position.z[world.playerEid] = z
  const pool = createEnemyPool(world, 1)
  const acquired: number[] = []
  const acquire = () => {
    acquired.push(pool.acquire())
    return acquired[0]
  }
  const spawn = createEnemySpawnSystem(world, [
    { pool: { acquire }, interval: 0.1, total: 1 }
  ])
  vi.spyOn(Math, 'random')
    .mockReturnValueOnce((x / ARENA.HALF_X + 1) / 2)
    .mockReturnValueOnce((z / ARENA.HALF_Z + 1) / 2)
  spawn.update(0.1)
  return { x: Position.x[acquired[0]], z: Position.z[acquired[0]] }
}

describe('enemy spawn position', () => {
  it.each([
    [30, 0],
    [0, 0],
    [ARENA.HALF_X, ARENA.HALF_Z],
    [-ARENA.HALF_X, -ARENA.HALF_Z]
  ])('keeps its distance from a player at %d, %d', (x, z) => {
    const enemy = spawnOnPlayer(x, z)
    expect(Math.hypot(enemy.x - x, enemy.z - z)).toBeGreaterThanOrEqual(
      MIN_SPAWN_DISTANCE
    )
    expect(Math.abs(enemy.x)).toBeLessThanOrEqual(ARENA.HALF_X)
    expect(Math.abs(enemy.z)).toBeLessThanOrEqual(ARENA.HALF_Z)
  })
})
