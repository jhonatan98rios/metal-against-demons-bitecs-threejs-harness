import type { Obstacle } from '../../../core/scenarios/atmosphere'
import { cluster, feetOf, type Placement, scatter } from '../../shared/scatter'
import { hash } from '../../shared/rockSurface'

/** Size of the square that holds one plant. */
const CELL = 70
const ROSE_RADIUS = 5.5
const SMALL_ROSE_SCALE = 0.24
/** Where the vine of the model enters the ground. */
const VINE_FEET = [
  { x: -15, z: 0, radius: 3 },
  { x: 15, z: -2, radius: 3 },
  { x: 3, z: 5, radius: 2.2 },
  { x: 23, z: 7, radius: 2.2 }
]

interface Garden {
  roses: Placement[]
  vines: Placement[]
  /** Small copies of the rose. They block nothing. */
  bushes: Placement[]
}

// ponytail: the flower leans to one side, so roses only turn a little and
// always look at the top-down camera
const faceCamera = (place: Placement): Placement => ({
  ...place,
  rotation: (place.rotation - Math.PI) * 0.25
})

export function layGarden(): Garden {
  const { rose, vine, bush } = {
    rose: [],
    vine: [],
    bush: [],
    ...Object.groupBy(scatter(CELL), ({ x, z }) => {
      const pick = hash(x, z)
      if (pick < 0.38) return 'rose'
      return pick < 0.76 ? 'vine' : 'bush'
    })
  }
  return {
    roses: rose.map(faceCamera),
    vines: vine,
    bushes: bush.flatMap((place) => cluster(place, SMALL_ROSE_SCALE))
  }
}

/** Stems of the big roses and feet of the arches. The way under them is free. */
export const gardenObstacles = ({ roses, vines }: Garden): Obstacle[] => [
  ...roses.map(({ x, z, scale }) => ({ x, z, radius: ROSE_RADIUS * scale })),
  ...vines.flatMap((place) => feetOf(place, VINE_FEET))
]
