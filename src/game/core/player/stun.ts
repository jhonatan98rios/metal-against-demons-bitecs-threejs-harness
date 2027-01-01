import { MAX_ENTITIES, sab } from '../shared/constants'

/** Holds the player in place. Skills still fire. */
export const Stun = {
  /** Seconds the player still cannot walk */
  remaining: sab.f32(MAX_ENTITIES),
  /** Seconds the player still cannot be held again, the hold included */
  immunity: sab.f32(MAX_ENTITIES)
}

export const isStunned = (eid: number) => Stun.remaining[eid] > 0

export function tickStun(eid: number, dt: number) {
  Stun.remaining[eid] = Math.max(0, Stun.remaining[eid] - dt)
  Stun.immunity[eid] = Math.max(0, Stun.immunity[eid] - dt)
}

export function clearStun(eid: number) {
  Stun.remaining[eid] = 0
  Stun.immunity[eid] = 0
}
