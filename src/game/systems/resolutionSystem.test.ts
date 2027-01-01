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

  it('draws about half of the pixels at half of the frame rate', () => {
    const { screen, play } = setup()
    play(30, 2)
    expect(screen.ratio).toBeCloseTo(Math.SQRT2, 1)
  })

  it('stops at the minimum', () => {
    const { screen, play } = setup()
    play(15, 20)
    expect(screen.ratio).toBe(MIN_PIXEL_RATIO)
  })

  it('never raises a screen that is already below the minimum', () => {
    const { screen, play } = setup(0.5)
    play(15, 20)
    expect(screen.ratio).toBe(0.5)
  })
})
