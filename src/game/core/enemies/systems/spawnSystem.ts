import { addComponent, addEntity, query, removeEntity, World } from 'bitecs'

import { ARENA } from '../../scenarios/definitions'
import { Position } from '../../shared/components/Position'
import { Spawner } from '../components/Spawner'
import { setupApparition, setupCrawler } from '../entity'

interface EnemyPoolHandle {
  acquire: () => number
}

type SpawnWorld = World & { playerEid: number }

interface SpawnPoolConfig {
  pool: EnemyPoolHandle
  interval: number
  total: number
}

/** Enemies never appear closer to the player than this. */
export const MIN_SPAWN_DISTANCE = 40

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

// ponytail: 50/50 type split
const placeEnemy = (eid: number, playerEid: number) => {
  const { x, z } = pickSpawnPoint(playerEid)
  const setup = Math.random() > 0.5 ? setupApparition : setupCrawler
  setup(eid, x, z, Math.random() > 0.5)
}

const updateSpawners = (
  world: SpawnWorld,
  handles: EnemyPoolHandle[],
  dt: number
) => {
  const spawners = query(world, [Spawner])
  const done: number[] = []

  // eslint-disable-next-line functional/no-let
  for (let i = 0; i < spawners.length; i++) {
    const eid = spawners[i]
    const interval = Spawner.interval[eid]

    // ponytail: cap accumulation so a pause/resume never bursts spawns
    Spawner.accumulator[eid] = Math.min(Spawner.accumulator[eid] + dt, interval)

    while (
      Spawner.accumulator[eid] >= interval &&
      Spawner.spawned[eid] < Spawner.total[eid]
    ) {
      const acquired = handles[Spawner.poolIndex[eid]].acquire()

      // ponytail: pool exhausted — backpressure, retry next frame
      if (acquired === -1) break

      placeEnemy(acquired, world.playerEid)
      Spawner.spawned[eid] += 1
      Spawner.accumulator[eid] -= interval
    }

    if (Spawner.spawned[eid] >= Spawner.total[eid]) {
      done.push(eid)
    }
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
  const handles = pools.map((config) => config.pool)

  const createSpawners = () => {
    pools.forEach((config, index) => {
      const eid = addEntity(world)
      addComponent(world, eid, Spawner)
      Spawner.interval[eid] = config.interval
      Spawner.accumulator[eid] = 0
      Spawner.spawned[eid] = 0
      Spawner.total[eid] = config.total
      Spawner.poolIndex[eid] = index
    })
  }

  createSpawners()

  return {
    update(dt: number) {
      updateSpawners(world, handles, dt)
    },

    /** Start spawning from zero (called on run restart). */
    reset() {
      for (const eid of [...query(world, [Spawner])]) removeEntity(world, eid)
      createSpawners()
    }
  }
}
