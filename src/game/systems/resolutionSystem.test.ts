import { addEntity, createWorld } from 'bitecs'
import { describe, expect, it } from 'vitest'

import { createResolutionSystem, MIN_PIXEL_RATIO } from './resolutionSystem'

function setup(start = 2) {
  const world = createWorld() as ReturnType<typeof createWorld> & {
    stateEid: number
  }
  world.stateEid = addEntity(world)
  const screen = { ratio: start }
  const system = createResolutionSystem(world, {
    getPixelRatio: () => screen.ratio,
    setPixelRatio: (ratio) => {
      screen.ratio = ratio
    }
  })
  const play = (fps: number, seconds: number) =>
    Array.from({ length: Math.ceil(fps * seconds) + 1 }).forEach(() =>
      system.update(1 / fps)
    )
  return { screen, play }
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
