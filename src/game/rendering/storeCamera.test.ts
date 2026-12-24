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
    for (const sway of [-1, 0, 1]) {
      const camera = new PerspectiveCamera()
      frameStore(camera, screen, { sway, tilt: sway })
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
