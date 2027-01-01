/**
 * Vinyl component — a saw-toothed record that circles the player.
 *
 * @property {Float32Array} damage - Damage of each cut
 * @property {Float32Array} interval - Seconds of one turn around the player
 * @property {Float32Array} radius - Reach of the damage, and the size drawn
 * @property {Float32Array} angle - Where it is on the orbit, in radians (0 to 2π)
 * @property {Uint8Array} level - Level of the skill, which picks the color
 */
import { MAX_ENTITIES, sab } from '../../shared/constants'

export const Vinyl = {
  damage: sab.f32(MAX_ENTITIES),
  interval: sab.f32(MAX_ENTITIES),
  radius: sab.f32(MAX_ENTITIES),
  angle: sab.f32(MAX_ENTITIES),
  level: sab.u8(MAX_ENTITIES)
}
