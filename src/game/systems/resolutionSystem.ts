import { addComponent, type World } from 'bitecs'

import { FrameRate } from '../core/shared/components/FrameRate'

const WINDOW_S = 2
const TARGET_FPS = 60
/** Above this the resolution stays as it is. */
const GOOD_FPS = 50
/** One pixel drawn per CSS pixel: a quarter of the work of a ratio of 2. */
export const MIN_PIXEL_RATIO = 1

interface Screen {
  getPixelRatio: () => number
  setPixelRatio: (ratio: number) => void
}

/**
 * Draws fewer pixels while the game runs slow.
 * ponytail: it never goes back up — on a phone that is hot or at its limit, it
 * would swing between two resolutions, and each change costs a frame
 */
export function createResolutionSystem(
  world: World & { stateEid: number },
  screen: Screen
) {
  const eid = world.stateEid
  addComponent(world, eid, FrameRate)
  FrameRate.frames[eid] = 0
  FrameRate.elapsed[eid] = 0

  return {
    update(dt: number) {
      FrameRate.frames[eid] += 1
      FrameRate.elapsed[eid] += dt
      if (FrameRate.elapsed[eid] < WINDOW_S) return

      const fps = FrameRate.frames[eid] / FrameRate.elapsed[eid]
      FrameRate.frames[eid] = 0
      FrameRate.elapsed[eid] = 0

      const ratio = screen.getPixelRatio()
      if (fps >= GOOD_FPS || ratio <= MIN_PIXEL_RATIO) return
      // ponytail: the work grows with the square of the ratio
      const wanted = ratio * Math.sqrt(fps / TARGET_FPS)
      screen.setPixelRatio(Math.max(MIN_PIXEL_RATIO, wanted))
    }
  }
}
