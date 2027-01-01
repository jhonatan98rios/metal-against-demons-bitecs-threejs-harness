const ID = 'fp-hands-overlay'
const WEB_ID = 'fp-web-overlay'

const STYLE = `
  #${ID} {
    position: fixed;
    bottom: 0;
    left: -10%;
    width: 120%;
    height: auto;
    transform: translateY(30%);
    pointer-events: none;
    /* ponytail: below #hud-container (z-10 stacking context) so pause/level-up
       overlays always paint on top. */
    z-index: 5;
    opacity: 0;
    transition: opacity 0.2s;
  }
  #${ID}.visible {
    opacity: 1;
  }
  /* ponytail: first person cannot see the web on its own body */
  #${WEB_ID} {
    position: fixed;
    inset: 0;
    background: url('/enemies/web.png') 0 0 / 400% 100%;
    image-rendering: pixelated;
    pointer-events: none;
    z-index: 5;
    opacity: 0;
    transition: opacity 0.15s;
  }
  #${WEB_ID}.visible {
    opacity: 0.35;
  }
`

export function createFirstPersonOverlay(): {
  update: (visible: boolean, webbed: boolean) => void
  destroy: () => void
} {
  if (document.getElementById(ID)) {
    // ponytail: already exists, reuse
    const el = document.getElementById(ID)!
    return {
      update: (v: boolean) => el.classList.toggle('visible', v),
      destroy() {}
    }
  }

  const style = document.createElement('style')
  style.textContent = STYLE
  document.head.appendChild(style)

  const img = document.createElement('img')
  img.id = ID
  img.src = '/players-hand.png'
  img.alt = ''
  document.body.appendChild(img)

  const web = document.createElement('div')
  web.id = WEB_ID
  document.body.appendChild(web)

  return {
    update: (visible, webbed) => {
      img.classList.toggle('visible', visible)
      web.classList.toggle('visible', visible && webbed)
    },
    destroy() {
      style.remove()
      img.remove()
      web.remove()
    }
  }
}
