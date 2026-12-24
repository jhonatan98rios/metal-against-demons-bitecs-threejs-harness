import type { Obstacle } from '../../../core/scenarios/atmosphere'
import { ARENA } from '../../../core/scenarios/definitions'
import { hash } from '../../shared/rockSurface'

export interface Tree {
  x: number
  z: number
  scale: number
  rotation: number
}

/** Size of the square that holds one tree. */
const CELL = 64
/** Radius of the trunk of the model, at the height of the player. */
const TRUNK_RADIUS = 6.5
/** The player starts here, so no tree may stand on it. */
const START = { x: 30, z: 0 }
const START_CLEARING = 45

// ponytail: one tree per cell, moved inside it. Never overlaps, and two trees
// always leave room for the player
function treeAt(column: number, row: number): Tree {
  const move = (seed: number) => (hash(column + seed, row - seed) - 0.5) * 0.55
  return {
    x: -ARENA.HALF_X + (column + 0.5 + move(3)) * CELL,
    z: -ARENA.HALF_Z + (row + 0.5 + move(17)) * CELL,
    scale: 0.75 + hash(column + 5, row + 41) * 0.5,
    rotation: hash(column + 29, row + 7) * Math.PI * 2
  }
}

export function layTrees(): Tree[] {
  const columns = Math.floor((ARENA.HALF_X * 2) / CELL)
  const rows = Math.floor((ARENA.HALF_Z * 2) / CELL)
  return Array.from({ length: columns * rows }, (_, i) =>
    treeAt(i % columns, Math.floor(i / columns))
  ).filter(({ x, z }) => Math.hypot(x - START.x, z - START.z) > START_CLEARING)
}

export const trunkOf = ({ x, z, scale }: Tree): Obstacle => ({
  x,
  z,
  radius: TRUNK_RADIUS * scale
})
