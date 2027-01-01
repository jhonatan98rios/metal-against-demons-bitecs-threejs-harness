import { type MouseEvent, useEffect, useRef, useState } from 'react'

import { PHASES } from '@/src/game/core/phases/definitions'
import {
  getHighestCompletedIndex,
  UNLOCK_ALL
} from '@/src/game/core/progress/storage'

import { LevelCard } from './LevelCard'
import styles from './menu.module.css'

/** One card at a time. The same query is in `menu.module.css`. */
const CAROUSEL = '(max-width: 640px) and (orientation: portrait)'

const cardsOf = (list: HTMLElement) => [...list.children] as HTMLElement[]

function scrollToCard(
  list: HTMLElement | null,
  index: number,
  behavior: ScrollBehavior
) {
  if (!list) return
  const card = cardsOf(list)[index]
  const left = card.offsetLeft - (list.clientWidth - card.offsetWidth) / 2
  list.scrollTo({ left, behavior })
}

/** The card closest to the middle of the list. */
function centeredCard(list: HTMLElement): number {
  const middle = list.scrollLeft + list.clientWidth / 2
  const distances = cardsOf(list).map((card) =>
    Math.abs(card.offsetLeft + card.offsetWidth / 2 - middle)
  )
  return distances.indexOf(Math.min(...distances))
}

/** One bar per level, to see how many there are and to jump to one. */
function Steps({
  active,
  onPick
}: {
  active: number
  onPick: (index: number) => void
}) {
  return (
    <div className={styles.steps}>
      {PHASES.map((phase, index) => (
        <button
          key={phase.id}
          type="button"
          aria-label={`Show level ${index + 1}`}
          aria-current={index === active}
          onClick={() => onPick(index)}
        />
      ))}
    </div>
  )
}

/** The levels. On a phone it opens at the next one to play. */
export function Levels() {
  const list = useRef<HTMLElement>(null)
  // ponytail: progress read on mount — returning to menu is a full page nav
  const [highestCompleted, setHighestCompleted] = useState(-1)
  const [active, setActive] = useState(0)

  useEffect(() => {
    const completed = getHighestCompletedIndex()
    setHighestCompleted(completed)
    const next = Math.min(completed + 1, PHASES.length - 1)
    setActive(next)
    scrollToCard(list.current, next, 'instant')
  }, [])

  // ponytail: a card at the edge is only half seen, so a tap brings it to the
  // middle first instead of starting its level
  const centerFirst = (event: MouseEvent, index: number) => {
    if (index === active || !window.matchMedia(CAROUSEL).matches) return
    event.preventDefault()
    scrollToCard(list.current, index, 'smooth')
  }

  return (
    <>
      <main
        ref={list}
        className={styles.levels}
        onScroll={(event) => setActive(centeredCard(event.currentTarget))}
      >
        {PHASES.map((phase, index) => (
          <LevelCard
            key={phase.id}
            phase={phase}
            number={index + 1}
            unlocked={UNLOCK_ALL || index <= highestCompleted + 1}
            cleared={index <= highestCompleted}
            active={index === active}
            onClick={(event) => centerFirst(event, index)}
          />
        ))}
      </main>
      <Steps
        active={active}
        onPick={(index) => scrollToCard(list.current, index, 'smooth')}
      />
    </>
  )
}
