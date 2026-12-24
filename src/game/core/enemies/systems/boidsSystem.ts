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
import { Sprite } from '../../shared/components/Sprite'
import { CRAWLER } from '../definitions/crawler'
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

/** Unit vector toward player. Uses pre-computed distance (no sqrt). */
function computePursuitDirection(
  myX: number,
  myZ: number,
  player: { x: number; z: number },
  distToPlayer: number
): { x: number; z: number } {
  if (distToPlayer <= 0.01) return { x: 0, z: 0 }
  return {
    x: (player.x - myX) / distToPlayer,
    z: (player.z - myZ) / distToPlayer
  }
}

/** Normalize alignment+cohesion by neighbor count. Skipped below threshold. */
function normalizeFlockingForces(
  eid: number,
  myX: number,
  myZ: number,
  accumulators: BoidsAccumulators
): {
  align: { x: number; z: number }
  cohesion: { x: number; z: number }
} {
  if (accumulators.neighborCount <= MIN_NEIGHBORS) {
    return {
      align: { x: 0, z: 0 },
      cohesion: { x: 0, z: 0 }
    }
  }
  const invCount = 1 / accumulators.neighborCount
  return {
    align: {
      x: accumulators.alignmentX * invCount * Boids.alignmentWeight[eid],
      z: accumulators.alignmentZ * invCount * Boids.alignmentWeight[eid]
    },
    cohesion: {
      x: (accumulators.cohesionX * invCount - myX) * Boids.cohesionWeight[eid],
      z: (accumulators.cohesionZ * invCount - myZ) * Boids.cohesionWeight[eid]
    }
  }
}

/** Clamp velocity to maxSpeed with squared-magnitude early exit. */
function clampVelocity(
  totalX: number,
  totalZ: number,
  maxSpd: number
): { x: number; z: number } {
  const magSq = totalX * totalX + totalZ * totalZ
  if (magSq > maxSpd * maxSpd) {
    const mag = Math.sqrt(magSq)
    return { x: (totalX / mag) * maxSpd, z: (totalZ / mag) * maxSpd }
  }
  return { x: totalX, z: totalZ }
}

function getVelocityForces(
  sw: number,
  pw: number,
  separation: { x: number; z: number },
  pursuit: { x: number; z: number },
  flocking: {
    align: { x: number; z: number }
    cohesion: { x: number; z: number }
  }
): { x: number; z: number } {
  return {
    x:
      separation.x * sw +
      flocking.align.x +
      flocking.cohesion.x +
      pursuit.x * pw,
    z:
      separation.z * sw +
      flocking.align.z +
      flocking.cohesion.z +
      pursuit.z * pw
  }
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

/** Visits the 3x3 cells around the enemy. */
function accumulateFlockingForces(
  eid: number,
  slot: number,
  accumulators: BoidsAccumulators,
  grid: Grid,
  attenuation: number
): NeighborSearch {
  const x = grid.x[slot]
  const z = grid.z[slot]
  const cx = cellCoord(x)
  const cz = cellCoord(z)
  const search: NeighborSearch = {
    slot,
    cell: cx * GRID_SIZE + cz,
    x,
    z,
    separationRadSq: square(Boids.separationRadius[eid] * attenuation),
    perceptionRadSq: square(Boids.perceptionRadius[eid] * attenuation)
  }
  const lastX = Math.min(GRID_SIZE - 1, cx + 1)
  const lastZ = Math.min(GRID_SIZE - 1, cz + 1)
  // eslint-disable-next-line functional/no-let
  for (let ix = Math.max(0, cx - 1); ix <= lastX; ix++) {
    // eslint-disable-next-line functional/no-let
    for (let iz = Math.max(0, cz - 1); iz <= lastZ; iz++)
      accumulateCell(grid, ix, iz, search, accumulators)
  }
  return search
}

// ponytail: enemies processed later in this tick align with the new velocity
function writeVelocity(
  eid: number,
  { slot, cell }: NeighborSearch,
  velocity: { x: number; z: number },
  grid: Grid
): void {
  grid.sumVx[cell] += velocity.x - grid.vx[slot]
  grid.sumVz[cell] += velocity.z - grid.vz[slot]
  Velocity.x[eid] = grid.vx[slot] = velocity.x
  Velocity.z[eid] = grid.vz[slot] = velocity.z
}

// ---------------------------------------------------------------------------
/** Boids with LOD radii + distance-scaled pursuit. Never skips. */
function processEntity(
  eid: number,
  playerEid: number,
  slot: number,
  accumulators: BoidsAccumulators,
  grid: Grid
): void {
  const mx = grid.x[slot],
    mz = grid.z[slot],
    distSq =
      (mx - Position.x[playerEid]) ** 2 + (mz - Position.z[playerEid]) ** 2,
    ms = Boids.maxSpeed[eid],
    attenuation = distSq > LOD_MID_SQ ? 0.4 : distSq > LOD_NEAR_SQ ? 0.7 : 1.0

  const search = accumulateFlockingForces(
    eid,
    slot,
    accumulators,
    grid,
    attenuation
  )
  const dp = Math.sqrt(distSq),
    pw = Boids.pursuitWeight[eid] * (1 + Math.min(3, dp / 20))
  const pursuit = computePursuitDirection(
    mx,
    mz,
    { x: Position.x[playerEid], z: Position.z[playerEid] },
    dp
  )
  const flocking = normalizeFlockingForces(eid, mx, mz, accumulators)

  const sw = Boids.separationWeight[eid]
  const separation = {
    x: accumulators.separationX,
    z: accumulators.separationZ
  }
  const forces = getVelocityForces(sw, pw, separation, pursuit, flocking)
  const velocity = clampVelocity(forces.x, forces.z, ms)
  writeVelocity(eid, search, velocity, grid)

  // ponytail: flip sprite row based on horizontal position relative to player
  // crawler rows are inverted (row 0 = right, row 1 = left) vs apparition (row 0 = left, row 1 = right)
  const rowRight = Sprite.texture[eid] === CRAWLER.TEXTURE ? 0 : 1
  const rowLeft = Sprite.texture[eid] === CRAWLER.TEXTURE ? 1 : 0
  AnimationRow.row[eid] = mx < Position.x[playerEid] ? rowRight : rowLeft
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
    processEntity(eid, playerEid, grid.slots[i], accumulators, grid)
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
