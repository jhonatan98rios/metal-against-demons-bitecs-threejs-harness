import {
  MAX_ITEM_LEVEL,
  formatItemBonus,
  type StoreItem
} from '@/src/game/core/store/upgrades'

// ponytail: 53 lines > the 50-line rule, but prettier expands these className strings
// into one line each; a real modal can't fit in 50. Scope-disable just this component.
/* eslint-disable max-lines-per-function */
export function UpgradeModal({
  item,
  level,
  cost,
  maxed,
  affordable,
  onConfirm,
  onClose
}: {
  item: StoreItem
  level: number
  cost: number
  maxed: boolean
  affordable: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  const canBuy = !maxed && affordable
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={item.name}
        className="w-full max-w-sm rounded border-2 border-amber-900 bg-linear-to-b from-[#2a130a] to-[#120705] p-5 shadow-[0_8px_32px_#000,inset_0_0_24px_rgba(255,90,20,0.12)]"
      >
        <h2 className="font-serif text-xl font-bold text-amber-300">
          {item.name}
        </h2>
        <p className="mt-2 font-serif text-sm leading-relaxed text-amber-100/80">
          {item.description}
        </p>
        <p className="mt-2 font-serif text-sm text-orange-400">
          {item.effect}: {formatItemBonus(item, level)}
          {maxed ? '' : ` → ${formatItemBonus(item, level + 1)}`}
        </p>
        <div className="mt-4 flex items-center justify-between">
          <span className="font-serif text-sm text-amber-100">
            Nível {level}/{MAX_ITEM_LEVEL}
            {maxed ? '' : ` → ${level + 1}`}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!canBuy}
              onClick={onConfirm}
              className={`rounded border border-amber-700 bg-red-950 px-4 py-2 font-serif text-sm font-bold active:scale-95 ${
                canBuy
                  ? 'text-amber-300 hover:bg-red-900'
                  : 'text-red-400 opacity-50'
              }`}
            >
              {maxed ? 'MAX' : `🪙 ${cost}`}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-amber-900 bg-black/40 px-4 py-2 font-serif text-sm text-amber-100 active:scale-95"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
