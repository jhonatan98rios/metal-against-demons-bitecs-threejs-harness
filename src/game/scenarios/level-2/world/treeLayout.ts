import type { Obstacle } from '../../../core/scenarios/atmosphere'
import { type Placement, scatter } from '../../shared/scatter'

/** Size of the square that holds one tree. */
const CELL = 64
/** Radius of the trunk of the model, at the height of the player. */
const TRUNK_RADIUS = 8

export const layTrees = (): Placement[] => scatter(CELL)

export const trunkOf = ({ x, z, scale }: Placement): Obstacle => ({
  x,
  z,
  radius: TRUNK_RADIUS * scale
})
