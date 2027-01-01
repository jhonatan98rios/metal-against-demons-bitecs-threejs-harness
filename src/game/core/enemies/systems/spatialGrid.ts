/**
 * Spatial grid for the boids: enemies copied into cell order, plus totals per
 * cell. Rebuilt on every boids tick without allocating.
 */
import { Position } from '../../shared/components/Position'
import { Velocity } from '../../shared/components/Velocity'
import { MAX_ENTITIES } from '../../shared/constants'

export const CELL_SIZE = 8
export const GRID_SIZE = 256
export const GRID_HALF = GRID_SIZE >> 1
const GRID_CELL_COUNT = GRID_SIZE * GRID_SIZE

// ponytail: neighbors of a cell sit side by side in these arrays, so the pair
// loop reads memory in order instead of jumping between entity ids
export function createGrid() {
  return {
    count: new Int32Array(GRID_CELL_COUNT),
    start: new Int32Array(GRID_CELL_COUNT),
    // ponytail: a plain array emptied every tick would be allocated again
    usedCells: new Int32Array(MAX_ENTITIES),
    used: 0,
    /** Position in the sorted arrays of the enemy at each query index. */
    slots: new Int32Array(MAX_ENTITIES),
    x: new Float32Array(MAX_ENTITIES),
    z: new Float32Array(MAX_ENTITIES),
    vx: new Float32Array(MAX_ENTITIES),
    vz: new Float32Array(MAX_ENTITIES),
    // totals per cell, so alignment and cohesion need no pair loop
    sumX: new Float64Array(GRID_CELL_COUNT),
    sumZ: new Float64Array(GRID_CELL_COUNT),
    sumVx: new Float64Array(GRID_CELL_COUNT),
    sumVz: new Float64Array(GRID_CELL_COUNT)
  }
}

export type Grid = ReturnType<typeof createGrid>

// ponytail: clamped, so an enemy past the grid shares the border cell
export const cellCoord = (value: number) =>
  Math.max(
    0,
    Math.min(GRID_SIZE - 1, Math.floor(value / CELL_SIZE) + GRID_HALF)
  )

const cellOf = (eid: number) =>
  cellCoord(Position.x[eid]) * GRID_SIZE + cellCoord(Position.z[eid])

function addToTotals(grid: Grid, cell: number, slot: number): void {
  grid.sumX[cell] += grid.x[slot]
  grid.sumZ[cell] += grid.z[slot]
  grid.sumVx[cell] += grid.vx[slot]
  grid.sumVz[cell] += grid.vz[slot]
}

/** Counting sort by cell, O(N): only the cells in use are visited. */
export function buildSpatialGrid(
  entities: readonly number[],
  grid: Grid
): void {
  const { count, start, usedCells, slots } = grid
  // eslint-disable-next-line functional/no-let
  for (let i = 0; i < grid.used; i++) count[usedCells[i]] = 0
  grid.used = 0

  // eslint-disable-next-line functional/no-let
  for (let i = 0; i < entities.length; i++) {
    const cell = cellOf(entities[i])
    slots[i] = cell
    if (count[cell]++ === 0) usedCells[grid.used++] = cell
  }

  // eslint-disable-next-line functional/no-let
  let next = 0
  // eslint-disable-next-line functional/no-let
  for (let i = 0; i < grid.used; i++) {
    const cell = usedCells[i]
    start[cell] = next
    next += count[cell]
    count[cell] = 0
    grid.sumX[cell] = grid.sumZ[cell] = 0
    grid.sumVx[cell] = grid.sumVz[cell] = 0
  }

  // eslint-disable-next-line functional/no-let
  for (let i = 0; i < entities.length; i++) {
    const eid = entities[i]
    const cell = slots[i]
    const slot = start[cell] + count[cell]++
    slots[i] = slot
    grid.x[slot] = Position.x[eid]
    grid.z[slot] = Position.z[eid]
    grid.vx[slot] = Velocity.x[eid]
    grid.vz[slot] = Velocity.z[eid]
    addToTotals(grid, cell, slot)
  }
}
