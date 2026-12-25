import { MathUtils, type PerspectiveCamera } from 'three'

const FIELD_OF_VIEW = 35
const HALF_VIEW = Math.tan((FIELD_OF_VIEW * Math.PI) / 360)

/** Part of the store that always fits the screen, in units of the model. */
const SHELF_AND_SIGN = { width: 4.05, bottom: -0.1, top: 7.35 }
/** A phone lying down is too low for the sign, and the items matter more. */
const SHELF_ONLY = { width: 4.05, bottom: -0.15, top: 5.3 }
const LOW_SCREEN = 500
/** Steps back from the closest view, to show the store around the shelf. */
const STEP_BACK = 1.2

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
    distance: (tall / 2 / HALF_VIEW) * STEP_BACK,
    height: (area.top + area.bottom) / 2
  }
}

/** How far the camera goes with the mouse or the phone. */
const REACH = { side: 0.7, height: 0.3 }
/**
 * How far the point it looks at goes the other way. The camera then swings
 * around a point in front of the shelf, so the shelf moves on the screen too.
 */
const AIM = { side: 0.6, height: 0.15 }
/** Half of the width that the items need, with some room to spare. */
const ITEMS_HALF_WIDTH = 1.78

interface View {
  /** From -1 to 1: moves the camera to the sides. */
  sway: number
  /** From -1 to 1: moves the camera down. */
  tilt: number
  /** From 0, looking at the floor, to 1, looking at the shelf. */
  entered: number
}

/** Slow at both ends. */
const ease = (t: number) => MathUtils.smootherstep(t, 0, 1)

export function frameStore(
  camera: PerspectiveCamera,
  screen: Screen,
  { sway, tilt, entered }: View
) {
  if (screen.width === 0 || screen.height === 0) return
  const view = storeView(screen)
  camera.fov = FIELD_OF_VIEW
  camera.aspect = screen.width / screen.height
  camera.near = 1
  camera.far = 60
  camera.position.set(
    sway * REACH.side,
    view.height + 0.15 - tilt * REACH.height,
    view.distance
  )
  // A narrow screen has little room before the items leave it.
  const room = view.distance * HALF_VIEW * camera.aspect - ITEMS_HALF_WIDTH
  camera.lookAt(
    -sway * MathUtils.clamp(room, 0, AIM.side),
    view.height + tilt * AIM.height,
    0
  )
  camera.rotateX((ease(entered) - 1) * (Math.PI / 2))
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}
