import { addComponent, addEntity, Not, query } from 'bitecs'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { setupWorld } from '../bootstrap/setup'
import { Enemy } from '../enemies/components/Enemy'
import { Projectile } from '../projectiles/components/Projectile'
import { getCollisionSystem } from '../projectiles/systems/collisionSystem'
import { Health } from '../shared/components/Health'
import { Inactive } from '../shared/components/Inactive'
import { Position } from '../shared/components/Position'
import { Aura } from './components/Aura'
import './definitions/forceField'
import './definitions/hellfireTrail'
import { createSkillManager } from './manager'
import { SKILL_ID } from './skillIds'

function setup(skillId: number, level = 1) {
  const world = setupWorld()
  const player = world.playerEid
  const manager = createSkillManager(world)
  manager.activate(skillId, level)

  const addEnemy = (x: number, extraRadius = 0) => {
    const eid = addEntity(world)
    for (const c of [Enemy, Position, Health]) addComponent(world, eid, c)
    Position.x[eid] = Position.x[player] + x
    Position.z[eid] = Position.z[player]
    Enemy.extraRadius[eid] = extraRadius
    Health.current[eid] = 100
    return eid
  }
  const play = (seconds: number) => {
    Array.from({ length: Math.round(seconds * 10) }, () => {
      manager.update(0.1)
      getCollisionSystem(world).update()
    })
  }
  const flames = () => query(world, [Projectile, Not(Inactive)]).length
  const auras = () => [...query(world, [Aura, Not(Inactive)])]
  return { manager, player, addEnemy, play, flames, auras }
}

const lost = (eid: number) => 100 - Health.current[eid]

afterEach(() => vi.unstubAllGlobals())

describe('Hellfire Trail', () => {
  it('drops a flame every second, and each one lasts 5 seconds', () => {
    const { play, flames } = setup(SKILL_ID.HELLFIRE_TRAIL)
    play(0.9)
    expect(flames()).toBe(0)
    play(0.1)
    expect(flames()).toBe(1)
    play(20.5)
    expect(flames()).toBe(5)
  })

  it('leaves the flame behind and burns whoever touches it, every second', () => {
    const { play, player, addEnemy } = setup(SKILL_ID.HELLFIRE_TRAIL)
    const inside = addEnemy(1.4)
    const outside = addEnemy(1.6)
    const boss = addEnemy(4, 3)
    play(1)
    Position.x[player] += 50
    const before = lost(inside)
    play(2)
    expect(lost(inside) - before).toBeCloseTo(2)
    expect(lost(outside)).toBe(0)
    expect(lost(boss)).toBeCloseTo(lost(inside))
  })

  it('stops the damage when the enemy leaves', () => {
    const { play, addEnemy } = setup(SKILL_ID.HELLFIRE_TRAIL)
    const enemy = addEnemy(0)
    play(2)
    Position.x[enemy] += 50
    const before = lost(enemy)
    expect(before).toBeGreaterThan(0)
    play(2)
    expect(lost(enemy)).toBe(before)
  })
})

describe('Hellfire Trail, many flames', () => {
  it('does not add up flames in the same place', () => {
    const { play, flames, addEnemy } = setup(SKILL_ID.HELLFIRE_TRAIL)
    play(5)
    expect(flames()).toBeGreaterThan(3)
    const enemy = addEnemy(0)
    play(1)
    expect(lost(enemy)).toBeCloseTo(1)
  })

  it('reuses the oldest flame when there are too many', () => {
    vi.stubGlobal('window', {
      localStorage: {
        getItem: () => JSON.stringify({ level: 201 })
      }
    })
    const { play, flames } = setup(SKILL_ID.HELLFIRE_TRAIL, 5)
    play(15)
    expect(flames()).toBe(64)
  })
})

describe('Force Field', () => {
  it('follows the player and hits everyone inside, every second', () => {
    const { play, player, addEnemy, auras } = setup(SKILL_ID.FORCE_FIELD)
    Position.x[player] += 50
    const enemies = [addEnemy(1), addEnemy(4.9), addEnemy(7, 3)]
    const outside = addEnemy(5.1)
    play(0.9)
    expect(enemies.map(lost)).toEqual([0, 0, 0])
    play(1.1)
    expect(enemies.map(lost)).toEqual([1, 1, 1])
    expect(lost(outside)).toBe(0)
    const [aura] = auras()
    expect(Position.x[aura]).toBe(Position.x[player])
    expect(Aura.radius[aura]).toBe(5)
  })

  it('grows and gets faster with the level', () => {
    const { play, addEnemy, auras } = setup(SKILL_ID.FORCE_FIELD, 5)
    const enemy = addEnemy(9.9)
    play(0.6)
    expect(lost(enemy)).toBeCloseTo(2)
    const [aura] = auras()
    expect([Aura.radius[aura], Aura.level[aura]]).toEqual([10, 5])
    expect(Aura.sinceHit[aura]).toBe(0)
    play(0.2)
    expect(Aura.sinceHit[aura]).toBeCloseTo(0.2)
  })
})

describe('area skills', () => {
  it('apply the bonuses of the player level and of the store', () => {
    // +50% from the level and +50% from each item: every stat doubles
    const saved = { level: 26, guitar: 10, sticks: 10, cable: 10 }
    vi.stubGlobal('window', {
      localStorage: { getItem: () => JSON.stringify(saved) }
    })
    const { play, addEnemy } = setup(SKILL_ID.FORCE_FIELD)
    const enemy = addEnemy(9.9)
    play(0.5)
    expect(lost(enemy)).toBeCloseTo(1)
  })

  it('leave nothing behind on a reset, and work again after it', () => {
    const { manager, play, flames, auras } = setup(SKILL_ID.HELLFIRE_TRAIL)
    manager.activate(SKILL_ID.FORCE_FIELD)
    play(3)
    manager.reset()
    expect([flames(), auras().length]).toEqual([0, 0])

    manager.activate(SKILL_ID.HELLFIRE_TRAIL)
    manager.activate(SKILL_ID.FORCE_FIELD)
    play(1)
    expect([flames(), auras().length]).toEqual([1, 1])
  })
})
