import { WALL_BOTTOM } from '../../shared/rockSurface'

/** Center of the road, and so of the tunnels. */
export const ROAD_X = 30
export const ROAD_WIDTH = 30

// ponytail: a little narrower than the road, so the sand beside it stays outside
const TUNNEL_HALF_WIDTH = 14.6
const TUNNEL_HEIGHT = 30
export const TUNNEL_DEPTH = 70

/** Outline of the tunnel mouth, from its left foot to its right foot. */
export function tunnelArch(segments: number): { x: number; y: number }[] {
  return Array.from({ length: segments + 1 }, (_, i) => {
    const angle = Math.PI * (1 - i / segments)
    // ponytail: the power squares the arch, so its feet stand straight up
    const rise = Math.max(0, Math.sin(angle)) ** 0.5
    return {
      x: ROAD_X + Math.cos(angle) * TUNNEL_HALF_WIDTH,
      y: WALL_BOTTOM + rise * TUNNEL_HEIGHT
    }
  })
}
