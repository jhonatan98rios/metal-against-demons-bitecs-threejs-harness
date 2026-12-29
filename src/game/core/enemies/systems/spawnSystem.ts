import {
  addComponent,
  addEntity,
  Not,
  query,
  removeEntity,
  World
} from 'bitecs'

import type { PhaseDef } from '../../phases/definitions'
import { ARENA } from '../../scenarios/definitions'
import { Inactive } from '../../shared/components/Inactive'
import { Position } from '../../shared/components/Position'
import { Boss } from '../components/Boss'
import { Enemy } from '../components/Enemy'
import { ENDLESS, Spawner } from '../components/Spawner'
import { APPARITION } from '../definitions/apparition'
import type { BossDef, EnemyDef } from '../definitions/types'
import { setupBoss, setupEnemy } from '../entity'

interface EnemyPoolHandle {
  acquire: () => number
}

type SpawnWorld = World & { playerEid: number }

type PlaceEnemy = (eid: number, playerEid: number) => void

interface SpawnPoolConfig {
  pool: EnemyPoolHandle
  interval: number
  /** Leave it out for a horde that never ends */
  total?: number
  /** Waits while this many common enemies are alive */
  maxActive?: number
  /** Sets up the acquired entity. Defaults to an apparition. */
  place?: PlaceEnemy
}

/** Enemies never appear closer to the player than this. */
export const MIN_SPAWN_DISTANCE = 40

/** The boss appears this far from the player: outside the screen, not lost. */
export const BOSS_SPAWN_DISTANCE = 60

const randomInArena = (half: number) => (Math.random() * 2 - 1) * half

// ponytail: too close → shift half an arena sideways. Always far enough, always
// inside, and no retry loop
const pickSpawnPoint = (playerEid: number) => {
  const x = randomInArena(ARENA.HALF_X)
  const z = randomInArena(ARENA.HALF_Z)
  const distance = Math.hypot(
    x - Position.x[playerEid],
    z - Position.z[playerEid]
  )
  if (distance >= MIN_SPAWN_DISTANCE) return { x, z }
  return { x: x > 0 ? x - ARENA.HALF_X : x + ARENA.HALF_X, z }
}

// ponytail: every type of the phase has the same chance
const placeHorde =
  (enemies: readonly EnemyDef[]): PlaceEnemy =>
  (eid, playerEid) => {
    const { x, z } = pickSpawnPoint(playerEid)
    const def = enemies[Math.floor(Math.random() * enemies.length)]
    setupEnemy(eid, def, x, z, Math.random() > 0.5)
  }

const placeApparition = placeHorde([APPARITION])

// ponytail: past the wall → same step the other way. The arena is much wider
// than the step, so the mirrored point is always inside
const stepInside = (from: number, step: number, half: number) =>
  Math.abs(from + step) <= half ? from + step : from - step

const placeBoss =
  (world: World, def: BossDef): PlaceEnemy =>
  (eid, playerEid) => {
    const angle = Math.random() * Math.PI * 2
    const stepX = Math.cos(angle) * BOSS_SPAWN_DISTANCE
    const stepZ = Math.sin(angle) * BOSS_SPAWN_DISTANCE
    const x = stepInside(Position.x[playerEid], stepX, ARENA.HALF_X)
    const z = stepInside(Position.z[playerEid], stepZ, ARENA.HALF_Z)
    setupBoss(world, eid, def, x, z)
  }

const isFinished = (spawner: number) =>
  Spawner.total[spawner] !== ENDLESS &&
  Spawner.spawned[spawner] >= Spawner.total[spawner]

const hasRoom = (world: World, maxActive = Infinity) =>
  query(world, [Enemy, Not(Boss), Not(Inactive)]).length < maxActive

const isDue = (world: World, spawner: number, config: SpawnPoolConfig) =>
  Spawner.accumulator[spawner] >= Spawner.interval[spawner] &&
  !isFinished(spawner) &&
  hasRoom(world, config.maxActive)

const updateSpawners = (
  world: SpawnWorld,
  configs: SpawnPoolConfig[],
  dt: number
) => {
  const spawners = query(world, [Spawner])
  const done: number[] = []

  // eslint-disable-next-line functional/no-let
  for (let i = 0; i < spawners.length; i++) {
    const eid = spawners[i]
    const interval = Spawner.interval[eid]
    const config = configs[Spawner.poolIndex[eid]]

    // ponytail: cap accumulation so a pause/resume never bursts spawns
    Spawner.accumulator[eid] = Math.min(Spawner.accumulator[eid] + dt, interval)

    while (isDue(world, eid, config)) {
      const acquired = config.pool.acquire()

      // ponytail: pool exhausted — backpressure, retry next frame
      if (acquired === -1) break

      const place = config.place ?? placeApparition
      place(acquired, world.playerEid)
      Spawner.spawned[eid] += 1
      Spawner.accumulator[eid] -= interval
    }

    if (isFinished(eid)) done.push(eid)
  }

  // eslint-disable-next-line functional/no-let
  for (let i = 0; i < done.length; i++) {
    // ponytail: remove after iterating — mutating the query mid-loop is unsafe
    removeEntity(world, done[i])
  }
}

export function createEnemySpawnSystem(
  world: SpawnWorld,
  pools: SpawnPoolConfig[]
) {
  const createSpawners = () => {
    pools.forEach((config, index) => {
      const eid = addEntity(world)
      addComponent(world, eid, Spawner)
      Spawner.interval[eid] = config.interval
      Spawner.accumulator[eid] = 0
      Spawner.spawned[eid] = 0
      Spawner.total[eid] = config.total ?? ENDLESS
      Spawner.poolIndex[eid] = index
    })
  }

  createSpawners()

  return {
    update(dt: number) {
      updateSpawners(world, pools, dt)
    },

    /** Start spawning from zero (called on run restart). */
    reset() {
      for (const eid of [...query(world, [Spawner])]) removeEntity(world, eid)
      createSpawners()
    }
  }
}

/** Spawns the horde of a phase and, if it has one, its boss. */
export function createPhaseSpawnSystem(
  world: SpawnWorld,
  pool: EnemyPoolHandle,
  { boss, enemies, enemyCount, maxActive, spawnInterval }: PhaseDef
) {
  const horde = {
    pool,
    interval: spawnInterval,
    total: enemyCount,
    maxActive,
    place: placeHorde(enemies)
  }
  if (!boss) return createEnemySpawnSystem(world, [horde])
  // ponytail: the boss is a spawner that fires once, `spawnAtS` into the run
  const place = placeBoss(world, boss.def)
  return createEnemySpawnSystem(world, [
    horde,
    { pool, interval: boss.spawnAtS, total: 1, place }
  ])
}
