import Link from 'next/link'
import { useEffect, useState } from 'react'

import {
  loadPlayerState,
  type PlayerState,
  xpToNextLevel
} from '@/src/game/core/player/meta'
import settings from '@/src/game/ui/resolution.module.css'

import { Levels } from './Levels'
import styles from './menu.module.css'
import { MusicVolume } from './MusicVolume'
import { Resolution } from './Resolution'

const EMBERS = 16

/** Sparks that rise from the bottom of the page. */
function Embers() {
  return (
    <div aria-hidden className={styles.embers}>
      {Array.from({ length: EMBERS }, (_, i) => (
        <i
          key={i}
          style={{
            // ponytail: fixed steps that never line up, so it looks random
            left: `${(i * 37) % 100}%`,
            animationDuration: `${7 + ((i * 5) % 8)}s`,
            animationDelay: `${-((i * 13) % 15)}s`
          }}
        />
      ))}
    </div>
  )
}

function PlayerPlate({ player }: { player: PlayerState }) {
  const next = xpToNextLevel(player.level)
  const pct = Math.min(100, Math.round((player.experience / next) * 100))

  return (
    <Link
      href="/player"
      aria-label="Player attributes"
      className={`${styles.plate} ${styles.player}`}
    >
      <span>Level {player.level}</span>
      <span className={styles.xp}>
        {player.experience}/{next} XP
      </span>
      <span className={styles.bar}>
        <span style={{ width: `${pct}%` }} />
      </span>
    </Link>
  )
}

export function Menu() {
  // ponytail: read on mount — returning to menu is a full page nav
  const [player, setPlayer] = useState<PlayerState | null>(null)

  useEffect(() => {
    setPlayer(loadPlayerState())
  }, [])

  return (
    <div className={styles.menu}>
      <Embers />
      <header className={styles.top}>
        {player ? <PlayerPlate player={player} /> : <div />}
        <nav className={styles.nav}>
          <Link href="/store" className={`${styles.plate} ${styles.store}`}>
            Store
            {player && (
              <span className={styles.coins}>{player.money} coins</span>
            )}
          </Link>
          <Link href="/config" className={styles.plate}>
            Settings
          </Link>
        </nav>
      </header>
      <h1 className={styles.title}>
        Metal <small>against</small> Demons
      </h1>
      <Levels />
      <div className={settings.settings}>
        <MusicVolume />
        <Resolution />
      </div>
    </div>
  )
}
