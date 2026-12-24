/**
 * Asks for fullscreen. Browsers only allow it inside a user gesture. Without
 * support, or when refused, the game goes on in the normal page.
 */
export function enterFullscreen(): void {
  if (document.fullscreenElement) return
  // ponytail: the document, not the canvas — it survives the move from the menu
  // to the game and includes the HUD. Safari on iPhone may lack the method
  document.documentElement
    .requestFullscreen?.({ navigationUI: 'hide' })
    ?.catch(() => {})
}

/** Calls back when fullscreen ends. Returns the function that stops listening. */
export function onFullscreenExit(callback: () => void): () => void {
  const onChange = () => {
    if (!document.fullscreenElement) callback()
  }
  document.addEventListener('fullscreenchange', onChange)
  return () => document.removeEventListener('fullscreenchange', onChange)
}
