import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  addExperience,
  addMoney,
  grantRunRewards,
  loadPlayerState,
  runCoins,
  runTotalXp,
  savePlayerState,
  spendMoney
} from './meta'

const DEFAULTS = {
  level: 1,
  experience: 0,
  money: 0
}

const makeStorage = () => {
  const store = new Map<string, string>()
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value)
  }
}

const stubStorage = () =>
  vi.stubGlobal('window', { localStorage: makeStorage() })

describe('player meta-progression state', () => {
  beforeEach(stubStorage)

  afterEach(() => vi.unstubAllGlobals())

  it('starts with defaults when nothing is saved', () => {
    expect(loadPlayerState()).toEqual(DEFAULTS)
  })

  it('persists state across loads', () => {
    const state = loadPlayerState()
    state.level = 4
    state.experience = 250
    state.money = 120
    savePlayerState(state)
    expect(loadPlayerState()).toEqual({
      ...DEFAULTS,
      level: 4,
      experience: 250,
      money: 120
    })
  })

  it('recovers defaults from corrupt data and fills missing fields', () => {
    window.localStorage.setItem('mad-player', '{not json')
    expect(loadPlayerState()).toEqual(DEFAULTS)
    window.localStorage.setItem('mad-player', '{"money": 42}')
    expect(loadPlayerState()).toEqual({ ...DEFAULTS, money: 42 })
  })

  it('addExperience and addMoney mutate and persist', () => {
    const state = loadPlayerState()
    addExperience(state, 50)
    addMoney(state, 30)
    addMoney(state, -1000)
    expect(state.experience).toBe(50)
    expect(state.money).toBe(0)
    expect(loadPlayerState()).toEqual({
      ...DEFAULTS,
      experience: 50,
      money: 0
    })
  })
})

describe('level ups', () => {
  beforeEach(stubStorage)

  afterEach(() => vi.unstubAllGlobals())

  it('addExperience levels up at 10x thresholds', () => {
    const state = loadPlayerState()
    addExperience(state, 1200)
    expect(state.level).toBe(2)
    expect(state.experience).toBe(200)
    expect(loadPlayerState().level).toBe(2)
  })

  it('addExperience handles multi-level-ups from big rewards', () => {
    const state = loadPlayerState()
    addExperience(state, 10000)
    expect(state.level).toBe(5)
    expect(state.experience).toBe(1875)
  })

  it('runTotalXp sums run thresholds plus current progress', () => {
    expect(runTotalXp(1, 0)).toBe(0)
    expect(runTotalXp(2, 50)).toBe(150)
    expect(runTotalXp(4, 100)).toBe(575)
  })
})

describe('run rewards and spending', () => {
  beforeEach(stubStorage)

  afterEach(() => vi.unstubAllGlobals())

  it('runCoins pays about one coin per kill', () => {
    expect(runCoins(0)).toBe(0)
    expect(runCoins(1000 * 8.5)).toBe(1000)
  })

  it('spendMoney refuses to overspend', () => {
    const state = loadPlayerState()
    addMoney(state, 50)
    expect(spendMoney(state, 30)).toBe(true)
    expect(spendMoney(state, 30)).toBe(false)
    expect(loadPlayerState().money).toBe(20)
  })

  it('grantRunRewards pays the run XP plus coins', () => {
    // 150 run XP / 8.5 avg enemy XP = 18 coins
    grantRunRewards(2, 50)
    expect(loadPlayerState()).toEqual({
      ...DEFAULTS,
      experience: 150,
      money: 18
    })
  })
})
