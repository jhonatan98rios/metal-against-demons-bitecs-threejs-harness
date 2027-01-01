import { addEntity, createWorld } from 'bitecs'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { loadResolution } from './resolutionSettings'
import { createResolutionSystem, MIN_PIXEL_RATIO } from './resolutionSystem'

afterEach(() => vi.unstubAllGlobals())

const stubStorage = (saved?: string) => {
  const store = new Map(saved ? [['mad-resolution', saved]] : [])
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value)
    }
  })
}

function setup(native = 2) {
  const world = createWorld() as ReturnType<typeof createWorld> & {
    stateEid: number
  }
  world.stateEid = addEntity(world)
  const screen = { ratio: 0 }
  const system = createResolutionSystem(world, {
    nativePixelRatio: native,
    getPixelRatio: () => screen.ratio,
    setPixelRatio: (ratio) => {
      screen.ratio = ratio
    }
  })
  const play = (fps: number, seconds: number) =>
    Array.from({ length: Math.ceil(fps * seconds) + 1 }).forEach(() =>
      system.update(1 / fps)
    )
  return { screen, play, choose: system.choose }
}

describe('createResolutionSystem', () => {
  it('keeps the resolution while the game runs well', () => {
    const { screen, play } = setup()
    play(60, 10)
    expect(screen.ratio).toBe(2)
  })

  it('does not judge the first seconds, while the game still loads', () => {
    const { screen, play } = setup()
    play(20, 2)
    play(60, 10)
    expect(screen.ratio).toBe(2)
  })

  it('goes down one step at a time and stops when the game runs well', () => {
    const { screen, play } = setup()
    play(30, 4)
    expect(screen.ratio).toBe(1.75)
    play(60, 10)
    expect(screen.ratio).toBe(1.75)
  })

  it('stops at the minimum', () => {
    const { screen, play } = setup()
    play(15, 20)
    expect(screen.ratio).toBe(MIN_PIXEL_RATIO)
  })

  it('never raises a screen that is already below the minimum', () => {
    const { screen, play } = setup(1)
    play(15, 20)
    expect(screen.ratio).toBe(1)
  })
})

describe('resolution chosen by the player', () => {
  it('begins at 2 at most, when the player chose nothing', () => {
    expect(setup(3).screen.ratio).toBe(2)
  })

  it.each([
    ['low', 1.5],
    ['medium', 2.25],
    ['native', 3]
  ])('keeps the saved choice "%s", even when slow', (saved, ratio) => {
    stubStorage(saved)
    const { screen, play } = setup(3)
    play(15, 20)
    expect(screen.ratio).toBe(ratio)
  })

  it('changes at once and saves the choice', () => {
    stubStorage()
    const { screen, choose } = setup(3)
    choose('native')
    expect(screen.ratio).toBe(3)
    expect(loadResolution()).toBe('native')
  })

  it('follows the frame rate again when back on auto', () => {
    stubStorage('native')
    const { screen, play, choose } = setup(3)
    choose('auto')
    expect(screen.ratio).toBe(2)
    play(30, 4)
    expect(screen.ratio).toBe(1.75)
  })

  it('falls back to auto for an unknown saved value', () => {
    stubStorage('8k')
    expect(loadResolution()).toBe('auto')
  })
})
