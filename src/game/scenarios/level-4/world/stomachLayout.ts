import type { Obstacle } from '../../../core/scenarios/atmosphere'
import { hash } from '../../shared/rockSurface'
import { cluster, feetOf, type Placement, scatter } from '../../shared/scatter'

/** Size of the square that holds one model. */
const CELL = 70
const POOL_RADIUS = 11
const SKULL_RADIUS = 4.5
const SMALL_SKULL_SCALE = 0.33
/** Where the ribs of the model enter the ground. */
const RIB_FEET = [
  { x: -13, z: 5, radius: 3 },
  { x: 13, z: 5, radius: 3 },
  { x: -11.5, z: -5, radius: 3 },
  { x: 12, z: -5, radius: 3 }
]

interface Stomach {
  ribs: Placement[]
  pools: Placement[]
  skulls: Placement[]
  /** Small copies of the skull. They block nothing. */
  remains: Placement[]
}

// ponytail: only a part of a turn, so the eyes of the skulls and the open side of
// the ribs always look at the top-down camera
const faceCamera = (place: Placement): Placement => ({
  ...place,
  rotation: (place.rotation - Math.PI) * 0.35
})

export function layStomach(): Stomach {
  const { rib, pool, skull, remain } = {
    rib: [],
    pool: [],
    skull: [],
    remain: [],
    ...Object.groupBy(scatter(CELL), ({ x, z }) => {
      // ponytail: moved by hand, so every model shows up close to the start
      const pick = hash(x + 9, z)
      if (pick < 0.34) return 'rib'
      if (pick < 0.6) return 'pool'
      return pick < 0.84 ? 'skull' : 'remain'
    })
  }
  return {
    ribs: rib.map(faceCamera),
    pools: pool,
    skulls: skull.map(faceCamera),
    remains: remain.flatMap((place) => cluster(place, SMALL_SKULL_SCALE))
  }
}

const circle =
  (radius: number) =>
  ({ x, z, scale }: Placement): Obstacle => ({ x, z, radius: radius * scale })

/** Pools, big skulls and feet of the ribs. The way under the ribs is free. */
export const stomachObstacles = ({
  ribs,
  pools,
  skulls
}: Stomach): Obstacle[] => [
  ...pools.map(circle(POOL_RADIUS)),
  ...skulls.map(circle(SKULL_RADIUS)),
  ...ribs.flatMap((place) => feetOf(place, RIB_FEET))
]
