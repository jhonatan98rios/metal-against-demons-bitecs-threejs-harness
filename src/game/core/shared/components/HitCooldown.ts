import { MAX_ENTITIES, sab } from '../constants'

/** Keeps an area that is always on from hitting the same enemy every frame. */
export const HitCooldown = {
  /** Seconds until the entity can be hit again. 0 = now. */
  remaining: sab.f32(MAX_ENTITIES)
}
