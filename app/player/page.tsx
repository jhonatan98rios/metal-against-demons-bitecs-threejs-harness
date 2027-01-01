'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import {
  loadPlayerState,
  xpToNextLevel,
  type PlayerState
} from '@/src/game/core/player/meta'
import {
  BASE_STATS,
  levelBonus,
  loadRunStats
} from '@/src/game/core/player/runStats'
import type { ItemStat } from '@/src/game/core/store/upgrades'

const ATTRIBUTES: { key: ItemStat; label: string; description: string }[] = [
  { key: 'health', label: 'Health', description: 'Max hit points' },
  { key: 'baseDamage', label: 'Base Damage', description: 'Damage per hit' },
  {
    key: 'attackSpeed',
    label: 'Attack Speed',
    description: 'Attacks per second'
  },
  { key: 'attackRange', label: 'Attack Range', description: 'Attack reach' },
  {
    key: 'movementSpeed',
    label: 'Movement Speed',
    description: 'Movement velocity'
  },
  { key: 'luck', label: 'Luck', description: 'XP gained per orb' }
]

// ponytail: 0.05 steps drift in float
const round = (value: number) => Number(value.toFixed(2))

function AttributeCard({
  attr,
  value,
  level
}: {
  attr: (typeof ATTRIBUTES)[number]
  value: number
  level: number
}) {
  const fromLevel = round(levelBonus(attr.key, level))
  const fromStore = round(value - BASE_STATS[attr.key] - fromLevel)
  return (
    <div className="rounded border border-zinc-700 bg-zinc-800 p-4 font-mono">
      <div className="flex items-center justify-between text-sm">
        <div className="font-bold text-zinc-100">{attr.label}</div>
        <div className="text-amber-400">
          {round(value)}
          {fromLevel > 0 && (
            <span className="text-blue-400"> +{fromLevel} level</span>
          )}
          {fromStore > 0 && (
            <span className="text-orange-500"> +{fromStore} store</span>
          )}
        </div>
      </div>
      <div className="mt-1 text-xs text-zinc-400">{attr.description}</div>
    </div>
  )
}

/** Display only: attributes go up with the player level and in the store. */
function AttributesView({ player }: { player: PlayerState }) {
  const stats = loadRunStats()
  return (
    <main className="w-full max-w-3xl px-6 pb-8">
      <div className="mb-4 flex items-center justify-between font-mono text-sm text-zinc-400">
        <span>
          Level {player.level} — {player.experience}/
          {xpToNextLevel(player.level)} XP
        </span>
        <Link href="/store" className="text-amber-400 hover:underline">
          Upgrade in the store ›
        </Link>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {ATTRIBUTES.map((attr) => (
          <AttributeCard
            key={attr.key}
            attr={attr}
            value={stats[attr.key]}
            level={player.level}
          />
        ))}
      </div>
    </main>
  )
}

export default function PlayerPage() {
  // ponytail: read on mount — navigation is a full page nav
  const [player, setPlayer] = useState<PlayerState | null>(null)

  useEffect(() => {
    setPlayer(loadPlayerState())
  }, [])

  if (!player) return null

  return (
    <div className="flex min-h-screen flex-col items-center bg-zinc-900">
      <header className="flex w-full max-w-3xl items-center justify-between px-6 py-4">
        <Link
          href="/"
          className="rounded border border-zinc-700 bg-zinc-800 px-3 py-1.5 font-mono text-sm text-zinc-100 transition-colors hover:border-zinc-500"
        >
          ‹ Back
        </Link>
        <h1 className="font-mono text-lg font-bold text-zinc-100">
          Player Attributes
        </h1>
        <div className="w-16" />
      </header>
      <AttributesView player={player} />
    </div>
  )
}
