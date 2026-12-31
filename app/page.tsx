'use client'

import { useEffect, useState } from 'react'

import { isIntroSeen, markIntroSeen } from '@/src/game/core/progress/storage'

import { Cutscene } from './Cutscene'
import { Menu } from './menu/Menu'

export default function Home() {
  // ponytail: undefined until localStorage is read — a black page, so the menu
  // never flashes before the intro
  const [introSeen, setIntroSeen] = useState<boolean>()

  useEffect(() => {
    setIntroSeen(isIntroSeen())
  }, [])

  // ponytail: saved only at the end, so a reload or a failed download does not
  // count as watched
  const finishIntro = (watched: boolean) => {
    if (watched) markIntroSeen()
    setIntroSeen(true)
  }

  if (introSeen === undefined) return <div className="min-h-screen bg-black" />
  if (!introSeen)
    return <Cutscene src="/videos/intro.mp4" onDone={finishIntro} />
  return <Menu />
}
