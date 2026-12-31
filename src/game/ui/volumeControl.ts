import { SPEAKER_PATH, speakerWavesPath } from './speakerIcon'
import styles from './volume.module.css'

export interface VolumeActions {
  /** 0 to 1 */
  getVolume: () => number
  isMuted: () => boolean
  onVolumeChange: (volume: number) => void
  onToggleMute: () => void
}

function createSpeaker(): { svg: SVGSVGElement; waves: SVGPathElement } {
  const NS = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('class', styles.icon)
  const speaker = document.createElementNS(NS, 'path')
  speaker.setAttribute('d', SPEAKER_PATH)
  speaker.setAttribute('fill', 'currentColor')
  const waves = document.createElementNS(NS, 'path')
  svg.append(speaker, waves)
  return { svg, waves }
}

function createSlider(): HTMLInputElement {
  const slider = document.createElement('input')
  slider.type = 'range'
  slider.min = '0'
  slider.max = '100'
  slider.step = '5'
  slider.ariaLabel = 'Music volume'
  slider.className = styles.slider
  return slider
}

/** Mute button and slider. Call `sync` when the volume changes elsewhere. */
export function createVolumeControl(actions: VolumeActions): {
  element: HTMLDivElement
  sync: () => void
} {
  const { svg, waves } = createSpeaker()
  const mute = document.createElement('button')
  mute.type = 'button'
  mute.ariaLabel = 'Mute music'
  mute.className = styles.mute
  mute.append(svg)
  mute.addEventListener('click', actions.onToggleMute)

  const label = document.createElement('span')
  label.textContent = 'Music'
  const slider = createSlider()
  slider.addEventListener('input', () =>
    actions.onVolumeChange(slider.valueAsNumber / 100)
  )
  const percentLabel = document.createElement('output')
  percentLabel.className = styles.percent

  const element = document.createElement('div')
  element.className = styles.volume
  element.append(mute, label, slider, percentLabel)

  const sync = () => {
    const muted = actions.isMuted()
    const percent = muted ? 0 : Math.round(actions.getVolume() * 100)
    mute.ariaPressed = String(muted)
    waves.setAttribute('d', speakerWavesPath(percent))
    slider.value = String(percent)
    slider.style.setProperty('--fill', `${percent}%`)
    percentLabel.textContent = `${percent}%`
  }
  sync()
  return { element, sync }
}
