export interface LevelUpOption {
  icon: string
  /** Sprite sheets: columns in the icon sheet (1 frame shown). */
  iconColumns?: number
  label: string
  description: string
  detail: string
}

function createCardStyle(): Partial<CSSStyleDeclaration> {
  return {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '6px',
    padding: '10px 8px',
    background: 'rgba(255,255,255,0.06)',
    borderRadius: '8px',
    border: '2px solid #444',
    minWidth: '0',
    flex: '1 1 0',
    maxWidth: '150px',
    pointerEvents: 'auto',
    cursor: 'pointer',
    transition: 'border-color 0.12s, background 0.12s, transform 0.12s'
  }
}

function makeDetailText(): HTMLParagraphElement {
  const p = document.createElement('p')
  Object.assign(p.style, {
    margin: '0',
    fontSize: '13px',
    opacity: '0.85',
    textAlign: 'center',
    lineHeight: '1.5',
    minHeight: '40px',
    maxWidth: '420px'
  })
  return p
}

function buildOverlay(
  options: LevelUpOption[],
  createCardFn: (
    opt: LevelUpOption,
    i: number,
    cb: (index: number) => void
  ) => HTMLDivElement,
  onConfirm: (index: number) => void
): { overlay: HTMLDivElement; detailText: HTMLParagraphElement } {
  const overlay = document.createElement('div')
  Object.assign(overlay.style, {
    position: 'absolute',
    inset: '0',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(0,0,0,0.75)',
    color: '#fff',
    fontFamily: 'monospace',
    zIndex: '1001',
    gap: '20px',
    paddingBottom: '160px'
  })

  const title = document.createElement('div')
  title.textContent = 'LEVEL UP!'
  Object.assign(title.style, {
    fontSize: '42px',
    textShadow: '2px 2px 4px #000',
    marginBottom: '4px'
  })
  overlay.appendChild(title)

  const row = document.createElement('div')
  Object.assign(row.style, {
    display: 'flex',
    gap: '8px',
    justifyContent: 'center',
    width: '100%',
    maxWidth: 'min(96vw, 540px)'
  })
  options.forEach((opt, i) => row.appendChild(createCardFn(opt, i, onConfirm)))
  overlay.appendChild(row)

  const detailText = makeDetailText()
  overlay.appendChild(detailText)

  return { overlay, detailText }
}

// ponytail: sprite sheet icon — show first frame of the sheet
function createIconSpan(icon: string, columns = 2): HTMLSpanElement {
  const el = document.createElement('span')
  if (icon.startsWith('/')) {
    Object.assign(el.style, {
      display: 'inline-block',
      width: '28px',
      height: '28px',
      backgroundImage: `url('${icon}')`,
      backgroundSize: `${columns * 100}% 100%`,
      backgroundRepeat: 'no-repeat'
    })
  } else {
    el.textContent = icon
    Object.assign(el.style, { fontSize: '28px' })
  }
  return el
}

export class LevelUpModal {
  private overlay: HTMLDivElement
  private detailText: HTMLParagraphElement
  private cards: HTMLDivElement[] = []
  private selectedIndex = -1

  constructor(
    private parent: HTMLElement,
    private options: LevelUpOption[],
    onConfirm: (index: number) => void
  ) {
    const { overlay, detailText } = buildOverlay(
      options,
      (opt, i, cb) => this.createCard(opt, i, cb),
      onConfirm
    )
    this.overlay = overlay
    this.detailText = detailText
  }

  private createCard(
    opt: LevelUpOption,
    index: number,
    onConfirm: (index: number) => void
  ): HTMLDivElement {
    const card = document.createElement('div')
    Object.assign(card.style, createCardStyle())
    const icon = createIconSpan(opt.icon, opt.iconColumns)
    const label = document.createElement('span')
    label.textContent = opt.label
    Object.assign(label.style, {
      fontSize: '13px',
      fontWeight: 'bold',
      textAlign: 'center',
      wordBreak: 'break-word'
    })
    const desc = document.createElement('span')
    desc.textContent = opt.description
    Object.assign(desc.style, {
      fontSize: '10px',
      opacity: '0.6',
      textAlign: 'center',
      wordBreak: 'break-word'
    })
    card.append(icon, label, desc)
    const handleClick = () =>
      this.selectedIndex === index
        ? (this.hide(), onConfirm(index))
        : this.select(index)
    // ponytail: click only — a tap already fires it, so a touchend handler too
    // would select and confirm with a single tap
    card.addEventListener('click', handleClick)
    card.addEventListener('pointerenter', () => {
      if (this.selectedIndex !== index) {
        card.style.borderColor = '#777'
        card.style.background = 'rgba(255,255,255,0.10)'
      }
    })
    card.addEventListener('pointerleave', () => {
      if (this.selectedIndex !== index) {
        card.style.borderColor = '#444'
        card.style.background = 'rgba(255,255,255,0.06)'
      }
    })
    this.cards.push(card)
    return card
  }

  private select(index: number) {
    if (this.selectedIndex >= 0) {
      const prev = this.cards[this.selectedIndex]
      prev.style.borderColor = '#444'
      prev.style.background = 'rgba(255,255,255,0.06)'
      prev.style.transform = 'scale(1)'
    }

    this.selectedIndex = index
    const card = this.cards[index]
    card.style.borderColor = '#ca0'
    card.style.background = 'rgba(255,200,0,0.12)'
    card.style.transform = 'scale(1.05)'

    this.detailText.textContent = this.options[index].detail
  }

  show() {
    this.selectedIndex = -1
    this.detailText.textContent = ''
    this.parent.appendChild(this.overlay)
  }

  hide() {
    if (this.selectedIndex >= 0) {
      const card = this.cards[this.selectedIndex]
      card.style.borderColor = '#444'
      card.style.background = 'rgba(255,255,255,0.06)'
      card.style.transform = 'scale(1)'
    }
    if (this.overlay.parentNode) this.overlay.remove()
  }
}
