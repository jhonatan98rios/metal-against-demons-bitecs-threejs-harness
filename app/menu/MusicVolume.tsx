import { useAudioSettings } from '@/app/useAudioSettings'

import styles from './menu.module.css'

const SPEAKER = 'M4 9v6h4l5 4V5L8 9H4Z'
const WAVES = 'M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11'
const CROSS = 'm17 10 4 4m0-4-4 4'

/** Volume of the songs, with a mute button. `/config` changes the same settings. */
export function MusicVolume() {
  const { settings, change } = useAudioSettings()
  if (!settings) return <div className={styles.volume} />

  const { music, muted } = settings
  const percent = muted ? 0 : Math.round(music * 100)
  return (
    <div className={styles.volume}>
      <button
        type="button"
        aria-label="Mute music"
        aria-pressed={muted}
        onClick={() => change({ muted: !muted })}
        className={styles.mute}
      >
        <svg viewBox="0 0 24 24" aria-hidden className={styles.icon}>
          <path d={SPEAKER} fill="currentColor" />
          <path d={percent === 0 ? CROSS : WAVES} />
        </svg>
      </button>
      <span aria-hidden>Music</span>
      <input
        type="range"
        aria-label="Music volume"
        min={0}
        max={100}
        step={5}
        value={percent}
        // ponytail: whoever moves the slider wants to hear it
        onChange={(e) =>
          change({ music: Number(e.target.value) / 100, muted: false })
        }
        style={{ '--fill': `${percent}%` } as React.CSSProperties}
        className={styles.slider}
      />
      <output className={styles.percent}>{percent}%</output>
    </div>
  )
}
