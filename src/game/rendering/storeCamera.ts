import type { PerspectiveCamera } from 'three'

const FIELD_OF_VIEW = 35
const HALF_VIEW = Math.tan((FIELD_OF_VIEW * Math.PI) / 360)

/** Part of the store that always fits the screen, in units of the model. */
const SHELF_AND_SIGN = { width: 4.05, bottom: -0.1, top: 7.35 }
/** A phone lying down is too low for the sign, and the items matter more. */
const SHELF_ONLY = { width: 4.05, bottom: 0.1, top: 5.2 }
const LOW_SCREEN = 500

interface Screen {
  width: number
  height: number
}

/** Distance and height from which the whole shelf is on the screen. */
export function storeView({ width, height }: Screen) {
  const area = height < LOW_SCREEN ? SHELF_ONLY : SHELF_AND_SIGN
  const aspect = width / height
  const tall = Math.max(area.top - area.bottom, area.width / aspect)
  return {
    distance: tall / 2 / HALF_VIEW,
    height: (area.top + area.bottom) / 2
  }
}

/** `sway` and `tilt` go from -1 to 1 and move the camera a little. */
export function frameStore(
  camera: PerspectiveCamera,
  screen: Screen,
  { sway, tilt }: { sway: number; tilt: number }
) {
  if (screen.width === 0 || screen.height === 0) return
  const view = storeView(screen)
  camera.fov = FIELD_OF_VIEW
  camera.aspect = screen.width / screen.height
  camera.near = 1
  camera.far = 60
  camera.position.set(
    sway * 0.55,
    view.height + 0.15 - tilt * 0.2,
    view.distance
  )
  camera.lookAt(0, view.height, 0)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}
