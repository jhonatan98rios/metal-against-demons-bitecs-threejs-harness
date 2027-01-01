import { RESOLUTIONS, type ResolutionId } from '../systems/resolutionSettings'
import styles from './resolution.module.css'

export interface ResolutionActions {
  getResolution: () => ResolutionId
  onResolutionChange: (id: ResolutionId) => void
}

/** One button per resolution, with the one in use marked. */
function createResolutionControl(actions: ResolutionActions): HTMLDivElement {
  const label = document.createElement('span')
  label.textContent = 'Resolution'

  const buttons = RESOLUTIONS.map(({ id, label: text }) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = text
    button.className = styles.option
    button.addEventListener('click', () => {
      actions.onResolutionChange(id)
      sync()
    })
    return { id, button }
  })
  const sync = () =>
    buttons.forEach(({ id, button }) => {
      button.ariaPressed = String(id === actions.getResolution())
    })
  sync()

  const options = document.createElement('div')
  options.role = 'group'
  options.ariaLabel = 'Resolution'
  options.className = styles.options
  options.append(...buttons.map(({ button }) => button))

  const element = document.createElement('div')
  element.className = styles.resolution
  element.append(label, options)
  return element
}

/** The settings of the pause menu: the volume and the resolution. */
export function createSettings(
  volume: HTMLElement,
  actions: ResolutionActions
): HTMLDivElement {
  const element = document.createElement('div')
  element.className = styles.settings
  element.append(volume, createResolutionControl(actions))
  return element
}
