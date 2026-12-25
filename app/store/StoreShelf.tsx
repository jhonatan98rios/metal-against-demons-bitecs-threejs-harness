import { useEffect, useRef, useState, type RefObject } from 'react'
import { preload } from 'react-dom'

import {
  MAX_ITEM_LEVEL,
  STORE_ITEMS,
  type ItemLevels,
  type StoreItem
} from '@/src/game/core/store/upgrades'
import type { StoreScene } from '@/src/game/rendering/createStoreScene'

/** `entering` is the camera on its way from the floor to the shelf. */
type Status = 'loading' | 'entering' | 'open' | 'failed'

/** Three.js only downloads here, after the page is already on the screen. */
function useStoreScene(
  canvas: RefObject<HTMLCanvasElement | null>,
  slots: RefObject<Map<string, HTMLElement>>
) {
  const [status, setStatus] = useState<Status>('loading')
  const scene = useRef<StoreScene | null>(null)

  useEffect(() => {
    const abort = new AbortController()
    const fail = () => {
      if (!abort.signal.aborted) setStatus('failed')
    }
    import('@/src/game/rendering/createStoreScene')
      .then(({ createStoreScene }) => {
        if (abort.signal.aborted || canvas.current === null) return
        scene.current = createStoreScene({
          canvas: canvas.current,
          slots: slots.current,
          onReady: () => setStatus('entering'),
          onArrive: () => setStatus('open'),
          onError: fail
        })
      })
      .catch(fail)
    return () => {
      abort.abort()
      scene.current?.destroy()
      scene.current = null
    }
  }, [canvas, slots])

  return { status, scene }
}

function ItemLabel({ item, level }: { item: StoreItem; level: number }) {
  const maxed = level >= MAX_ITEM_LEVEL
  return (
    <>
      <span
        className={`absolute right-[4%] bottom-[24%] rounded-sm border px-1 font-serif text-[max(10px,1.3dvh)] leading-tight font-bold ${
          maxed
            ? 'border-amber-300 bg-amber-500 text-black'
            : 'border-amber-900 bg-black/75 text-amber-200'
        }`}
      >
        {maxed ? 'MAX' : `${level}/${MAX_ITEM_LEVEL}`}
      </span>
      <span className="absolute inset-x-0 bottom-0 flex h-[22%] items-center justify-center px-[3%] [@media(max-height:499px)]:hidden">
        <span className="line-clamp-2 text-center font-serif text-[clamp(9px,min(1.5dvh,2.7vw),16px)] leading-[1.1] text-balance text-amber-100 [text-shadow:0_1px_2px_#000]">
          {item.name}
        </span>
      </span>
    </>
  )
}

function ItemButton({
  item,
  level,
  flat,
  slots,
  onSelect,
  onHighlight
}: {
  item: StoreItem
  level: number
  flat: boolean
  slots: RefObject<Map<string, HTMLElement>>
  onSelect: () => void
  onHighlight: (on: boolean) => void
}) {
  return (
    <button
      ref={(element) => {
        if (element !== null) slots.current.set(item.id, element)
      }}
      type="button"
      onClick={onSelect}
      onPointerEnter={() => onHighlight(true)}
      onPointerLeave={() => onHighlight(false)}
      onFocus={() => onHighlight(true)}
      onBlur={() => onHighlight(false)}
      aria-label={`${item.name}, nível ${level} de ${MAX_ITEM_LEVEL}`}
      className={`touch-manipulation rounded select-none focus-visible:outline-2 focus-visible:outline-amber-400 ${
        flat
          ? 'relative border border-amber-900 bg-black/40'
          : 'absolute top-0 left-0'
      }`}
    >
      <ItemLabel item={item} level={level} />
    </button>
  )
}

function Backdrop({
  canvas,
  status
}: {
  canvas: RefObject<HTMLCanvasElement | null>
  status: Status
}) {
  return (
    <>
      <canvas
        ref={canvas}
        aria-hidden
        className={`absolute inset-0 h-full w-full transition-opacity duration-700 ${status === 'entering' || status === 'open' ? 'opacity-100' : 'opacity-0'}`}
      />
      {status === 'loading' && (
        <p className="absolute inset-0 flex animate-pulse items-center justify-center font-serif text-lg text-amber-200">
          Abrindo os portões…
        </p>
      )}
    </>
  )
}

/** The store in 3D, with a button over each item for sale. */
export function StoreShelf({
  levels,
  selected,
  onSelect
}: {
  levels: ItemLevels
  selected: StoreItem | null
  onSelect: (item: StoreItem) => void
}) {
  preload('/store/store.glb', { as: 'fetch', crossOrigin: 'anonymous' })
  const canvas = useRef<HTMLCanvasElement>(null)
  const slots = useRef(new Map<string, HTMLElement>())
  const { status, scene } = useStoreScene(canvas, slots)
  const highlight = (id: string | null) =>
    scene.current?.highlight(selected?.id ?? id)

  useEffect(() => {
    scene.current?.highlight(selected?.id ?? null)
  }, [scene, selected])

  // Without WebGL the same buttons become a plain list.
  const flat = status === 'failed'
  return (
    <>
      <Backdrop canvas={canvas} status={status} />
      <div
        className={
          flat
            ? 'absolute inset-x-0 top-20 bottom-4 mx-auto grid max-w-md grid-cols-3 gap-2 px-4'
            : `absolute inset-0 overflow-hidden transition-opacity duration-300 ${status === 'open' ? '' : 'invisible opacity-0'}`
        }
      >
        {STORE_ITEMS.map((item) => (
          <ItemButton
            key={item.id}
            item={item}
            level={levels[item.id] ?? 0}
            flat={flat}
            slots={slots}
            onSelect={() => onSelect(item)}
            onHighlight={(on) => highlight(on ? item.id : null)}
          />
        ))}
      </div>
    </>
  )
}
