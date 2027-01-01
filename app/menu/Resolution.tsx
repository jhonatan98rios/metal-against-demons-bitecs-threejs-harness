import { useEffect, useState } from 'react'

import {
  loadResolution,
  type ResolutionId,
  RESOLUTIONS,
  saveResolution
} from '@/src/game/systems/resolutionSettings'
import styles from '@/src/game/ui/resolution.module.css'

/** Resolution of the game. The pause menu changes the same setting. */
export function Resolution() {
  const [chosen, setChosen] = useState<ResolutionId | null>(null)

  useEffect(() => {
    // ponytail: localStorage only exists in the browser
    setChosen(loadResolution())
  }, [])

  const choose = (id: ResolutionId) => {
    saveResolution(id)
    setChosen(id)
  }

  return (
    <div className={styles.resolution}>
      <span aria-hidden>Resolution</span>
      <div role="group" aria-label="Resolution" className={styles.options}>
        {RESOLUTIONS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === chosen}
            onClick={() => choose(id)}
            className={styles.option}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
