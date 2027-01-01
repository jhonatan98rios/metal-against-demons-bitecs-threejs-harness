/**
 * Aura component — a round area on the ground, centered on the entity.
 * `radius` is the reach of the damage, and the size drawn on screen.
 */
import { MAX_ENTITIES, sab } from '../../shared/constants'

export const Aura = {
  radius: sab.f32(MAX_ENTITIES)
}
