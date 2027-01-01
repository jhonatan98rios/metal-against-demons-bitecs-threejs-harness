/** FrameRate component — what decides the resolution while the game runs. */
import { MAX_ENTITIES, sab } from '../constants'

export const FrameRate = {
  /** 1 while the resolution follows the frame rate, 0 when the player chose. */
  isAuto: sab.u8(MAX_ENTITIES),
  /** Frames counted so far in the current window. */
  frames: sab.f32(MAX_ENTITIES),
  /** Seconds since the window began. */
  elapsed: sab.f32(MAX_ENTITIES)
}
