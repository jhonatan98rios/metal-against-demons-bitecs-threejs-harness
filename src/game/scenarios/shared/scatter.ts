import type { Obstacle } from '../../core/scenarios/atmosphere'
import { ARENA } from '../../core/scenarios/definitions'
import { hash } from './rockSurface'

/** Where a copy of a model stands. */
export interface Placement {
  x: number
  z: number
  scale: number
  rotation: number
}

/** The player starts here, so nothing may stand on it. */
const START = { x: 30, z: 0 }
const START_CLEARING = 45

// ponytail: one model per cell, moved inside it. Never overlaps, and there is
// always room for the player between two of them
function placeAt(cell: number, column: number, row: number): Placement {
  const move = (seed: number) => (hash(column + seed, row - seed) - 0.5) * 0.55
  return {
    x: -ARENA.HALF_X + (column + 0.5 + move(3)) * cell,
    z: -ARENA.HALF_Z + (row + 0.5 + move(17)) * cell,
    scale: 0.75 + hash(column + 5, row + 41) * 0.5,
    rotation: hash(column + 29, row + 7) * Math.PI * 2
  }
}

/** Spreads places over the arena, one per cell. Always the same ones. */
export function scatter(cell: number): Placement[] {
  const columns = Math.floor((ARENA.HALF_X * 2) / cell)
  const rows = Math.floor((ARENA.HALF_Z * 2) / cell)
  return Array.from({ length: columns * rows }, (_, i) =>
    placeAt(cell, i % columns, Math.floor(i / columns))
  ).filter(({ x, z }) => Math.hypot(x - START.x, z - START.z) > START_CLEARING)
}

/** Small copies around the center of a cluster: how far, and how big. */
const CLUSTER = [
  [0, 0, 1],
  [6, 3, 0.8],
  [-5, 4, 0.7]
]

/** Three small copies in the place of a big one. */
export const cluster = (
  { x, z, rotation }: Placement,
  size: number
): Placement[] =>
  CLUSTER.map(([dx, dz, part], i) => ({
    x: x + dx,
    z: z + dz,
    scale: size * part,
    rotation: rotation + i * 2
  }))

/** Moves circles of a model to where a copy of it stands. */
export function feetOf(
  { x, z, scale, rotation }: Placement,
  feet: Obstacle[]
): Obstacle[] {
  const cos = Math.cos(rotation) * scale
  const sin = Math.sin(rotation) * scale
  return feet.map((foot) => ({
    x: x + foot.x * cos + foot.z * sin,
    z: z - foot.x * sin + foot.z * cos,
    radius: foot.radius * scale
  }))
}
