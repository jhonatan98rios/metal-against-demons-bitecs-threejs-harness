import { Not, query } from 'bitecs'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { setupWorld } from './core/bootstrap/setup'
import { Enemy } from './core/enemies/components/Enemy'
import { Spawner } from './core/enemies/components/Spawner'
import { createEnemyPool } from './core/enemies/pool/enemyPool'
import { createEnemySpawnSystem } from './core/enemies/systems/spawnSystem'
import { createEnemyProjectiles } from './core/enemyProjectiles'
import { Orb } from './core/orbs/components/Orb'
import { createOrbPool } from './core/orbs/pool/orbPool'
import { Projectile } from './core/projectiles/components/Projectile'
import { Health } from './core/shared/components/Health'
import { Inactive } from './core/shared/components/Inactive'
import { XP } from './core/shared/components/XP'
import { Skill } from './core/skills/components/Skill'
import { createSkillManager } from './core/skills/manager'
import { SKILL_ID } from './core/skills/skillIds'
import './core/skills/definitions/projectile'
import './core/skills/definitions/redBolt'
import { TTL } from './core/shared/components/TTL'
import { giveStartingSkills, restartRun } from './runLifecycle'

const TOTAL = 6

function setup() {
  const world = setupWorld()
  const enemyPool = createEnemyPool(world, TOTAL)
  const enemySpawn = createEnemySpawnSystem(world, [
    { pool: enemyPool, interval: 0.1, total: TOTAL }
  ])
  const orbPool = createOrbPool(world, TOTAL)
  const skillManager = createSkillManager(world)
  giveStartingSkills(skillManager)
  const enemyProjectiles = createEnemyProjectiles(world, [])
  const parts = {
    enemyPool,
    enemySpawn,
    enemyProjectiles,
    orbPool,
    skillManager
  }

  const count = (component: object) =>
    query(world, [component, Not(Inactive)]).length
  const spawnAll = () =>
    Array.from({ length: TOTAL }, () => enemySpawn.update(0.1))

  return { world, parts, count, spawnAll }
}

/** Plays far enough that every reset target holds something. */
function dirtyRun(run: ReturnType<typeof setup>) {
  const { world, parts, spawnAll } = run
  const pid = world.playerEid
  spawnAll()
  parts.orbPool.acquire(1, 1, 10)
  parts.skillManager.activate(SKILL_ID.RED_BOLT, 3)
  parts.skillManager.update(2)
  Health.current[pid] = 0
  XP.current[pid] = 42
  XP.level[pid] = 5
}

describe('restartRun', () => {
  it('clears enemies, orbs and projectiles', () => {
    const run = setup()
    dirtyRun(run)
    expect(run.count(Enemy)).toBe(TOTAL)
    expect(run.count(Projectile)).toBeGreaterThan(0)

    restartRun(run.world, run.parts)

    expect(run.count(Enemy)).toBe(0)
    expect(run.count(Orb)).toBe(0)
    expect(run.count(Projectile)).toBe(0)
  })

  it('resets the player and leaves only the starting skill at level 1', () => {
    const run = setup()
    dirtyRun(run)

    restartRun(run.world, run.parts)

    const pid = run.world.playerEid
    expect(Health.current[pid]).toBe(Health.max[pid])
    expect([XP.current[pid], XP.level[pid]]).toEqual([0, 1])
    const skills = [...query(run.world, [Skill])]
    expect(skills.map((e) => [Skill.skillId[e], Skill.level[e]])).toEqual([
      [SKILL_ID.PROJECTILE, 1]
    ])
  })
})

describe('restartRun after a player level up', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('starts the next run with the stats of the new level', () => {
    const run = setup()
    dirtyRun(run)
    const saved = JSON.stringify({ level: 11 })
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => (key === 'mad-player' ? saved : null)
      }
    })

    restartRun(run.world, run.parts)

    const pid = run.world.playerEid
    expect([Health.current[pid], Health.max[pid]]).toEqual([150, 150])
    run.spawnAll()
    run.parts.skillManager.update(0.8)
    const [shot] = query(run.world, [Projectile, Not(Inactive)])
    expect(Projectile.damage[shot]).toBeCloseTo(1.2)
    // 1.2 s of flight, +20% of range, minus the 0.8 s of this update
    expect(TTL.remaining[shot]).toBeCloseTo(1.2 * 1.2 - 0.8)
  })
})

describe('restartRun, repeated', () => {
  it('spawns the full enemy count again on every restart', () => {
    const run = setup()

    for (const round of [1, 2, 3]) {
      dirtyRun(run)
      expect(run.count(Enemy), `round ${round}`).toBe(TOTAL)
      expect(query(run.world, [Spawner]).length).toBe(0)
      restartRun(run.world, run.parts)
      expect(query(run.world, [Spawner]).length).toBe(1)
    }
  })

  it('reuses projectile pools instead of allocating new ones', () => {
    const run = setup()
    dirtyRun(run)
    const before = query(run.world, [Projectile]).length

    restartRun(run.world, run.parts)
    dirtyRun(run)

    expect(query(run.world, [Projectile]).length).toBe(before)
  })
})
