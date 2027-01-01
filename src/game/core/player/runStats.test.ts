import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { setupWorld } from '../bootstrap/setup'
import { Enemy } from '../enemies/components/Enemy'
import { createEnemyPool } from '../enemies/pool/enemyPool'
import { createPlayerDamageSystem } from '../enemies/systems/playerDamageSystem'
import { createOrbPool } from '../orbs/pool/orbPool'
import { createOrbCollectSystem } from '../orbs/systems/collectSystem'
import { createOrbMagnetSystem } from '../orbs/systems/magnetSystem'
import { Health } from '../shared/components/Health'
import { Position } from '../shared/components/Position'
import { XP } from '../shared/components/XP'
import { STORE_ITEMS, formatItemBonus, saveItemLevels } from '../store/upgrades'
import { grantRunRewards, loadPlayerState, savePlayerState } from './meta'
import {
  BASE_STATS,
  boostSkill,
  getRunStats,
  loadRunStats,
  refreshRunStats
} from './runStats'

beforeEach(() => {
  const store = new Map<string, string>()
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value)
    }
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('run stats', () => {
  it('is the base at level 1 without items', () => {
    expect(loadRunStats()).toEqual(BASE_STATS)
  })

  it('grows a little with each player level, without buying anything', () => {
    savePlayerState({ level: 11, experience: 0, money: 0 })
    const stats = loadRunStats()
    expect(stats.health).toBe(150)
    expect(stats.baseDamage).toBeCloseTo(1.2)
    expect(stats.movementSpeed).toBeCloseTo(1.1)
    expect(stats.dodge).toBe(0)
    saveItemLevels({ guitar: 2 })
    expect(loadRunStats().baseDamage).toBeCloseTo(1.3)
  })

  it('a level gives less than one level of the item', () => {
    savePlayerState({ level: 2, experience: 0, money: 0 })
    const stats = loadRunStats()
    for (const { stat, perLevel } of STORE_ITEMS)
      expect(stats[stat] - BASE_STATS[stat], stat).toBeLessThan(perLevel)
  })

  it('ignores the attribute points of an old save', () => {
    window.localStorage.setItem(
      'mad-player',
      '{"upgradePoints": 2, "attributes": {"baseDamage": 1.4}}'
    )
    saveItemLevels({ guitar: 5 })
    expect(loadRunStats().baseDamage).toBeCloseTo(1.25)
  })
})

describe('store item bonuses', () => {
  it('gives each item its own stat', () => {
    expect(new Set(STORE_ITEMS.map((item) => item.stat)).size).toBe(12)
  })

  it('makes a skill item stronger than the one for all skills', () => {
    const perLevel = (id: string) =>
      STORE_ITEMS.find((item) => item.id === id)?.perLevel
    expect(perLevel('guitar')).toBe(0.05)
    for (const id of ['pick', 'distortion', 'amp'])
      expect(perLevel(id)).toBe(0.15)
  })

  it('boosts only the skill of the item', () => {
    saveItemLevels({ guitar: 2, pick: 2, sticks: 10 })
    const run = loadRunStats()
    const base = { damage: 10, interval: 1.5 }

    const holyBolt = boostSkill(base, run, 'holyBoltDamage')
    expect(holyBolt.damage).toBeCloseTo(10 * 1.1 * 1.3)
    expect(holyBolt.interval).toBeCloseTo(1)
    expect(boostSkill(base, run, 'skyfallDamage').damage).toBeCloseTo(11)
  })

  it('shows the bonus in the unit of the stat', () => {
    const show = (id: string) =>
      STORE_ITEMS.filter((item) => item.id === id).map((item) =>
        formatItemBonus(item, 3)
      )[0]
    expect(show('guitar')).toBe('+15%')
    expect(show('headphones')).toBe('+30 HP')
  })
})

describe('run stats in the game', () => {
  it('starts the player with the extra health', () => {
    saveItemLevels({ headphones: 3 })
    const { playerEid } = setupWorld()
    expect(Health.max[playerEid]).toBe(130)
    expect(Health.current[playerEid]).toBe(130)
  })

  it('luck raises the XP of an orb, on contact and at victory', () => {
    saveItemLevels({ score: 10 })
    const world = setupWorld()
    const pool = createOrbPool(world, 2)
    const collect = createOrbCollectSystem(world, pool.release)
    pool.acquire(Position.x[world.playerEid], Position.z[world.playerEid], 10)
    collect.update()
    expect(XP.current[world.playerEid]).toBeCloseTo(15)
    pool.acquire(500, 500, 10)
    collect.collectAll()
    expect(XP.current[world.playerEid]).toBeCloseTo(30)
  })

  it('pulls orbs from farther away', () => {
    const world = setupWorld()
    const pool = createOrbPool(world, 1)
    const x = Position.x[world.playerEid] + 12
    const orb = pool.acquire(x, Position.z[world.playerEid], 10)
    const magnet = createOrbMagnetSystem(world)
    magnet.update(0.1)
    expect(Position.x[orb]).toBe(x)
    saveItemLevels({ strings: 10 })
    refreshRunStats(world)
    magnet.update(0.1)
    expect(Position.x[orb]).toBeLessThan(x)
  })
})

describe('run stats in fights and rewards', () => {
  it('dodges a hit only under the chance', () => {
    const world = setupWorld()
    const enemy = createEnemyPool(world, 1).acquire() ?? -1
    Position.x[enemy] = Position.x[world.playerEid]
    Position.z[enemy] = Position.z[world.playerEid]
    Enemy.damage[enemy] = 5
    vi.spyOn(Math, 'random').mockReturnValue(0.1)

    const contact = createPlayerDamageSystem(world)
    getRunStats(world).dodge = 0.2
    contact.update(0.1)
    expect(Health.current[world.playerEid]).toBe(100)
    getRunStats(world).dodge = 0.05
    // a dodged hit also makes the enemy wait
    contact.update(0.4)
    expect(Health.current[world.playerEid]).toBe(100)
    contact.update(0.2)
    expect(Health.current[world.playerEid]).toBe(95)
  })

  it('pays more coins and saves whole XP', () => {
    grantRunRewards(1, 85.4, 1.5)
    expect(loadPlayerState()).toMatchObject({ experience: 85, money: 15 })
  })
})
