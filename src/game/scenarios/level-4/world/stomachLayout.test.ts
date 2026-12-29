import { describe, expect, it } from 'vitest'

import { ARENA } from '../../../core/scenarios/definitions'
import { layStomach, stomachObstacles } from './stomachLayout'

const STEP = 4

/** Places of the arena that the player reaches on foot from the start. */
function walkFrom(blocked: (x: number, z: number) => boolean) {
  const key = (x: number, z: number) => `${x}:${z}`
  const seen = new Set([key(32, 0)])
  const open = [[32, 0]]
  for (const [x, z] of open) {
    for (const [dx, dz] of [
      [STEP, 0],
      [-STEP, 0],
      [0, STEP],
      [0, -STEP]
    ]) {
      const [nx, nz] = [x + dx, z + dz]
      const outside = Math.abs(nx) > ARENA.HALF_X || Math.abs(nz) > ARENA.HALF_Z
      if (outside || seen.has(key(nx, nz)) || blocked(nx, nz)) continue
      seen.add(key(nx, nz))
      open.push([nx, nz])
    }
  }
  return seen
}

describe('stomach', () => {
  const stomach = layStomach()
  const obstacles = stomachObstacles(stomach)

  it('has ribs, pools, skulls and small remains', () => {
    expect(stomach.ribs.length).toBeGreaterThan(15)
    expect(stomach.pools.length).toBeGreaterThan(15)
    expect(stomach.skulls.length).toBeGreaterThan(10)
    expect(stomach.remains.length).toBeGreaterThan(20)
  })

  it('keeps the start of the player free and stays inside the arena', () => {
    for (const { x, z, radius } of obstacles) {
      expect(Math.hypot(x - 30, z)).toBeGreaterThan(radius + 5)
      expect(Math.abs(x)).toBeLessThan(ARENA.HALF_X)
      expect(Math.abs(z)).toBeLessThan(ARENA.HALF_Z)
    }
  })

  it('closes no place of the arena', () => {
    const blocked = (x: number, z: number) =>
      obstacles.some((o) => Math.hypot(x - o.x, z - o.z) < o.radius)
    const columns = (ARENA.HALF_X * 2) / STEP + 1
    const rows = (ARENA.HALF_Z * 2) / STEP + 1
    const free = Array.from({ length: columns * rows }, (_, i) => [
      (i % columns) * STEP - ARENA.HALF_X,
      Math.floor(i / columns) * STEP - ARENA.HALF_Z
    ]).filter(([x, z]) => !blocked(x, z))
    expect(walkFrom(blocked).size).toBe(free.length)
  })
})
