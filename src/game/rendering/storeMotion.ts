import { MathUtils } from 'three'

/** Where the visitor looks from, from -1 to 1 on each side. */
export interface Aim {
  x: number
  y: number
}

const RADIANS = Math.PI / 180
/** Lean of the phone that moves the camera all the way. */
const FULL_LEAN = 20 * RADIANS
/** How fast a new way of holding the phone becomes the resting one. */
const SETTLE = 0.006

const limit = (value: number) => MathUtils.clamp(value, -1, 1)

/**
 * Lean of the phone in radians, from the angles of `deviceorientation`. It
 * goes through the direction of gravity because `gamma` jumps when the phone
 * is upright. `screenAngle` is the rotation of the page, in degrees.
 */
export function phoneLean(beta: number, gamma: number, screenAngle: number) {
  const [b, g, s] = [beta * RADIANS, gamma * RADIANS, screenAngle * RADIANS]
  const upX = -Math.cos(b) * Math.sin(g)
  const upY = Math.sin(b)
  const right = upX * Math.cos(s) - upY * Math.sin(s)
  const top = upX * Math.sin(s) + upY * Math.cos(s)
  return {
    side: -Math.asin(limit(right)),
    back: Math.atan2(top, Math.cos(b) * Math.cos(g))
  }
}

/** Shortest way from one angle to the other. */
const turn = (from: number, to: number) =>
  Math.atan2(Math.sin(to - from), Math.cos(to - from))

/** Turns the lean of the phone into an aim, around how it is being held. */
export function createLeanAim(aim: Aim) {
  const rest = { side: 0, back: 0, angle: Number.NaN }
  return (beta: number, gamma: number, angle: number) => {
    const lean = phoneLean(beta, gamma, angle)
    if (rest.angle !== angle) Object.assign(rest, lean, { angle })
    const side = turn(rest.side, lean.side)
    const back = turn(rest.back, lean.back)
    rest.side += side * SETTLE
    rest.back += back * SETTLE
    // The screen works as a window: lean its right edge away and you look
    // from the left.
    aim.x = limit(-side / FULL_LEAN)
    aim.y = limit(-back / FULL_LEAN)
  }
}

type AskForMotion = { requestPermission?: () => Promise<string> }

/** iPhones only share the lean after a tap and the visitor's consent. */
function askForMotion() {
  if (typeof DeviceOrientationEvent === 'undefined') return
  const sensor = DeviceOrientationEvent as unknown as AskForMotion
  sensor.requestPermission?.().catch(() => undefined)
}

/** Follows the mouse and the lean of the phone. */
export function trackVisitor() {
  const aim: Aim = { x: 0, y: 0 }
  const abort = new AbortController()
  const { signal } = abort
  const leanTo = createLeanAim(aim)

  window.addEventListener(
    'pointermove',
    ({ pointerType, clientX, clientY }) => {
      if (pointerType !== 'mouse') return
      aim.x = limit((clientX / window.innerWidth) * 2 - 1)
      aim.y = limit((clientY / window.innerHeight) * 2 - 1)
    },
    { signal }
  )
  window.addEventListener(
    'deviceorientation',
    ({ beta, gamma }) => {
      // Computers without the sensor send one event with nothing in it.
      if (beta === null || gamma === null) return
      leanTo(beta, gamma, window.screen.orientation?.angle ?? 0)
    },
    { signal }
  )
  window.addEventListener('click', askForMotion, { signal, once: true })

  return { aim, destroy: () => abort.abort() }
}
