/**
 * Boids flocking system -- flat grid, fixed-timestep, LOD radii, debug metrics.
 *
 * Behavior:
 *   - Every entity gets velocity recomputed each boids tick (no staggering)
 *   - Distance-based LOD reduces neighbor radius, never disables flocking/pursuit
 *   - Pursuit scales with distance to prevent stationary clusters
 *   - Alignment/cohesion disabled below neighbor threshold (isolated entities)
 */
import { Not, query, World } from 'bitecs'

import { AnimationRow } from '../../shared/components/AnimationRow'
import { Boids } from '../../shared/components/Boids'
import { Enemy } from '../components/Enemy'
import { Inactive } from '../../shared/components/Inactive'
import { Position } from '../../shared/components/Position'
import { Velocity } from '../../shared/components/Velocity'
import {
  buildSpatialGrid,
  CELL_SIZE,
  cellCoord,
  createGrid,
  GRID_HALF,
  GRID_SIZE,
  type Grid
} from './spatialGrid'

interface BoidsWorld extends World {
  playerEid?: number
}

interface BoidsAccumulators {
  separationX: number
  separationZ: number
  alignmentX: number
  alignmentZ: number
  cohesionX: number
  cohesionZ: number
  neighborCount: number
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const BOID_TERMS = [Enemy, Position, Velocity, Boids, Not(Inactive)]
const BOIDS_MS_PER_TICK = 50 // 20 Hz
const MAX_ACCUM_MS = BOIDS_MS_PER_TICK * 4

const LOD_NEAR = 15
const LOD_NEAR_SQ = LOD_NEAR * LOD_NEAR
const LOD_MID = 35
const LOD_MID_SQ = LOD_MID * LOD_MID
const MIN_NEIGHBORS = 2
const DEBUG_BOIDS = false

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Turns the offset to the player into a unit vector. Zero within `reach`. */
const pursuitScale = (distToPlayer: number, reach: number) =>
  distToPlayer <= Math.max(0.01, reach) ? 0 : 1 / distToPlayer

/**
 * Speed of one axis before the limit: separation, alignment, cohesion, pursuit.
 * ponytail: plain numbers in and out — an object per enemy per tick fed the
 * garbage collector, whose pauses dropped frames on phones
 */
function axisForce(
  eid: number,
  separation: number,
  alignment: number,
  cohesion: number,
  pursuit: number
): number {
  return (
    separation * Boids.separationWeight[eid] +
    alignment * Boids.alignmentWeight[eid] +
    cohesion * Boids.cohesionWeight[eid] +
    pursuit * Boids.pursuitWeight[eid]
  )
}

/** What scales a speed down to maxSpeed. 1 when it is already below. */
function speedLimit(x: number, z: number, maxSpeed: number): number {
  const magSq = x * x + z * z
  return magSq > maxSpeed * maxSpeed ? maxSpeed / Math.sqrt(magSq) : 1
}

// ---------------------------------------------------------------------------
// Neighbor loop
// ---------------------------------------------------------------------------

interface NeighborSearch {
  slot: number
  cell: number
  x: number
  z: number
  separationRadSq: number
  perceptionRadSq: number
}

/** Scratch of one tick, reused for every enemy. */
interface Tick {
  grid: Grid
  search: NeighborSearch
  accumulators: BoidsAccumulators
}

/** Pushes away from every enemy of the cell inside the separation radius. */
function accumulateSeparation(
  grid: Grid,
  cell: number,
  search: NeighborSearch,
  accumulators: BoidsAccumulators
): void {
  const { x: xs, z: zs } = grid
  const { x, z, separationRadSq } = search
  const end = grid.start[cell] + grid.count[cell]

  // eslint-disable-next-line functional/no-let
  for (let slot = grid.start[cell]; slot < end; slot++) {
    const dx = x - xs[slot]
    const dz = z - zs[slot]
    const distSq = dx * dx + dz * dz
    if (distSq >= separationRadSq || distSq <= 0) continue
    // ponytail: unit push instead of 1/dist — stronger mid-range flock spread
    const invDist = 1 / Math.sqrt(distSq)
    accumulators.separationX += dx * invDist
    accumulators.separationZ += dz * invDist
  }
}

/** Alignment and cohesion with a whole cell, minus the enemy itself. */
function accumulateTotals(
  grid: Grid,
  cell: number,
  search: NeighborSearch,
  accumulators: BoidsAccumulators
): void {
  const { slot } = search
  const self = cell === search.cell ? 1 : 0
  accumulators.alignmentX += grid.sumVx[cell] - self * grid.vx[slot]
  accumulators.alignmentZ += grid.sumVz[cell] - self * grid.vz[slot]
  accumulators.cohesionX += grid.sumX[cell] - self * grid.x[slot]
  accumulators.cohesionZ += grid.sumZ[cell] - self * grid.z[slot]
  accumulators.neighborCount += grid.count[cell] - self
}

const square = (value: number) => value * value

/**
 * Separation is exact. Alignment and cohesion take the whole cell when its
 * center is in view: checking each enemy cost most of the tick.
 */
function accumulateCell(
  grid: Grid,
  ix: number,
  iz: number,
  search: NeighborSearch,
  accumulators: BoidsAccumulators
): void {
  const cell = ix * GRID_SIZE + iz
  if (grid.count[cell] === 0) return

  // distance from the enemy to the cell center, folded to one quadrant
  const half = CELL_SIZE / 2
  const dx = Math.abs(search.x - (ix - GRID_HALF) * CELL_SIZE - half)
  const dz = Math.abs(search.z - (iz - GRID_HALF) * CELL_SIZE - half)
  const nearSq = square(Math.max(0, dx - half)) + square(Math.max(0, dz - half))

  if (nearSq < search.separationRadSq)
    accumulateSeparation(grid, cell, search, accumulators)
  if (square(dx) + square(dz) < search.perceptionRadSq)
    accumulateTotals(grid, cell, search, accumulators)
}

/** Points the reused search at one enemy. */
function aimSearch(
  search: NeighborSearch,
  eid: number,
  slot: number,
  grid: Grid,
  attenuation: number
): void {
  search.slot = slot
  search.x = grid.x[slot]
  search.z = grid.z[slot]
  search.cell = cellCoord(search.x) * GRID_SIZE + cellCoord(search.z)
  search.separationRadSq = square(Boids.separationRadius[eid] * attenuation)
  search.perceptionRadSq = square(Boids.perceptionRadius[eid] * attenuation)
}

/** Visits the 3x3 cells around the enemy. */
function accumulateFlockingForces(
  search: NeighborSearch,
  accumulators: BoidsAccumulators,
  grid: Grid
): void {
  const cx = Math.floor(search.cell / GRID_SIZE)
  const cz = search.cell % GRID_SIZE
  const lastX = Math.min(GRID_SIZE - 1, cx + 1)
  const lastZ = Math.min(GRID_SIZE - 1, cz + 1)
  // eslint-disable-next-line functional/no-let
  for (let ix = Math.max(0, cx - 1); ix <= lastX; ix++) {
    // eslint-disable-next-line functional/no-let
    for (let iz = Math.max(0, cz - 1); iz <= lastZ; iz++)
      accumulateCell(grid, ix, iz, search, accumulators)
  }
}

// ponytail: enemies processed later in this tick align with the new velocity
function writeVelocity(
  eid: number,
  { slot, cell }: NeighborSearch,
  x: number,
  z: number,
  grid: Grid
): void {
  grid.sumVx[cell] += x - grid.vx[slot]
  grid.sumVz[cell] += z - grid.vz[slot]
  Velocity.x[eid] = grid.vx[slot] = x
  Velocity.z[eid] = grid.vz[slot] = z
}

/** Adds the forces up into the new velocity of the enemy. */
function applyForces(
  eid: number,
  { grid, search, accumulators: acc }: Tick,
  toPlayerX: number,
  toPlayerZ: number
): void {
  const dist = Math.sqrt(toPlayerX * toPlayerX + toPlayerZ * toPlayerZ)
  const pursuit =
    pursuitScale(dist, Enemy.extraRadius[eid]) * (1 + Math.min(3, dist / 20))
  // ponytail: too few neighbors → no alignment and no cohesion
  const flocks = acc.neighborCount > MIN_NEIGHBORS
  const share = flocks ? 1 / acc.neighborCount : 0
  const x = axisForce(
    eid,
    acc.separationX,
    acc.alignmentX * share,
    flocks ? acc.cohesionX * share - search.x : 0,
    toPlayerX * pursuit
  )
  const z = axisForce(
    eid,
    acc.separationZ,
    acc.alignmentZ * share,
    flocks ? acc.cohesionZ * share - search.z : 0,
    toPlayerZ * pursuit
  )
  const limit = speedLimit(x, z, Boids.maxSpeed[eid])
  writeVelocity(eid, search, x * limit, z * limit, grid)
}

/** Boids with LOD radii + distance-scaled pursuit. Never skips. */
function processEntity(
  eid: number,
  playerEid: number,
  slot: number,
  tick: Tick
): void {
  const { grid, search, accumulators } = tick
  const toPlayerX = Position.x[playerEid] - grid.x[slot]
  const toPlayerZ = Position.z[playerEid] - grid.z[slot]
  const distSq = toPlayerX * toPlayerX + toPlayerZ * toPlayerZ
  const attenuation =
    distSq > LOD_MID_SQ ? 0.4 : distSq > LOD_NEAR_SQ ? 0.7 : 1.0

  aimSearch(search, eid, slot, grid, attenuation)
  accumulateFlockingForces(search, accumulators, grid)
  applyForces(eid, tick, toPlayerX, toPlayerZ)

  // ponytail: flip sprite row based on horizontal position relative to player
  const leftRow = Enemy.leftRow[eid]
  AnimationRow.row[eid] = toPlayerX > 0 ? 1 - leftRow : leftRow
}

// ---------------------------------------------------------------------------
// Tick helpers
// ---------------------------------------------------------------------------

/** Returns true when it's time for a boids tick (20 Hz). */
function shouldBoidsTick(state: {
  accumMs: number
  lastTime: number
}): boolean {
  const now = performance.now()
  state.accumMs = Math.min(state.accumMs + now - state.lastTime, MAX_ACCUM_MS)
  state.lastTime = now
  if (state.accumMs < BOIDS_MS_PER_TICK) return false
  state.accumMs -= BOIDS_MS_PER_TICK
  return true
}

interface BoidsDebugState {
  entityCount: number
  totalNeighbors: number
  maxNeighbors: number
  duration: number
  lastLog: number
}

/** Update debug counters in-place. */
function updateBoidsDebugCounters(
  state: BoidsDebugState,
  neighborCount: number
): void {
  state.totalNeighbors += neighborCount
  if (neighborCount > state.maxNeighbors) state.maxNeighbors = neighborCount
  state.entityCount++
}

/** Log boids metrics if a second has passed. */
function logBoidsDebugMetrics(state: BoidsDebugState): void {
  const now = performance.now()
  if (now - state.lastLog < 1000) return
  const avg =
    state.entityCount > 0
      ? (state.totalNeighbors / state.entityCount).toFixed(1)
      : '0.0'
  console.log(
    `[boids] avg_nbrs=${avg} max=${state.maxNeighbors}` +
      ` entities=${state.entityCount}` +
      ` duration=${state.duration.toFixed(2)}ms`
  )
  state.totalNeighbors = 0
  state.maxNeighbors = 0
  state.entityCount = 0
  state.lastLog = now
}

/** Run one boids tick: grid build, per-entity process, debug capture. */
function runBoidsTick(
  world: World,
  grid: Grid,
  debugState: BoidsDebugState
): void {
  const playerEid = (world as BoidsWorld).playerEid
  if (typeof playerEid !== 'number') return
  const entities = query(world, [...BOID_TERMS]) as readonly number[]
  if (entities.length === 0) return
  buildSpatialGrid(entities, grid)
  const tickStart = performance.now()
  const accumulators: BoidsAccumulators = {
    separationX: 0,
    separationZ: 0,
    alignmentX: 0,
    alignmentZ: 0,
    cohesionX: 0,
    cohesionZ: 0,
    neighborCount: 0
  }
  const search: NeighborSearch = {
    slot: 0,
    cell: 0,
    x: 0,
    z: 0,
    separationRadSq: 0,
    perceptionRadSq: 0
  }
  const tick: Tick = { grid, search, accumulators }
  // eslint-disable-next-line functional/no-let
  for (let i = 0; i < entities.length; i++) {
    const eid = entities[i]
    accumulators.separationX = 0
    accumulators.separationZ = 0
    accumulators.alignmentX = 0
    accumulators.alignmentZ = 0
    accumulators.cohesionX = 0
    accumulators.cohesionZ = 0
    accumulators.neighborCount = 0
    processEntity(eid, playerEid, grid.slots[i], tick)
    if (DEBUG_BOIDS)
      updateBoidsDebugCounters(debugState, accumulators.neighborCount)
  }
  if (DEBUG_BOIDS) {
    debugState.duration = performance.now() - tickStart
    logBoidsDebugMetrics(debugState)
  }
}

// ---------------------------------------------------------------------------
// System factory
// ---------------------------------------------------------------------------

/**
 * Create boids system with fixed-timestep (20 Hz), distance-based LOD that
 * attenuates neighbor radii (never disables flocking), and debug metrics.
 */
export function createBoidsSystem(world: World) {
  const grid = createGrid()
  const tickState = { accumMs: 0, lastTime: 0 }
  const debugState: BoidsDebugState = {
    entityCount: 0,
    totalNeighbors: 0,
    maxNeighbors: 0,
    duration: 0,
    lastLog: 0
  }

  return {
    update() {
      if (!shouldBoidsTick(tickState)) return
      runBoidsTick(world, grid, debugState)
    }
  }
}
