import styles from './overlay.module.css'

interface OverlayButton {
  label: string
  onClick: () => void
}

interface OverlayOptions {
  title: string
  /** Color of the sun behind the title */
  tone: 'sun' | 'blood' | 'gold'
  /** The first one stands out */
  buttons?: OverlayButton[]
  /** Keyboard tip. Hidden on touch screens. */
  hint?: string
  /** Goes last, under the title and the buttons */
  footer?: HTMLElement
}

function createButton({ label, onClick }: OverlayButton): HTMLButtonElement {
  const el = document.createElement('button')
  el.type = 'button'
  el.textContent = label
  el.className = styles.button
  el.addEventListener('click', (e) => {
    e.stopPropagation()
    onClick()
  })
  return el
}

/** The screen over the game when it is paused, lost or won, or on level-up. */
export function createOverlay(options: OverlayOptions): HTMLDivElement {
  const el = document.createElement('div')
  el.className = `${styles.overlay} ${styles[options.tone]}`

  const title = document.createElement('h2')
  title.className = styles.title
  title.textContent = options.title

  el.append(title)

  if (options.buttons) {
    const buttons = document.createElement('div')
    buttons.className = styles.buttons
    buttons.append(...options.buttons.map(createButton))
    el.append(buttons)
  }
  if (options.hint) {
    const hint = document.createElement('p')
    hint.className = styles.hint
    hint.textContent = options.hint
    el.append(hint)
  }
  if (options.footer) el.append(options.footer)
  return el
}
