/**
 * Flame component — a flame on the ground. `Position` says where it is and
 * `TTL` how long it still burns.
 *
 * @property {Float32Array} radius - Reach of the damage
 * @property {Uint8Array} level - Level of the skill when it was dropped
 */
import { MAX_ENTITIES, sab } from '../../shared/constants'

export const Flame = {
  radius: sab.f32(MAX_ENTITIES),
  level: sab.u8(MAX_ENTITIES)
}
