import { MAX_ENTITIES, sab } from '../shared/constants'

/** Makes the player walk slower for a while. It never adds up. */
export const Slow = {
  /** Times the walking speed while it lasts: 0.3 = 70% slower */
  factor: sab.f32(MAX_ENTITIES),
  /** Seconds the player still walks slower */
  remaining: sab.f32(MAX_ENTITIES),
  /** Seconds the player still cannot be slowed again, this time included */
  immunity: sab.f32(MAX_ENTITIES)
}

export const isSlowed = (eid: number) => Slow.remaining[eid] > 0

/** What to multiply the walking speed by. */
export const slowFactor = (eid: number) =>
  isSlowed(eid) ? Slow.factor[eid] : 1

export function tickSlow(eid: number, dt: number) {
  Slow.remaining[eid] = Math.max(0, Slow.remaining[eid] - dt)
  Slow.immunity[eid] = Math.max(0, Slow.immunity[eid] - dt)
}

export function clearSlow(eid: number) {
  Slow.remaining[eid] = 0
  Slow.immunity[eid] = 0
}
