'use client'

import { useEffect, useRef, useState } from 'react'

const BUTTON_CLASS =
  'rounded border border-zinc-500 bg-black/60 px-4 py-2 font-mono text-sm text-zinc-100 transition-colors hover:bg-zinc-700'

/** Starts the video on mount. `blocked` means that it needs a tap to start. */
function useAutoplay() {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const [blocked, setBlocked] = useState(false)

  const play = () => {
    videoRef.current?.play().then(
      () => setBlocked(false),
      (error: unknown) => {
        // ponytail: some phones refuse autoplay in low power mode, even without
        // sound. Then a tap starts it
        if ((error as DOMException).name === 'NotAllowedError') setBlocked(true)
      }
    )
  }

  useEffect(() => {
    play()
    // ponytail: some browsers pause the video of a hidden tab and leave it so
    const onVisible = () => {
      if (!document.hidden && !videoRef.current?.ended) play()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  return { videoRef, blocked, play }
}

/**
 * Plays a video over the whole page. `onDone` runs when it ends, is skipped or
 * cannot be played, so a broken video never locks the player out.
 */
export function Cutscene({
  src,
  skippable = false,
  onDone
}: {
  src: string
  skippable?: boolean
  /** `watched` is false when it was skipped or could not be played */
  onDone: (watched: boolean) => void
}) {
  const { videoRef, blocked, play } = useAutoplay()

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black">
      <video
        ref={videoRef}
        src={src}
        muted
        playsInline
        disablePictureInPicture
        preload="auto"
        onEnded={() => onDone(true)}
        onError={() => onDone(false)}
        className="h-full w-full object-contain"
      />
      {blocked && (
        <button
          type="button"
          onClick={play}
          className={`absolute ${BUTTON_CLASS}`}
        >
          Play
        </button>
      )}
      {skippable && (
        <button
          type="button"
          autoFocus
          onClick={() => onDone(false)}
          className={`absolute right-6 bottom-6 ${BUTTON_CLASS}`}
        >
          Skip
        </button>
      )}
    </div>
  )
}
