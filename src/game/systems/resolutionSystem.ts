import { addComponent, type World } from 'bitecs'

import { FrameRate } from '../core/shared/components/FrameRate'
import {
  loadResolution,
  type ResolutionId,
  RESOLUTIONS,
  saveResolution
} from './resolutionSettings'

const WARM_UP_S = 2
const WINDOW_S = 2
/** Above this the resolution stays as it is. */
const GOOD_FPS = 50
/** Below this the picture looks bad, so the game stays slow instead. */
export const MIN_PIXEL_RATIO = 1.25
/** Small, so it stops at the sharpest picture the phone can hold. */
const STEP = 0.25
/** More than this is hard to notice, so "Auto" does not begin above it. */
const MAX_AUTO_PIXEL_RATIO = 2

interface Screen {
  /** Pixels of the device per CSS pixel. */
  nativePixelRatio: number
  getPixelRatio: () => number
  setPixelRatio: (ratio: number) => void
}

function startingRatio(id: ResolutionId, native: number): number {
  const option = RESOLUTIONS.find((resolution) => resolution.id === id)
  return option && 'scale' in option
    ? native * option.scale
    : Math.min(native, MAX_AUTO_PIXEL_RATIO)
}

/**
 * Draws at the resolution the player chose. On "Auto", draws fewer pixels while
 * the game runs slow.
 * ponytail: it never goes back up — on a phone that is hot or at its limit, it
 * would swing between two resolutions, and each change costs a frame
 */
export function createResolutionSystem(
  world: World & { stateEid: number },
  screen: Screen
) {
  const eid = world.stateEid
  addComponent(world, eid, FrameRate)

  const apply = (id: ResolutionId) => {
    FrameRate.isAuto[eid] = id === 'auto' ? 1 : 0
    FrameRate.frames[eid] = 0
    // ponytail: the first seconds load textures and shaders, so they do not count
    FrameRate.elapsed[eid] = -WARM_UP_S
    screen.setPixelRatio(startingRatio(id, screen.nativePixelRatio))
  }
  apply(loadResolution())

  return {
    choose: (id: ResolutionId) => {
      saveResolution(id)
      apply(id)
    },
    update(dt: number) {
      if (!FrameRate.isAuto[eid]) return
      FrameRate.elapsed[eid] += dt
      if (FrameRate.elapsed[eid] <= 0) return
      FrameRate.frames[eid] += 1
      if (FrameRate.elapsed[eid] < WINDOW_S) return

      const fps = FrameRate.frames[eid] / FrameRate.elapsed[eid]
      FrameRate.frames[eid] = 0
      FrameRate.elapsed[eid] = 0

      const ratio = screen.getPixelRatio()
      if (fps >= GOOD_FPS || ratio <= MIN_PIXEL_RATIO) return
      screen.setPixelRatio(Math.max(MIN_PIXEL_RATIO, ratio - STEP))
    }
  }
}
