export type Vector = [x: number, y: number, z: number]

interface Light {
  color: number
  intensity: number
}

/** Light and haze of a scenario. */
export interface Atmosphere {
  /** Color of the background and of the haze. */
  haze: number
  /** Distances where the haze starts and where it hides everything. */
  hazeRange: [near: number, far: number]
  sun: Light & { position: Vector; target: Vector }
  /** Light from above, and light that bounces from the ground. */
  sky: Light & { ground: number }
  ambient: Light
  /** Light over the player, moved `forward` units towards the top-down camera. */
  playerFill: Light & { forward: number }
  /** Multiplies the enemy sprites, which no light reaches. */
  spriteTint: number
  /** Whether the sun draws shadows. They are computed once, not every frame. */
  shadows: boolean
}

/** Circle on the ground that the player cannot enter. */
export interface Obstacle {
  x: number
  z: number
  radius: number
}
