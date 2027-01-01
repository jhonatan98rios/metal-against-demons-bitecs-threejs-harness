/**
 * Player component for the game core.
 *
 * Backed by SharedArrayBuffer for future Web Worker multithreading.
 */
import { MAX_ENTITIES, sab } from '../shared/constants'

export const Player = {
  isPlayer: sab.u8(MAX_ENTITIES),
  /** How fast the player really moves, in units per second. Shots aim with it. */
  moveX: sab.f32(MAX_ENTITIES),
  moveZ: sab.f32(MAX_ENTITIES)
}
