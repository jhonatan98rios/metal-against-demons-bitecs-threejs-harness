import { MAX_ENTITIES, sab } from '../../shared/constants'

/** One entity per run: the wait that all the enemies that shoot share. */
export const ShotTimer = {
  /** Seconds until the next shot is allowed */
  wait: sab.f32(MAX_ENTITIES)
}
