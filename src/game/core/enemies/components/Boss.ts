import { MAX_ENTITIES, sab } from '../../shared/constants'

/**
 * Marks the boss of the phase. It is an Enemy too, so every enemy system works
 * on it. The enemy pool removes the mark when it takes the entity back.
 */
export const Boss = {
  isBoss: sab.u8(MAX_ENTITIES)
}
