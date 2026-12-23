import { addEntity, createWorld } from 'bitecs'
import { describe, expect, it, vi } from 'vitest'

import { GameState, STATES } from '../core/shared/components/GameState'
import { createGameStateSystem } from './gameStateSystem'

function setup(status: number) {
  const world = createWorld() as ReturnType<typeof createWorld> & {
    stateEid: number
  }
  world.stateEid = addEntity(world)
  GameState.status[world.stateEid] = status

  const pressed = { pause: false, restart: false }
  const consume = (key: keyof typeof pressed) => () => {
    const was = pressed[key]
    pressed[key] = false
    return was
  }
  const onRestart = vi.fn()
  const system = createGameStateSystem(
    world,
    consume('pause'),
    consume('restart'),
    onRestart
  )
  return { system, pressed, onRestart }
}

describe('game state restart input', () => {
  it('restarts from game over', () => {
    const { system, pressed, onRestart } = setup(STATES.GAME_OVER)
    pressed.restart = true

    system.update()

    expect(onRestart).toHaveBeenCalledOnce()
    expect(system.getState()).toBe(STATES.PLAYING)
  })

  it('ignores restart during level-up', () => {
    const { system, pressed, onRestart } = setup(STATES.LEVEL_UP)
    pressed.restart = true

    system.update()

    expect(onRestart).not.toHaveBeenCalled()
    expect(system.getState()).toBe(STATES.LEVEL_UP)
  })

  it('does not keep a press made while playing for a later game over', () => {
    const { system, pressed, onRestart } = setup(STATES.PLAYING)
    pressed.restart = true
    system.update()

    system.setGameOver()
    system.update()

    expect(onRestart).not.toHaveBeenCalled()
    expect(system.getState()).toBe(STATES.GAME_OVER)
  })
})

describe('game state restart action', () => {
  it('restarts from game over and does nothing in other states', () => {
    const over = setup(STATES.GAME_OVER)
    over.system.restart()
    expect(over.onRestart).toHaveBeenCalledOnce()
    expect(over.system.getState()).toBe(STATES.PLAYING)

    const won = setup(STATES.VICTORY)
    won.system.restart()
    expect(won.onRestart).not.toHaveBeenCalled()
    expect(won.system.getState()).toBe(STATES.VICTORY)
  })
})

describe('game state pause input', () => {
  it('toggles between playing and paused', () => {
    const { system, pressed } = setup(STATES.PLAYING)
    pressed.pause = true
    system.update()
    expect(system.getState()).toBe(STATES.PAUSED)

    pressed.pause = true
    system.update()
    expect(system.getState()).toBe(STATES.PLAYING)
  })
})
