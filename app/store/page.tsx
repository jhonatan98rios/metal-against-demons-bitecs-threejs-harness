'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import {
  loadPlayerState,
  spendMoney,
  type PlayerState
} from '@/src/game/core/player/meta'
import {
  MAX_ITEM_LEVEL,
  loadItemLevels,
  totalUpgrades,
  upgradeCost,
  upgradeItem,
  type ItemLevels,
  type StoreItem
} from '@/src/game/core/store/upgrades'
import { StoreShelf } from './StoreShelf'
import { UpgradeModal } from './UpgradeModal'

const BACKGROUND =
  'fixed inset-0 overflow-hidden bg-[radial-gradient(circle_at_50%_40%,#3a1208,#0c0504_70%)]'
const PLATE =
  'rounded border border-amber-900 bg-black/70 px-3 py-1.5 font-serif text-sm text-amber-100 shadow-[0_2px_8px_rgba(0,0,0,0.6)]'

function StoreModal({
  selected,
  levels,
  player,
  cost,
  onBuy,
  onClose
}: {
  selected: StoreItem | null
  levels: ItemLevels
  player: PlayerState
  cost: number
  onBuy: (id: string) => void
  onClose: () => void
}) {
  if (selected === null) return null
  const level = levels[selected.id] ?? 0
  return (
    <UpgradeModal
      item={selected}
      level={level}
      cost={cost}
      maxed={level >= MAX_ITEM_LEVEL}
      affordable={player.money >= cost}
      onConfirm={() => {
        onBuy(selected.id)
        onClose()
      }}
      onClose={onClose}
    />
  )
}

export default function StorePage() {
  // ponytail: read on mount — navigation is a full page nav
  const [levels, setLevels] = useState<ItemLevels | null>(null)
  const [player, setPlayer] = useState<PlayerState | null>(null)
  const [selected, setSelected] = useState<StoreItem | null>(null)

  useEffect(() => {
    setLevels(loadItemLevels())
    setPlayer(loadPlayerState())
  }, [])

  if (levels === null || player === null) return <div className={BACKGROUND} />

  // soulslike: one price for the whole store, driven by total upgrades bought.
  const cost = upgradeCost(totalUpgrades(levels))
  const upgrade = (id: string) => {
    if (!spendMoney(player, cost)) return
    setLevels(upgradeItem(levels, id))
    // ponytail: spread clone forces a re-render of the mutated player state
    setPlayer({ ...player })
  }

  return (
    <main className={BACKGROUND}>
      <h1 className="sr-only">Infernal Music Store</h1>
      <StoreShelf levels={levels} selected={selected} onSelect={setSelected} />
      <Link
        href="/"
        className={`${PLATE} absolute top-3 left-3 transition-colors hover:border-amber-500`}
      >
        ‹ Voltar
      </Link>
      <p className={`${PLATE} absolute top-3 right-3 font-bold`}>
        🪙 {player.money}
      </p>
      <StoreModal
        selected={selected}
        levels={levels}
        player={player}
        cost={cost}
        onBuy={upgrade}
        onClose={() => setSelected(null)}
      />
    </main>
  )
}
