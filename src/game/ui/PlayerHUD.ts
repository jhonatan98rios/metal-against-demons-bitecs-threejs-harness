import { STATES, type GameStatus } from '../core/shared/components/GameState'
import { LevelUpModal, type LevelUpOption } from './LevelUpModal'
import { createOverlay } from './overlay'
import { createSettings, type ResolutionActions } from './resolutionControl'
import { createVolumeControl, type VolumeActions } from './volumeControl'

interface BarElements {
  wrapper: HTMLDivElement
  fill: HTMLDivElement
  label: HTMLSpanElement
  /** What the bar shows now. */
  ratio: number
}

function createBar(color: string): BarElements {
  const wrapper = document.createElement('div')
  Object.assign(wrapper.style, {
    position: 'relative',
    width: '120px',
    height: '12px',
    background: '#444',
    borderRadius: '2px',
    overflow: 'hidden',
    border: '1px solid #666'
  })

  const fill = document.createElement('div')
  Object.assign(fill.style, {
    position: 'absolute',
    top: '0',
    left: '0',
    height: '100%',
    width: '100%',
    background: color,
    borderRadius: '2px',
    // ponytail: a transform moves on the GPU, a width lays the page out again
    transformOrigin: 'left',
    transition: 'transform 0.15s ease-out'
  })

  const label = document.createElement('span')
  Object.assign(label.style, {
    minWidth: '52px',
    textAlign: 'right',
    fontSize: '11px'
  })

  wrapper.appendChild(fill)
  return { wrapper, fill, label, ratio: 1 }
}

// ponytail: update() runs on every frame, and writing even the same text makes
// the browser lay out and paint the page again
const setText = (element: HTMLElement, text: string) => {
  if (element.textContent !== text) element.textContent = text
}

const setRatio = (bar: BarElements, value: number, max: number) => {
  const ratio = Math.max(0, Math.min(1, value / max))
  if (ratio === bar.ratio) return
  bar.ratio = ratio
  bar.fill.style.transform = `scaleX(${ratio})`
}

const healthColor = (ratio: number) =>
  ratio > 0.5 ? '#4c4' : ratio > 0.25 ? '#ca0' : '#c44'

function createIconButton(
  icon: string,
  title: string,
  onClick: () => void
): HTMLButtonElement {
  const btn = document.createElement('button')
  btn.textContent = icon
  btn.title = title
  Object.assign(btn.style, {
    width: '24px',
    height: '24px',
    padding: '0',
    border: '1px solid #666',
    borderRadius: '3px',
    background: '#333',
    color: '#fff',
    fontSize: '14px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    lineHeight: '1',
    flexShrink: '0',
    pointerEvents: 'auto'
  })
  btn.addEventListener('click', (e) => {
    e.stopPropagation()
    onClick()
  })
  return btn
}

function makeRow(children: HTMLElement[]): HTMLDivElement {
  const row = document.createElement('div')
  Object.assign(row.style, {
    display: 'flex',
    alignItems: 'center',
    gap: '6px'
  })
  for (const c of children) row.appendChild(c)
  return row
}

function buildHUDContainer(
  topRow: HTMLElement[],
  hpBar: BarElements,
  xpBar: BarElements
): HTMLDivElement {
  const container = document.createElement('div')
  Object.assign(container.style, {
    position: 'absolute',
    top: '16px',
    left: '16px',
    fontFamily: 'monospace',
    fontSize: '12px',
    color: '#fff',
    textShadow: '1px 1px 2px #000',
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
    pointerEvents: 'none',
    zIndex: '10'
  })
  container.appendChild(makeRow(topRow))
  container.appendChild(makeRow([hpBar.wrapper, hpBar.label]))
  container.appendChild(makeRow([xpBar.wrapper, xpBar.label]))
  return container
}

export interface HUDData {
  hp: number
  hpMax: number
  xp: number
  xpNext: number
  level: number
  state: GameStatus
}

export interface HUDActions extends VolumeActions, ResolutionActions {
  onTogglePause: () => void
  onRestart: () => void
  onReturnToMenu: () => void
  getUpgradeOptions: () => LevelUpOption[]
  onUpgradeSelect: (index: number) => void
}

