/** FrameRate component — frames counted so far in the current window. */
import { MAX_ENTITIES, sab } from '../constants'

export const FrameRate = {
  frames: sab.f32(MAX_ENTITIES),
  /** Seconds since the window began. */
  elapsed: sab.f32(MAX_ENTITIES)
}
