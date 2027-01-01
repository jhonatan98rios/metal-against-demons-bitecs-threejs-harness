/**
 * Caster component — an entity that fires the projectiles of one skill from
 * the position of the player.
 *
 * @property {Float32Array} damage - Damage of each projectile
 * @property {Float32Array} interval - Seconds between two casts
 * @property {Float32Array} sinceCast - Seconds since the last cast
 * @property {Float32Array} speed - Speed of the projectile, along the orbit for bats
 * @property {Float32Array} radialSpeed - Vampire Horde: speed away from the player
 * @property {Float32Array} range - Skyfall: how far it looks for a target
 */
import { MAX_ENTITIES, sab } from '../../shared/constants'

export const Caster = {
  damage: sab.f32(MAX_ENTITIES),
  interval: sab.f32(MAX_ENTITIES),
  sinceCast: sab.f32(MAX_ENTITIES),
  speed: sab.f32(MAX_ENTITIES),
  radialSpeed: sab.f32(MAX_ENTITIES),
  range: sab.f32(MAX_ENTITIES)
}
