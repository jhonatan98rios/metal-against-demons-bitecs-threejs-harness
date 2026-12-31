import { useAudioSettings } from '@/app/useAudioSettings'
import { SPEAKER_PATH, speakerWavesPath } from '@/src/game/ui/speakerIcon'
import styles from '@/src/game/ui/volume.module.css'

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
          <path d={SPEAKER_PATH} fill="currentColor" />
          <path d={speakerWavesPath(percent)} />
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
