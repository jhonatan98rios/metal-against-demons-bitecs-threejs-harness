'use client'

import { useEffect, useState, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'

import { Cutscene } from '@/app/Cutscene'
import { resolvePhase, start } from '@/src/game/main'

function GameCanvas({ phaseId }: { phaseId?: string }) {
  useEffect(() => {
    // ponytail: start() returns its own teardown, so leaving the page by any
    // route stops the game
    return start(phaseId)
  }, [])

  return (
    <div className="relative flex h-screen w-screen items-center justify-center">
      <canvas id="game-canvas" className="h-full w-full" />
      <div
        id="hud-container"
        className="pointer-events-none absolute inset-0 z-10"
      />
    </div>
  )
}

/** The cutscene of the phase, if it has one, and then the game. */
function GameScene() {
  const phaseId = useSearchParams().get('phase') ?? undefined
  const { cutscene } = resolvePhase(phaseId).phase
  const [watching, setWatching] = useState(cutscene !== undefined)

  if (cutscene && watching)
    return (
      <Cutscene src={cutscene} skippable onDone={() => setWatching(false)} />
    )
  return <GameCanvas phaseId={phaseId} />
}

export default function Phase1() {
  return (
    <Suspense fallback={<div />}>
      <GameScene />
    </Suspense>
  )
}
