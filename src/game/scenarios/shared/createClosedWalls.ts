import * as THREE from 'three'

import {
  addLedge,
  addWall,
  buildMesh,
  createRockMaterial,
  hideFromOutside,
  range,
  rockVertex,
  type WallSurface
} from './rockMesh'
import { WALL_X, WALL_Z } from './rockSurface'

interface WallLook {
  material: THREE.Material
  surface: WallSurface
  /** World units between two columns of points. */
  columnWidth?: number
}

/** Walls of any material on the four sides, with no way out. */
export function createWallsOf({
  material,
  surface,
  columnWidth
}: WallLook): THREE.Group {
  // ponytail: walls run past the corners and cross there, so no corner opens
  const front = range(-WALL_X - 60, WALL_X + 60, columnWidth)
  const sides = range(-WALL_Z - 60, WALL_Z + 160, columnWidth)

  const walls = new THREE.Group()
  walls.name = 'Walls'
  walls.add(
    buildMesh(material, (builder) => {
      addWall(builder, 'north', front, surface)
      addWall(builder, 'west', sides, surface)
      addWall(builder, 'east', sides, surface)
      addLedge(builder, front, surface)
    }),
    hideFromOutside(
      buildMesh(material, (builder) =>
        addWall(builder, 'south', front, surface)
      )
    )
  )
  return walls
}

/** Rock on the four sides, with no way out. */
export function createClosedWalls(color = 0xffffff): THREE.Group {
  const material = createRockMaterial('/world/limbo-rock.jpg')
  material.color.set(color)
  return createWallsOf({ material, surface: rockVertex })
}
