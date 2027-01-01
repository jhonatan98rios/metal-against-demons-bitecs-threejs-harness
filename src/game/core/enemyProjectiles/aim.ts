interface Vector {
  x: number
  z: number
}

/**
 * Velocity of a shot at a moving target. `offset` goes from the shot to the
 * target. `lead` is how much of the way to the meeting point it aims ahead:
 * 0 = where the target is now, 1 = where the shot meets a target that keeps its
 * direction. `speed` must be higher than the speed of the target.
 */
export function aimAhead(
  offset: Vector,
  target: Vector,
  speed: number,
  lead: number
): Vector {
  // |offset + target * t| = speed * t, solved for t
  const a = speed * speed - target.x * target.x - target.z * target.z
  const b = offset.x * target.x + offset.z * target.z
  const c = offset.x * offset.x + offset.z * offset.z
  const time = (b + Math.sqrt(b * b + a * c)) / a
  const x = offset.x + target.x * time * lead
  const z = offset.z + target.z * time * lead
  const distance = Math.hypot(x, z)
  if (distance === 0) return { x: speed, z: 0 }
  return { x: (x / distance) * speed, z: (z / distance) * speed }
}
