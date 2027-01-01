interface Vector {
  x: number
  z: number
}

/**
 * Velocity of a shot that meets a target that keeps its direction.
 * `offset` goes from the shot to the target. `speed` must be higher than the
 * speed of the target: then there is always exactly one meeting point.
 */
export function aimAhead(
  offset: Vector,
  target: Vector,
  speed: number
): Vector {
  // |offset + target * t| = speed * t, solved for t
  const a = speed * speed - target.x * target.x - target.z * target.z
  const b = offset.x * target.x + offset.z * target.z
  const c = offset.x * offset.x + offset.z * offset.z
  if (c === 0) return { x: speed, z: 0 }
  const time = (b + Math.sqrt(b * b + a * c)) / a
  return { x: offset.x / time + target.x, z: offset.z / time + target.z }
}
