import { Not, query } from 'bitecs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createEnemyProjectiles } from '.'
import { createCharacterController } from '../../gameplay/characterController'
import { createWorkerPool } from '../../systems/createWorkerPool'
import { setupWorld } from '../bootstrap/setup'
import { CRAWLER } from '../enemies/definitions/crawler'
import { DRAGON } from '../enemies/definitions/dragon'
import { SCORPION } from '../enemies/definitions/scorpion'
import { SPIDER } from '../enemies/definitions/spider'
import type { EnemyDef } from '../enemies/definitions/types'
import { setupEnemy } from '../enemies/entity'
import { createEnemyPool } from '../enemies/pool/enemyPool'
import { PLAYER_SPEED } from '../player/runStats'
import { isSlowed } from '../player/slow'
import { Health } from '../shared/components/Health'
import { Inactive } from '../shared/components/Inactive'
import { Position } from '../shared/components/Position'
import { EnemyProjectile } from './components/EnemyProjectile'
import { WEB } from './definitions/web'

const DT = 1 / 60

type Axis = { x: number; z: number }

/** A player at 0, 0 and enemies that stay where they are. */
function setup(
  enemies: [EnemyDef, number, number][],
  horde: EnemyDef[] = [CRAWLER, SPIDER]
) {
  const world = setupWorld()
  const pid = world.playerEid
  Position.x[pid] = 0
  Position.z[pid] = 0
  const enemyPool = createEnemyPool(world, enemies.length)
  enemies.forEach(([def, x, z]) =>
    setupEnemy(enemyPool.acquire(), def, x, z, true)
  )
  const axis: Axis = { x: 0, z: 0 }
  const controller = createCharacterController(world, { getAxis: () => axis })
  const movement = createWorkerPool(world)
  const shots = createEnemyProjectiles(world, horde)

  const play = (
    seconds: number,
    steer: (t: number) => Axis = () => ({ x: 0, z: 0 }),
    each: () => void = () => {}
  ) =>
    Array.from({ length: Math.round(seconds / DT) }, (_, i) => {
      Object.assign(axis, steer(i * DT))
      controller.update(DT)
      movement.update(DT)
      shots.update(DT)
      each()
    })
  const active = () => [...query(world, [EnemyProjectile, Not(Inactive)])]
  return { pid, shots, play, active }
}

/** Plays and tells whether a web ever slowed the player. */
function wasSlowed(
  run: ReturnType<typeof setup>,
  seconds: number,
  steer: (t: number) => Axis
) {
  const slowed: boolean[] = []
  run.play(seconds, steer, () => slowed.push(isSlowed(run.pid)))
  return slowed.includes(true)
}

// ponytail: the fallback of the worker pool moves entities in this thread
beforeEach(() => vi.stubGlobal('Worker', undefined))
afterEach(() => vi.unstubAllGlobals())

describe('who shoots', () => {
  it('never has more webs than the pool, with 50 spiders', () => {
    const run = setup(
      Array.from({ length: 50 }, (_, i) => [SPIDER, 25, i / 10])
    )
    const counts: number[] = []
    // ponytail: runs in circles, so most webs miss and stay in the air
    run.play(
      20,
      (t) => ({ x: Math.cos(t * 4), z: Math.sin(t * 4) }),
      () => counts.push(run.active().length)
    )
    expect(Math.max(...counts)).toBeLessThanOrEqual(WEB.POOL_SIZE)
    expect(Math.max(...counts)).toBeGreaterThan(1)
  })

  it('leaves INTERVAL_S between two shots', () => {
    const run = setup([
      [SPIDER, 30, 0],
      [SPIDER, 0, 30]
    ])
    run.play(WEB.INTERVAL_S + 0.1)
    expect(run.active()).toHaveLength(1)
  })

  it.each([
    ['a crawler', CRAWLER, 30],
    ['a spider too close', SPIDER, WEB.MIN_RANGE - 1],
    ['a spider too far', SPIDER, WEB.MAX_RANGE + 1]
  ])('does not let %s shoot', (_, def, x) => {
    const run = setup([[def, x, 0]])
    run.play(5)
    expect(run.active()).toHaveLength(0)
  })
})

