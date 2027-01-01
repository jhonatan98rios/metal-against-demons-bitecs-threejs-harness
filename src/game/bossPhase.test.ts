import { Not, query } from 'bitecs'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { setupWorld } from './core/bootstrap/setup'
import { Boss } from './core/enemies/components/Boss'
import { Enemy } from './core/enemies/components/Enemy'
import { BOSS_1 } from './core/enemies/definitions/boss1'
import { FIREBALL } from './core/enemyProjectiles/definitions/fireball'
import { VENOM } from './core/enemyProjectiles/definitions/venom'
import { WEB } from './core/enemyProjectiles/definitions/web'
import { setupApparition, setupBoss } from './core/enemies/entity'
import { createEnemyPool } from './core/enemies/pool/enemyPool'
import { createBoidsSystem } from './core/enemies/systems/boidsSystem'
import { createEnemyDeathSystem } from './core/enemies/systems/deathSystem'
import { createPlayerDamageSystem } from './core/enemies/systems/playerDamageSystem'
import {
  BOSS_SPAWN_DISTANCE,
  createPhaseSpawnSystem
} from './core/enemies/systems/spawnSystem'
import { getPhase, PHASES, type PhaseDef } from './core/phases/definitions'
import { createProjectilePool } from './core/projectiles/pool/projectilePool'
import { getCollisionSystem } from './core/projectiles/systems/collisionSystem'
import { ARENA } from './core/scenarios/definitions'
import { Health } from './core/shared/components/Health'
import { Inactive } from './core/shared/components/Inactive'
import { Position } from './core/shared/components/Position'
import { Velocity } from './core/shared/components/Velocity'
import { Sprite } from './core/shared/components/Sprite'
import { createVictorySystem } from './systems/victorySystem'

const MAX_ACTIVE = 5
const STEP = 0.1

function setup(spawnAtS: number) {
  const phase: PhaseDef = {
    ...PHASES[0],
    enemyCount: undefined,
    boss: { def: BOSS_1, spawnAtS },
    maxActive: MAX_ACTIVE,
    spawnInterval: STEP
  }
  const world = setupWorld()
  const pool = createEnemyPool(world, phase.maxActive + 1)
  const spawn = createPhaseSpawnSystem(world, pool, phase)
  const death = createEnemyDeathSystem(world, pool.release, () => {})
  const onVictory = vi.fn()
  const victory = createVictorySystem(world, onVictory, true)

  const bosses = () => [...query(world, [Boss, Not(Inactive)])]
  const horde = () => [...query(world, [Enemy, Not(Boss), Not(Inactive)])]
  const play = (seconds: number) =>
    Array.from({ length: Math.round(seconds / STEP) }, () => {
      spawn.update(STEP)
      death.update()
      victory.update()
    })
  const kill = (eids: number[]) =>
    eids.forEach((eid) => (Health.current[eid] = 0))
  return { world, pool, spawn, onVictory, bosses, horde, play, kill }
}

describe('boss event', () => {
  it('brings the boss at the start of the run when spawnAtS is 0', () => {
    const run = setup(0)
    run.play(STEP)
    expect(run.bosses()).toHaveLength(1)
  })

  it('brings one boss at its time, even with the horde at the limit', () => {
    const run = setup(3)
    run.play(2.5)
    expect(run.bosses()).toHaveLength(0)
    expect(run.horde()).toHaveLength(MAX_ACTIVE)

    run.play(10)
    expect(run.bosses()).toHaveLength(1)
    expect(run.horde()).toHaveLength(MAX_ACTIVE)
  })
})

describe('boss position and restart', () => {
  it.each([
    [0, 0],
    [ARENA.HALF_X, ARENA.HALF_Z],
    [-ARENA.HALF_X, ARENA.HALF_Z]
  ])('puts the boss near a player at %d, %d and inside the walls', (x, z) => {
    const run = setup(0)
    Position.x[run.world.playerEid] = x
    Position.z[run.world.playerEid] = z
    run.play(STEP)

    const [boss] = run.bosses()
    const [bx, bz] = [Position.x[boss], Position.z[boss]]
    expect(Math.hypot(bx - x, bz - z)).toBeCloseTo(BOSS_SPAWN_DISTANCE, 3)
    expect(Math.abs(bx)).toBeLessThanOrEqual(ARENA.HALF_X)
    expect(Math.abs(bz)).toBeLessThanOrEqual(ARENA.HALF_Z)
  })

  it('starts over on restart, without the old boss', () => {
    const run = setup(1)
    run.play(2)
    expect(run.bosses()).toHaveLength(1)

    run.pool.releaseAll()
    run.spawn.reset()

    expect(run.bosses()).toHaveLength(0)
    run.play(0.5)
    expect(run.bosses()).toHaveLength(0)
    expect(run.onVictory).not.toHaveBeenCalled()
    run.play(1)
    expect(run.bosses()).toHaveLength(1)
  })
})

describe('boss phase victory', () => {
  it('replaces dead enemies and never wins without the boss kill', () => {
    const run = setup(3)
    Array.from({ length: 10 }, () => {
      run.kill(run.horde())
      run.play(1)
    })
    expect(run.horde()).toHaveLength(MAX_ACTIVE)
    expect(run.onVictory).not.toHaveBeenCalled()
  })

  it('wins when the boss dies while the horde is alive', () => {
    const run = setup(1)
    run.play(2)
    run.kill(run.bosses())
    run.play(STEP)

    expect(run.horde().length).toBeGreaterThan(0)
    expect(run.onVictory).toHaveBeenCalledOnce()
  })
})

