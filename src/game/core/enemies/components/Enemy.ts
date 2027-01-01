/**
 * Enemy tag component for BitECS.
 * Marks an entity as an enemy in the entity-component-system.
 *
 * Backed by SharedArrayBuffer for future Web Worker multithreading.
 *
 * @property {Uint8Array} isEnemy - Flag indicating if the entity is an enemy (1 = enemy, 0 = not an enemy)
 */
import { MAX_ENTITIES, sab } from '../../shared/constants'

export const Enemy = {
  isEnemy: sab.u8(MAX_ENTITIES),
  /** XP granted to player when this enemy dies */
  xpValue: sab.u16(MAX_ENTITIES),
  /** Contact damage dealt to the player per hit */
  damage: sab.u16(MAX_ENTITIES),
  /** Seconds until it can hurt the player again, while they touch */
  contactWait: sab.f32(MAX_ENTITIES),
  /** How much wider than a crawler it is (0 for the small enemies) */
  extraRadius: sab.f32(MAX_ENTITIES),
  /** Spritesheet row that faces left; the other one faces right */
  leftRow: sab.u8(MAX_ENTITIES),
  /** 1 = it can shoot at the player */
  shoots: sab.u8(MAX_ENTITIES)
}
