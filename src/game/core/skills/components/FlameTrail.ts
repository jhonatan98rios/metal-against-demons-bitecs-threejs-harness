/**
 * FlameTrail component — leaves flames on the ground where the player walks.
 *
 * @property {Float32Array} damage - Damage per second of touching the flames
 * @property {Float32Array} interval - Seconds between two flames
 * @property {Float32Array} radius - Radius of the next flames
 * @property {Float32Array} duration - Seconds the next flames last
 * @property {Float32Array} sinceDrop - Seconds since the last flame
 * @property {Float32Array} sinceBurn - Seconds since the flames last did damage
 * @property {Uint8Array} level - Level of the skill, which picks the sprite
 */
import { MAX_ENTITIES, sab } from '../../shared/constants'

export const FlameTrail = {
  damage: sab.f32(MAX_ENTITIES),
  interval: sab.f32(MAX_ENTITIES),
  radius: sab.f32(MAX_ENTITIES),
  duration: sab.f32(MAX_ENTITIES),
  sinceDrop: sab.f32(MAX_ENTITIES),
  sinceBurn: sab.f32(MAX_ENTITIES),
  level: sab.u8(MAX_ENTITIES)
}
