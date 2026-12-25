import { describe, expect, it } from 'vitest'

import { createLeanAim, phoneLean, type Aim } from './storeMotion'

function hold(...poses: [beta: number, gamma: number, angle: number][]) {
  const aim: Aim = { x: 0, y: 0 }
  const lean = createLeanAim(aim)
  for (const pose of poses) lean(...pose)
  return aim
}

describe('phone lean', () => {
  it('rests at the way the phone is first held', () => {
    const aim = hold([50, 5, 0])
    expect(aim.x).toBeCloseTo(0)
    expect(aim.y).toBeCloseTo(0)
  })

  it('looks from the left when the right edge goes away', () => {
    expect(hold([45, 0, 0], [45, 10, 0]).x).toBeLessThan(-0.2)
    expect(hold([45, 0, 0], [45, -10, 0]).x).toBeGreaterThan(0.2)
  })

  it('looks from below when the top edge goes away', () => {
    expect(hold([45, 0, 0], [35, 0, 0]).y).toBeCloseTo(0.5)
  })

  it('does not jump when the phone passes the upright position', () => {
    // The same pose, a little before and after 90 degrees.
    const before = phoneLean(89, 0, 0)
    const after = phoneLean(89, 0.5, 0)
    const past = phoneLean(91, 0, 0)
    expect(after.side).toBeCloseTo(before.side, 1)
    expect(past.back - before.back).toBeCloseTo(Math.PI / 90)
  })

  it.each([90, 270])('works lying down at %i degrees', (angle) => {
    const sign = angle === 90 ? -1 : 1
    const away = hold([0, sign * 45, angle], [0, sign * 35, angle])
    expect(away.x).toBeCloseTo(0)
    expect(away.y).toBeCloseTo(0.5)
  })

  it('never goes past the limit', () => {
    const aim = hold([10, 0, 0], [80, 60, 0])
    expect(Math.abs(aim.x)).toBeLessThanOrEqual(1)
    expect(Math.abs(aim.y)).toBeLessThanOrEqual(1)
  })
})
