import styles from './levelUp.module.css'
import { createOverlay } from './overlay'
import { compareStats, type SkillStat } from './skillStats'

export interface LevelUpOption {
  icon: string
  /** Sprite sheets: columns in the icon sheet. */
  iconColumns?: number
  name: string
  /** Level of the skill after this choice. 1 is a new skill. */
  nextLevel: number
  description: string
  /** Stats after this choice */
  detail: string
  /** Stats now. Left out for a new skill. */
  currentDetail?: string
}

function createElement(
  tag: string,
  className: string,
  content: string | Node[] = ''
): HTMLElement {
  const el = document.createElement(tag)
  el.className = className
  el.append(...(typeof content === 'string' ? [content] : content))
  return el
}

/** Shows the second frame of the sheet: the first of the lightning is faint. */
function createIcon({ icon, iconColumns = 2 }: LevelUpOption): HTMLElement {
  const sprite = createElement('span', styles.sprite)
  sprite.style.backgroundImage = `url('${icon}')`
  sprite.style.setProperty('--columns', String(iconColumns))
  return createElement('span', styles.icon, [sprite])
}

function createStat({ label, value, before }: SkillStat): HTMLElement {
  const text = before === undefined ? value : `${before} → ${value}`
  return createElement('span', styles.stat, [
    createElement('span', '', label),
    createElement('b', before === undefined ? '' : styles.better, text)
  ])
}

function createCard(option: LevelUpOption): HTMLButtonElement {
  const { name, nextLevel, description, detail, currentDetail } = option
  const card = document.createElement('button')
  card.type = 'button'
  card.className = styles.card
  card.ariaPressed = 'false'
  card.append(
    createIcon(option),
    createElement('span', styles.heading, [
      createElement(
        'span',
        styles.level,
        nextLevel === 1 ? 'New' : `Level ${nextLevel}`
      ),
      createElement('span', styles.name, name)
    ]),
    createElement('span', styles.description, description),
    createElement(
      'span',
      styles.stats,
      compareStats(detail, currentDetail).map(createStat)
    ),
    createElement('span', styles.confirm, 'Press again to take it')
  )
  return card
}

/** The skill choices. The first press selects a card and the second takes it. */
export class LevelUpModal {
  private overlay: HTMLDivElement
  private cards: HTMLButtonElement[]

  constructor(
    private parent: HTMLElement,
    options: LevelUpOption[],
    onConfirm: (index: number) => void
  ) {
    this.cards = options.map(createCard)
    const confirm = (index: number) => {
      this.hide()
      onConfirm(index)
    }
    // ponytail: click only — a tap already fires it, so a touchend handler too
    // would select and confirm with a single tap
    this.cards.forEach((card, index) =>
      card.addEventListener('click', () =>
        card.ariaPressed === 'true' ? confirm(index) : this.select(card)
      )
    )
    this.overlay = createOverlay({
      title: 'Level Up',
      tone: 'gold',
      // ponytail: with every skill at its last level there is nothing to pick,
      // and without a button the run would be stuck here
      buttons:
        options.length === 0
          ? [{ label: 'Continue', onClick: () => confirm(-1) }]
          : undefined,
      footer: createElement('div', styles.cards, this.cards)
    })
    this.overlay.classList.add(styles.overlay)
  }

  private select(selected: HTMLButtonElement) {
    this.cards.forEach((card) => {
      card.ariaPressed = String(card === selected)
    })
  }

  show() {
    this.parent.append(this.overlay)
  }

  hide() {
    this.overlay.remove()
  }
}
