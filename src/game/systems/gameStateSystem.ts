import { World } from 'bitecs'
import { GameState, STATES } from '../core/shared/components/GameState'

interface GameStateWorld extends World {
  stateEid?: number
}

const getEid = (w: GameStateWorld) =>
  typeof w.stateEid === 'number' ? w.stateEid : -1

export function createGameStateSystem(
  world: World,
  getPauseInput: () => boolean,
  getRestartInput: () => boolean,
  onRestart: () => void
) {
  const w = world as GameStateWorld
  const setState = (s: number) => {
    const eid = getEid(w)
    if (eid >= 0) GameState.status[eid] = s
  }
  const restart = () => {
    const eid = getEid(w)
    if (eid < 0 || GameState.status[eid] !== STATES.GAME_OVER) return
    GameState.status[eid] = STATES.PLAYING
    onRestart()
  }
  // prettier-ignore
  return {
    update() {
      const eid = getEid(w)
      if (eid < 0) return
      // ponytail: read both keys every frame, even when unused — a press left
      // unread would fire on the next level-up, pause or game over
      const restartPressed = getRestartInput()
      const pause = getPauseInput()
      const state = GameState.status[eid]
      if (state === STATES.GAME_OVER) {
        if (restartPressed) restart()
        return
      }
      if (!pause) return
      if (state === STATES.PLAYING) GameState.status[eid] = STATES.PAUSED
      else if (state === STATES.PAUSED) GameState.status[eid] = STATES.PLAYING
    },
    restart,
    setGameOver() { setState(STATES.GAME_OVER) },
    setVictory() { setState(STATES.VICTORY) },
    togglePause() {
      const eid = getEid(w)
      if (eid < 0) return
      const state = GameState.status[eid]
      if (state !== STATES.GAME_OVER && state !== STATES.LEVEL_UP && state !== STATES.VICTORY)
        GameState.status[eid] = state === STATES.PLAYING ? STATES.PAUSED : STATES.PLAYING
    },
    setLevelUp() { setState(STATES.LEVEL_UP) },
    getState(): number { const eid = getEid(w); return eid >= 0 ? GameState.status[eid] : STATES.PLAYING },
    resumeFromLevelUp() { const eid = getEid(w); if (eid >= 0 && GameState.status[eid] === STATES.LEVEL_UP) GameState.status[eid] = STATES.PLAYING }
  }
}