export class PlayerHUD {
  private hpBar: BarElements
  private xpBar: BarElements
  private levelLabel: HTMLSpanElement
  private pauseBtn: HTMLButtonElement
  private muteBtn: HTMLButtonElement
  private syncVolume: (() => void) | null = null
  private overlay: HTMLDivElement | null = null
  private levelUpModal: LevelUpModal | null = null
  private parent: HTMLElement
  private currentState: GameStatus = STATES.PLAYING
  private actions: HUDActions
  private container!: HTMLDivElement

  constructor(parent: HTMLElement, actions: HUDActions) {
    this.parent = parent
    this.actions = actions
    this.pauseBtn = createIconButton('⏸', 'Pause', actions.onTogglePause)
    this.muteBtn = createIconButton('', 'Music on or off', () =>
      this.changeSound(actions.onToggleMute)
    )
    this.showMuteIcon()
    this.hpBar = createBar('#4c4')
    this.xpBar = createBar('#48c')
    this.levelLabel = document.createElement('span')
    Object.assign(this.levelLabel.style, {
      fontSize: '13px',
      fontWeight: 'bold'
    })

    this.container = buildHUDContainer(
      [this.pauseBtn, this.muteBtn, this.levelLabel],
      this.hpBar,
      this.xpBar
    )
    parent.appendChild(this.container)
  }

  update(data: HUDData) {
    const { hp, hpMax, xp, xpNext, level, state } = data

    const shownHp = this.hpBar.ratio
    setRatio(this.hpBar, hp, hpMax)
    if (this.hpBar.ratio !== shownHp)
      this.hpBar.fill.style.background = healthColor(this.hpBar.ratio)
    setText(this.hpBar.label, `${Math.ceil(hp)}/${hpMax}`)

    setRatio(this.xpBar, xp, xpNext)
    setText(this.xpBar.label, `${Math.floor(xp)}/${xpNext}`)

    setText(this.levelLabel, `Lv.${level}`)

    if (state !== this.currentState) {
      this.currentState = state
      this.pauseBtn.textContent = state === STATES.PAUSED ? '▶' : '⏸'
      this.updateOverlay(state)
    }
  }

  private showMuteIcon() {
    this.muteBtn.textContent = this.actions.isMuted() ? '🔇' : '🔊'
  }

  /** The HUD button and the pause menu show the same setting. */
  private changeSound(change: () => void) {
    change()
    this.showMuteIcon()
    this.syncVolume?.()
  }

  private createVolume(): HTMLElement {
    const { actions } = this
    const { element, sync } = createVolumeControl({
      ...actions,
      onToggleMute: () => this.changeSound(actions.onToggleMute),
      onVolumeChange: (volume) =>
        this.changeSound(() => actions.onVolumeChange(volume))
    })
    this.syncVolume = sync
    return element
  }

  private showLevelUpModal(): void {
    const options = this.actions.getUpgradeOptions()
    this.levelUpModal = new LevelUpModal(this.parent, options, (index) => {
      this.actions.onUpgradeSelect(index)
      this.levelUpModal = null
      // ponytail: the next level-up can land before update() ever sees
      // PLAYING, and its modal only opens on a state change
      this.currentState = STATES.PLAYING
    })
    this.levelUpModal.show()
  }

  private updateOverlay(state: GameStatus) {
    if (this.overlay) {
      this.overlay.remove()
      this.overlay = null
      this.syncVolume = null
    }
    this.levelUpModal?.hide()
    this.levelUpModal = null

    const { onTogglePause, onRestart, onReturnToMenu } = this.actions
    const menu = { label: 'Return to Menu', onClick: onReturnToMenu }
    if (state === STATES.PAUSED) {
      this.overlay = createOverlay({
        title: 'Paused',
        tone: 'sun',
        buttons: [{ label: 'Resume', onClick: onTogglePause }, menu],
        footer: createSettings(this.createVolume(), this.actions)
      })
    } else if (state === STATES.GAME_OVER) {
      this.overlay = createOverlay({
        title: 'Game Over',
        tone: 'blood',
        buttons: [{ label: 'Restart', onClick: onRestart }, menu],
        hint: 'Press Enter to restart'
      })
    } else if (state === STATES.VICTORY) {
      this.overlay = createOverlay({
        title: 'Victory',
        tone: 'gold',
        buttons: [menu]
      })
    } else if (state === STATES.LEVEL_UP) {
      this.showLevelUpModal()
    }

    if (this.overlay) this.parent.appendChild(this.overlay)
  }

  destroy() {
    this.overlay?.remove()
    this.overlay = null
    this.levelUpModal?.hide()
    this.levelUpModal = null
    this.container.remove()
  }
}