describe('web flight', () => {
  it('waits in place before it flies', () => {
    const run = setup([[SPIDER, 30, 0]])
    run.play(WEB.INTERVAL_S + WEB.WINDUP_S - 0.1)
    expect(Position.x[run.active()[0]]).toBe(30)
    run.play(0.3)
    expect(Position.x[run.active()[0]]).toBeLessThan(30)
  })

  it.each([
    ['away from it', { x: -1, z: 0 }],
    ['sideways', { x: 0, z: 1 }]
  ])('catches a player who runs straight %s', (_, axis) => {
    const run = setup([[SPIDER, WEB.MAX_RANGE - 1, 0]])
    // ponytail: stands still until the shot. The timer can end one frame late,
    // so the spider is 1 unit inside the range
    const steer = (t: number) => (t < WEB.INTERVAL_S ? { x: 0, z: 0 } : axis)
    expect(wasSlowed(run, 9, steer)).toBe(true)
  })

  it('misses a player who changes direction after the launch', () => {
    const run = setup([[SPIDER, 30, 0]])
    const launch = WEB.INTERVAL_S + WEB.WINDUP_S
    const steer = (t: number) => ({ x: 0, z: t < launch + 0.1 ? 1 : -1 })
    expect(wasSlowed(run, launch + 2, steer)).toBe(false)
  })
})

describe('web slow', () => {
  /** Plays until the web slows the player. */
  const getHit = () => {
    const run = setup([[SPIDER, 25, 0]])
    const wait = () => {
      if (isSlowed(run.pid)) return
      run.play(DT)
      wait()
    }
    wait()
    return run
  }

  it('slows the player for SLOW_S, and then gives the speed back', () => {
    const run = getHit()
    const right = () => ({ x: 1, z: 0 })
    const walk = (seconds: number) => {
      const from = Position.x[run.pid]
      run.play(seconds, right)
      return Position.x[run.pid] - from
    }
    expect(walk(1)).toBeCloseTo(PLAYER_SPEED * WEB.SLOW.FACTOR, 1)
    run.play(WEB.SLOW.DURATION_S - 0.9)
    expect(walk(1)).toBeCloseTo(PLAYER_SPEED, 1)
  })

  it('does not add up or last longer with more webs, then can slow again', () => {
    const run = getHit()
    run.play(WEB.SLOW.DURATION_S + 0.1)
    expect(
      wasSlowed(run, WEB.SLOW.IMMUNITY_S - 0.2, () => ({ x: 0, z: 0 }))
    ).toBe(false)
    expect(wasSlowed(run, 6, () => ({ x: 0, z: 0 }))).toBe(true)
  })

  it('removes the webs on reset, and the pool is full again', () => {
    const run = getHit()
    run.shots.reset()
    expect(run.active()).toHaveLength(0)
    run.play(WEB.INTERVAL_S + 0.1)
    expect(run.active()).toHaveLength(1)
  })
})

describe('shots that only hurt', () => {
  it.each([
    ['venom', SCORPION],
    ['fireball', DRAGON]
  ])('%s takes its damage once per hit, and does not slow', (_, def) => {
    const run = setup([[def, 25, 0]], [def])
    const health = [Health.current[run.pid]]
    const slowed = wasSlowed(run, 12, () => {
      const now = Health.current[run.pid]
      if (now !== health[health.length - 1]) health.push(now)
      return { x: 0, z: 0 }
    })
    const losses = health.slice(1).map((now, i) => health[i] - now)
    expect(losses.length).toBeGreaterThan(1)
    expect(new Set(losses)).toEqual(new Set([def.PROJECTILE!.DAMAGE]))
    expect(slowed).toBe(false)
  })

  it('the web does no damage', () => {
    const run = setup([[SPIDER, 25, 0]])
    const before = Health.current[run.pid]
    expect(wasSlowed(run, 6, () => ({ x: 0, z: 0 }))).toBe(true)
    expect(Health.current[run.pid]).toBe(before)
  })
})
