import { describe, expect, it } from 'vitest'

import { ROAD_WIDTH, ROAD_X, tunnelArch } from './tunnel'

describe('road tunnels', () => {
  it('leave the lanes of the road free under the tunnel arch', () => {
    const overRoad = tunnelArch(28).filter(
      ({ x }) => Math.abs(x - ROAD_X) <= ROAD_WIDTH * 0.4
    )
    expect(overRoad.length).toBeGreaterThan(0)
    for (const { y } of overRoad) expect(y).toBeGreaterThan(15)
  })
})
