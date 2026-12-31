import { Barlow_Condensed, New_Rocker } from 'next/font/google'
import Link from 'next/link'
import { useEffect, useState } from 'react'

import { PHASES } from '@/src/game/core/phases/definitions'
import {
  loadPlayerState,
  type PlayerState,
  xpToNextLevel
} from '@/src/game/core/player/meta'
import {
  getHighestCompletedIndex,
  UNLOCK_ALL
} from '@/src/game/core/progress/storage'

import { LevelCard } from './LevelCard'
import styles from './menu.module.css'
import { MusicVolume } from './MusicVolume'

const display = New_Rocker({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-display'
})
const text = Barlow_Condensed({
  weight: ['500', '700'],
  subsets: ['latin'],
  variable: '--font-text'
})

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

function PlayerPlate() {
  // ponytail: read on mount — returning to menu is a full page nav
  const [player, setPlayer] = useState<PlayerState | null>(null)

  useEffect(() => {
    setPlayer(loadPlayerState())
  }, [])

  if (!player) return <div />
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
  // ponytail: progress read on mount — returning to menu is a full page nav
  const [highestCompleted, setHighestCompleted] = useState(-1)

  useEffect(() => {
    setHighestCompleted(getHighestCompletedIndex())
  }, [])

  return (
    <div className={`${styles.menu} ${display.variable} ${text.variable}`}>
      <Embers />
      <header className={styles.top}>
        <PlayerPlate />
        <nav className={styles.nav}>
          <Link href="/store" className={styles.plate}>
            Store
          </Link>
          <Link href="/config" className={styles.plate}>
            Settings
          </Link>
        </nav>
      </header>
      <h1 className={styles.title}>
        Metal <small>against</small> Demons
      </h1>
      <main className={styles.levels}>
        {PHASES.map((phase, index) => (
          <LevelCard
            key={phase.id}
            phase={phase}
            number={index + 1}
            unlocked={UNLOCK_ALL || index <= highestCompleted + 1}
            cleared={index <= highestCompleted}
          />
        ))}
      </main>
      <MusicVolume />
    </div>
  )
}
