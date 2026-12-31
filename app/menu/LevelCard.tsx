import Link from 'next/link'

import type { PhaseDef } from '@/src/game/core/phases/definitions'
import { SCENARIO_DEFS } from '@/src/game/core/scenarios/definitions'
import { enterFullscreen } from '@/src/game/ui/fullscreen'

import styles from './menu.module.css'

/** The boss of the phase, cut from its spritesheet. It walks on hover. */
function BossSprite({ phase }: { phase: PhaseDef }) {
  if (!phase.boss) return null
  const { TEXTURE, COLUMNS, ROWS, LEFT_ROW } = phase.boss.def
  return (
    <div
      aria-hidden
      className={styles.boss}
      style={{
        backgroundImage: `url(${TEXTURE})`,
        backgroundSize: `${COLUMNS * 100}% ${ROWS * 100}%`,
        backgroundPositionY: LEFT_ROW === 1 ? '100%' : '0%'
      }}
    />
  )
}

function Tag({ unlocked, cleared }: { unlocked: boolean; cleared: boolean }) {
  if (!unlocked) return <span className={styles.tag}>Locked</span>
  if (!cleared) return null
  return <span className={`${styles.tag} ${styles.cleared}`}>Cleared</span>
}

export function LevelCard({
  phase,
  number,
  unlocked,
  cleared
}: {
  phase: PhaseDef
  number: number
  unlocked: boolean
  cleared: boolean
}) {
  const scenario = SCENARIO_DEFS[phase.scenario]
  const content = (
    <>
      <img src={scenario.cover} alt="" className={styles.cover} />
      <BossSprite phase={phase} />
      <Tag unlocked={unlocked} cleared={cleared} />
      <div className={styles.caption}>
        <p className={styles.place}>
          Level {number} · {scenario.name}
        </p>
        <h2 className={styles.name}>{phase.name}</h2>
        <p className={styles.description}>{phase.description}</p>
      </div>
    </>
  )

  if (!unlocked)
    return <div className={`${styles.card} ${styles.locked}`}>{content}</div>
  return (
    <Link
      href={`/scenes/phase-1?phase=${phase.id}`}
      onNavigate={enterFullscreen}
      className={styles.card}
    >
      {content}
    </Link>
  )
}