/** One pooled enemy and the player at the origin. */
function fight() {
  const world = setupWorld()
  const pool = createEnemyPool(world, 1)
  const player = world.playerEid
  Position.x[player] = 0
  Position.z[player] = 0
  return { world, pool, player, eid: pool.acquire() }
}

const NO_SPRITE = {
  texture: '',
  columns: 1,
  rows: 1,
  width: 1,
  height: 1,
  fps: 1,
  startFrame: 0,
  endFrame: 0,
  glow: 0
}

describe('boss size', () => {
  it.each([
    ['boss', true],
    ['common enemy', false]
  ])('contact at 4 units hurts: %s → %s', (_, isBoss) => {
    const { world, player, eid } = fight()
    if (isBoss) setupBoss(world, eid, BOSS_1, 4, 0)
    else setupApparition(eid, 4, 0)
    const before = Health.current[player]

    createPlayerDamageSystem(world).update(STEP)

    expect(Health.current[player] < before).toBe(isBoss)
  })

  it.each([
    ['boss', true],
    ['common enemy', false]
  ])('a shot 4 units off the center hits: %s → %s', (_, isBoss) => {
    const { world, eid } = fight()
    if (isBoss) setupBoss(world, eid, BOSS_1, 0, 0)
    else setupApparition(eid, 0, 0)
    const shots = createProjectilePool(world, 1, NO_SPRITE)
    const collision = getCollisionSystem(world)
    // projectiles are created with pool id 1
    collision.registerPool(1, (shot) => shots.release(shot))
    shots.acquire(4, 0, 0, 0)
    const before = Health.current[eid]
    collision.update()
    expect(Health.current[eid] < before).toBe(isBoss)
  })
})

describe('boss movement and pooling', () => {
  afterEach(() => vi.restoreAllMocks())

  it('walks at full speed, then stops at the player', () => {
    const { world, eid } = fight()
    setupBoss(world, eid, BOSS_1, 10, 0)
    vi.spyOn(performance, 'now').mockReturnValueOnce(50)
    createBoidsSystem(world).update()
    expect(Velocity.x[eid]).toBeCloseTo(-15 * BOSS_1.SPEED)

    Position.x[eid] = BOSS_1.EXTRA_RADIUS - 0.1
    vi.spyOn(performance, 'now').mockReturnValue(50)
    createBoidsSystem(world).update()
    expect(Velocity.x[eid]).toBeCloseTo(0)
  })

  it('leaves nothing behind for the next enemy of the pool', () => {
    const { world, pool, eid } = fight()
    setupBoss(world, eid, BOSS_1, 0, 0)
    pool.release(eid)
    const next = pool.acquire()
    setupApparition(next, 0, 0)

    expect(next).toBe(eid)
    expect([Boss.isBoss[next], Enemy.extraRadius[next]]).toEqual([0, 0])
    expect(query(world, [Boss])).toHaveLength(0)
  })
})

describe('playable phases', () => {
  it('gives each one its own boss, and leaves out the disabled phase', () => {
    expect(PHASES.map(({ id, boss }) => [id, boss?.def.TEXTURE])).toEqual([
      ['phase-1', '/enemies/boss-1.png'],
      ['phase-2', '/enemies/boss-2.png'],
      ['phase-3', '/enemies/boss-3.png']
    ])
    expect(getPhase('phase-4')).toBeUndefined()
  })

  it('makes each boss stronger than the one before', () => {
    const bosses = PHASES.map(({ boss }) => boss!.def)
    bosses.slice(1).forEach((def, i) => {
      expect(def.HEALTH).toBeGreaterThan(bosses[i].HEALTH)
      expect(def.DAMAGE).toBeGreaterThan(bosses[i].DAMAGE)
    })
  })

  it.each(PHASES)('$id: feet of the boss level with the player', ({ boss }) => {
    expect(boss?.def.Y_OFFSET).toBeCloseTo((boss?.def.HEIGHT ?? 0) / 2 - 4)
  })
})

const TEXTURES = {
  'phase-1': ['apparition', 'scorpion'],
  'phase-2': ['apparition', 'crawler', 'dragon'],
  'phase-3': ['apparition', 'crawler', 'spider']
}

describe('horde of each phase', () => {
  it.each(Object.entries(TEXTURES))('%s spawns %j', (id, names) => {
    const phase = getPhase(id)!
    const world = setupWorld()
    const pool = createEnemyPool(world, phase.maxActive + 1)
    const spawn = createPhaseSpawnSystem(world, pool, phase)
    Array.from({ length: phase.maxActive }, () =>
      spawn.update(phase.spawnInterval)
    )

    const horde = query(world, [Enemy, Not(Boss), Not(Inactive)])
    const seen = new Set([...horde].map((eid) => Sprite.texture[eid]))
    expect([...seen].sort()).toEqual(names.map((n) => `/enemies/${n}.png`))
  })

  it('has one enemy that shoots in each phase', () => {
    const shooters = PHASES.map(({ enemies }) =>
      enemies.filter((def) => def.PROJECTILE).map((def) => def.PROJECTILE)
    )
    expect(shooters).toEqual([[VENOM], [FIREBALL], [WEB]])
  })

  it('keeps every boss slower than the fastest enemy of its horde', () => {
    PHASES.forEach(({ boss, enemies }) => {
      const fastest = Math.max(...enemies.map((def) => def.SPEED))
      expect(boss!.def.SPEED).toBeLessThan(fastest)
    })
  })
})
