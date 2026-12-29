import { ARENA } from '../../core/scenarios/definitions'

export type Point = [x: number, y: number, z: number]
export type Side = 'north' | 'south' | 'west' | 'east'

// ponytail: room for a sprite standing on the arena limit
const WALL_GAP = 2
export const WALL_BOTTOM = -3
const WALL_HEIGHT = 95
/** How far the wall leans back per unit of height. */
const WALL_LEAN = 0.22

/** Where the rock starts, measured from the center of the arena. */
export const WALL_X = ARENA.HALF_X + WALL_GAP
export const WALL_Z = ARENA.HALF_Z + WALL_GAP

/** Fixed random number from 0 to 1 for a pair of numbers. */
export const hash = (x: number, y: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return n - Math.floor(n)
}

const smooth = (t: number) => t * t * (3 - 2 * t)

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Smooth noise from 0 to 1. */
export function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const tx = smooth(x - ix)
  const bottom = lerp(hash(ix, iy), hash(ix + 1, iy), tx)
  const top = lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), tx)
  return lerp(bottom, top, smooth(y - iy))
}

const SEED: Record<Side, number> = {
  north: 0,
  south: 1e3,
  west: 2e3,
  east: 3e3
}

/** How deep the rock is carved, from 0 (surface) to 1. */
export function carving(side: Side, along: number, y: number): number {
  const a = along + SEED[side]
  // ponytail: wide buttresses, then ledges, then broken rock. Stretched upwards,
  // because cliffs crack from top to bottom
  return (
    valueNoise(a / 42, y / 120) * 0.55 +
    valueNoise(a / 15, y / 38) * 0.3 +
    valueNoise(a / 6, y / 11) * 0.15
  )
}

const CARVE_DEPTH = 24
const FOOT_CARVE_DEPTH = 1
/** Height where the rock reaches its full relief. */
const FULL_CARVE_Y = 45

// ponytail: the player stops on a straight line, so the foot of the wall stays
// almost straight too. Deep carving there reads as an invisible wall
const carveDepth = (y: number): number =>
  lerp(
    FOOT_CARVE_DEPTH,
    CARVE_DEPTH,
    smooth(Math.min(1, Math.max(0, y / FULL_CARVE_Y)))
  )

/**
 * Point of a wall at a position along it and a height. `relief` is how far it is
 * behind the plain leaning wall, and never negative: nothing enters the arena.
 */
export function pointBehind(
  side: Side,
  along: number,
  y: number,
  relief: number
): Point {
  const depth = Math.max(0, y - WALL_BOTTOM) * WALL_LEAN + relief
  switch (side) {
    case 'north':
      return [along, y, -WALL_Z - depth]
    case 'south':
      return [along, y, WALL_Z + depth]
    case 'west':
      return [-WALL_X - depth, y, along]
    case 'east':
      return [WALL_X + depth, y, along]
  }
}

/** Point of the rock at a position along a wall and a height. */
export const wallPoint = (side: Side, along: number, y: number): Point =>
  pointBehind(side, along, y, carving(side, along, y) * carveDepth(y))

export const wallTop = (side: Side, along: number): number =>
  WALL_HEIGHT +
  (valueNoise((along + SEED[side]) / 40, 7) - 0.5) * 35 +
  (valueNoise((along + SEED[side]) / 11, 9) - 0.5) * 16
