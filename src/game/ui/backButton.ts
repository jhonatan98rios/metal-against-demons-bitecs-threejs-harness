import { STATES } from '../core/shared/components/GameState'

interface PausableGame {
  getState: () => number
  togglePause: () => void
}

// ponytail: intercept back button → pause/resume instead of navigating away
export function setupBackButton(gameState: PausableGame) {
  // ponytail: a remount or reload already has the entry — a second one would
  // need an extra back press to leave
  if (!(history.state as { game?: boolean } | null)?.game)
    history.pushState({ game: true }, '', location.href)
  const onPop = () => {
    const s = gameState.getState()
    if (s === STATES.PLAYING || s === STATES.PAUSED) {
      history.pushState({ game: true }, '', location.href)
      gameState.togglePause()
    }
  }
  window.addEventListener('popstate', onPop)
  return () => window.removeEventListener('popstate', onPop)
}
