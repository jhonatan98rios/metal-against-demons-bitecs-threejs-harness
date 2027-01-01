/**
 * Aura component — a magic field centered on the entity.
 *
 * @property {Float32Array} damage - Damage of each hit
 * @property {Float32Array} interval - Seconds between two hits
 * @property {Float32Array} radius - Reach of the damage, and the size drawn
 * @property {Float32Array} sinceHit - Seconds since the field last did damage
 * @property {Uint8Array} level - Level of the skill, which picks the color
 */
import { MAX_ENTITIES, sab } from '../../shared/constants'

export const Aura = {
  damage: sab.f32(MAX_ENTITIES),
  interval: sab.f32(MAX_ENTITIES),
  radius: sab.f32(MAX_ENTITIES),
  sinceHit: sab.f32(MAX_ENTITIES),
  level: sab.u8(MAX_ENTITIES)
}
