import * as THREE from 'three'

import {
  addLedge,
  addWall,
  buildMesh,
  createRockMaterial,
  hideFromOutside,
  range
} from '../../shared/rockMesh'
import { WALL_X, WALL_Z } from '../../shared/rockSurface'

/** Rock on the four sides, with no way out. */
export function createWalls(): THREE.Group {
  // ponytail: walls run past the corners and cross there, so no corner opens
  const front = range(-WALL_X - 60, WALL_X + 60)
  const sides = range(-WALL_Z - 60, WALL_Z + 160)
  const rock = createRockMaterial('/world/limbo-rock.jpg')

  const walls = new THREE.Group()
  walls.name = 'Walls'
  walls.add(
    buildMesh(rock, (builder) => {
      addWall(builder, 'north', front)
      addWall(builder, 'west', sides)
      addWall(builder, 'east', sides)
      addLedge(builder, front)
    }),
    hideFromOutside(
      buildMesh(rock, (builder) => addWall(builder, 'south', front))
    )
  )
  return walls
}
