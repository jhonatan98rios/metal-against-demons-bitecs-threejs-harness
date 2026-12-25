import { PerspectiveCamera, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'

import { frameStore } from './storeCamera'

const SCREENS = [
  { name: 'small phone', width: 320, height: 568 },
  { name: 'phone', width: 390, height: 844 },
  { name: 'phone lying down', width: 844, height: 390 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1920, height: 1080 }
]

describe('frameStore', () => {
  it.each(SCREENS)('shows every shelf on a $name', (screen) => {
    for (const [sway, tilt] of [
      [0, 0],
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1]
    ]) {
      const camera = new PerspectiveCamera()
      frameStore(camera, screen, { sway, tilt, entered: 1 })
      // Corners of the area where the items stand.
      for (const x of [-1.7, 1.7])
        for (const y of [0.18, 4.6]) {
          const { x: left, y: up } = new Vector3(x, y, 0).project(camera)
          expect(Math.abs(left)).toBeLessThan(1)
          expect(Math.abs(up)).toBeLessThan(1)
        }
    }
  })
})

describe('camera motion', () => {
  it.each(SCREENS)('moves the shelf and the wall on a $name', (screen) => {
    const place = (point: Vector3, sway: number, tilt: number) => {
      const camera = new PerspectiveCamera()
      frameStore(camera, screen, { sway, tilt, entered: 1 })
      const { x, y } = point.clone().project(camera)
      return { x: (x * screen.width) / 2, y: (y * screen.height) / 2 }
    }
    const shelf = new Vector3(0, 2.5, 0)
    const wall = new Vector3(0, 2.5, -4)
    const moved = (point: Vector3) => ({
      x: place(point, 1, 0).x - place(point, -1, 0).x,
      y: place(point, 0, -1).y - place(point, 0, 1).y
    })
    // In pixels, and both to the same side.
    expect(moved(shelf).x).toBeGreaterThan(20)
    expect(moved(shelf).y).toBeGreaterThan(10)
    expect(moved(wall).x).toBeGreaterThan(moved(shelf).x)
    expect(moved(wall).y).toBeGreaterThan(moved(shelf).y)
  })

  it('looks at the floor first and turns 90 degrees up to the shelf', () => {
    const pitch = [0, 0.25, 0.5, 0.75, 1].map((entered) => {
      const camera = new PerspectiveCamera()
      frameStore(camera, SCREENS[4], { sway: 0, tilt: 0, entered })
      const { y } = camera.getWorldDirection(new Vector3())
      return (Math.asin(y) * 180) / Math.PI
    })
    expect(pitch[0]).toBeLessThan(-89)
    expect(pitch[4]).toBeGreaterThan(-1)
    expect(pitch).toEqual([...pitch].sort((a, b) => a - b))
    // Slow at the ends, fast in the middle.
    expect(pitch[1] - pitch[0]).toBeLessThan(pitch[2] - pitch[1])
    expect(pitch[4] - pitch[3]).toBeLessThan(pitch[3] - pitch[2])
  })
})
