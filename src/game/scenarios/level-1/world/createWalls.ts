import * as THREE from 'three'

import {
  addLedge,
  addWall,
  buildMesh,
  type Column,
  createRockMaterial,
  hideFromOutside,
  range,
  type RockBuilder,
  rockVertex,
  type Vertex
} from '../../shared/rockMesh'
import { WALL_BOTTOM, WALL_X, WALL_Z } from '../../shared/rockSurface'
import { ROAD_X, TUNNEL_DEPTH, tunnelArch } from './tunnel'
import { withMouthHaze } from './tunnelHaze'

const ARCH_SEGMENTS = 28
const TUNNEL_RINGS = 10

/** The tube starts on the very edge of the wall opening, so there is no seam. */
function addTunnel(rock: RockBuilder, side: 'north' | 'south') {
  const outwards = side === 'north' ? -1 : 1
  const arch = tunnelArch(ARCH_SEGMENTS)
  const mouth = arch.map(({ x, y }) => rockVertex(side, x, y))

  const rings = Array.from({ length: TUNNEL_RINGS + 1 }, (_, ring) => {
    const progress = ring / TUNNEL_RINGS
    return mouth.map(({ point: [x, y, z], light }, i): Vertex => {
      const depth = progress * TUNNEL_DEPTH
      return {
        point: [x, y, z + outwards * depth],
        uv: [i * 3, depth],
        light: light * (1 - progress) ** 2.5
      }
    })
  })
  // ponytail: the last ring closes on the ground, a black end with no extra mesh
  const end = rings[TUNNEL_RINGS]
  const [, , endZ] = end[ARCH_SEGMENTS / 2].point
  const closed = end.map(
    (vertex): Vertex => ({ ...vertex, point: [ROAD_X, WALL_BOTTOM, endZ] })
  )
  rock.addGrid([...rings, closed], side === 'north')
}

export function createWalls(): THREE.Group {
  // ponytail: walls run past the corners and cross there, so no corner opens
  const endX = WALL_X + 60
  const arch = tunnelArch(ARCH_SEGMENTS)
  const left = range(-endX, arch[0].x)
  const right = range(arch[ARCH_SEGMENTS].x, endX)
  const opening = arch.map(({ x, y }): Column => ({ along: x, bottom: y }))
  const front = [...left, ...opening.slice(1, -1), ...right]
  const sides = range(-WALL_Z - 60, WALL_Z + 160)
  const wall = createRockMaterial()
  const tunnel = withMouthHaze(wall.clone())

  const walls = new THREE.Group()
  walls.name = 'Walls'
  walls.add(
    buildMesh(wall, (rock) => {
      addWall(rock, 'north', front)
      addWall(rock, 'west', sides)
      addWall(rock, 'east', sides)
      addLedge(rock, left)
      addLedge(rock, right)
    }),
    buildMesh(tunnel, (rock) => addTunnel(rock, 'north')),
    hideFromOutside(buildMesh(wall, (rock) => addWall(rock, 'south', front))),
    hideFromOutside(buildMesh(tunnel, (rock) => addTunnel(rock, 'south')))
  )
  return walls
}
