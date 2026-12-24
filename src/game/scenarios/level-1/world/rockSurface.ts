import { ARENA } from '../../../core/scenarios/definitions'

export type Point = [x: number, y: number, z: number]
export type Side = 'north' | 'south' | 'west' | 'east'

/** Center of the road, and so of the tunnels. */
export const ROAD_X = 30
export const ROAD_WIDTH = 30

// ponytail: room for a sprite standing on the arena limit
const WALL_GAP = 2
export const WALL_BOTTOM = -3
const WALL_HEIGHT = 95
/** How far the wall leans back per unit of height. */
const WALL_LEAN = 0.22

// ponytail: a little narrower than the road, so the sand beside it stays outside
const TUNNEL_HALF_WIDTH = 14.6
const TUNNEL_HEIGHT = 30
export const TUNNEL_DEPTH = 70

/** Where the rock starts, measured from the center of the arena. */
export const WALL_X = ARENA.HALF_X + WALL_GAP
export const WALL_Z = ARENA.HALF_Z + WALL_GAP

const hash = (x: number, y: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return n - Math.floor(n)
}

const smooth = (t: number) => t * t * (3 - 2 * t)

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Smooth noise from 0 to 1. */
function valueNoise(x: number, y: number): number {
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

/** Point of a wall at a position along it and a height. */
export function wallPoint(side: Side, along: number, y: number): Point {
  // ponytail: always outwards, so the rock never enters the arena
  const depth =
    Math.max(0, y - WALL_BOTTOM) * WALL_LEAN +
    carving(side, along, y) * carveDepth(y)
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

export const wallTop = (side: Side, along: number): number =>
  WALL_HEIGHT +
  (valueNoise((along + SEED[side]) / 40, 7) - 0.5) * 35 +
  (valueNoise((along + SEED[side]) / 11, 9) - 0.5) * 16

/** Outline of the tunnel mouth, from its left foot to its right foot. */
export function tunnelArch(segments: number): { x: number; y: number }[] {
  return Array.from({ length: segments + 1 }, (_, i) => {
    const angle = Math.PI * (1 - i / segments)
    // ponytail: the power squares the arch, so its feet stand straight up
    const rise = Math.max(0, Math.sin(angle)) ** 0.5
    return {
      x: ROAD_X + Math.cos(angle) * TUNNEL_HALF_WIDTH,
      y: WALL_BOTTOM + rise * TUNNEL_HEIGHT
    }
  })
}
