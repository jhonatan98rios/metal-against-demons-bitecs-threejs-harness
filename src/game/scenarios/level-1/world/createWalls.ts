import * as THREE from 'three'

import {
  carving,
  type Point,
  ROAD_X,
  type Side,
  TUNNEL_DEPTH,
  tunnelArch,
  WALL_BOTTOM,
  WALL_X,
  WALL_Z,
  wallPoint,
  wallTop
} from './rockSurface'

const COLUMN_WIDTH = 5
const WALL_ROWS = 22
const ARCH_SEGMENTS = 28
const TUNNEL_RINGS = 10
/** World units covered by one repeat of the rock texture. */
const TEXTURE_SIZE = 55
/** Height of the rock ledge behind the south wall, above the sand. */
const LEDGE_Y = 2.5
const LEDGE_END = 520

interface Vertex {
  point: Point
  uv: [number, number]
  /** 0 is black, 1 is the full color of the texture. */
  light: number
}

interface Column {
  along: number
  bottom: number
}

/** Collects vertex grids into a single geometry. */
function createRockBuilder() {
  const positions: number[] = []
  const uvs: number[] = []
  const colors: number[] = []
  const indices: number[] = []

  return {
    /** `flip` turns the visible side around. */
    addGrid(rows: Vertex[][], flip: boolean) {
      const first = positions.length / 3
      const width = rows[0].length
      for (const { point, uv, light } of rows.flat()) {
        positions.push(...point)
        uvs.push(uv[0] / TEXTURE_SIZE, uv[1] / TEXTURE_SIZE)
        colors.push(light, light, light)
      }
      // eslint-disable-next-line functional/no-let
      for (let i = 0; i < (rows.length - 1) * width; i++) {
        if (i % width === width - 1) continue
        const a = first + i
        const [b, c, d] = [a + 1, a + width, a + width + 1]
        indices.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c]))
      }
    },
    build() {
      const geometry = new THREE.BufferGeometry()
      const attribute = (data: number[], size: number) =>
        new THREE.Float32BufferAttribute(data, size)
      geometry.setAttribute('position', attribute(positions, 3))
      geometry.setAttribute('uv', attribute(uvs, 2))
      geometry.setAttribute('color', attribute(colors, 3))
      geometry.setIndex(indices)
      geometry.computeVertexNormals()
      return geometry
    }
  }
}

type RockBuilder = ReturnType<typeof createRockBuilder>

const range = (from: number, to: number): Column[] => {
  const count = Math.ceil((to - from) / COLUMN_WIDTH)
  return Array.from({ length: count + 1 }, (_, i) => ({
    along: from + ((to - from) * i) / count,
    bottom: WALL_BOTTOM
  }))
}

// ponytail: carved rock gets less light, which reads as depth without shadows
const rockVertex = (side: Side, along: number, y: number): Vertex => ({
  point: wallPoint(side, along, y),
  uv: [along, y],
  light: 1.15 - carving(side, along, y) * 0.85
})

function addWall(rock: RockBuilder, side: Side, columns: Column[]) {
  const rows = Array.from({ length: WALL_ROWS + 1 }, (_, row) =>
    columns.map(({ along, bottom }) => {
      const height = wallTop(side, along) - WALL_BOTTOM
      // ponytail: every column shares the same row heights and the opening only
      // cuts them. Skewed rows made slivers that faced the camera
      const y = WALL_BOTTOM + (height * row) / WALL_ROWS
      return rockVertex(side, along, Math.max(bottom, y))
    })
  )
  rock.addGrid(rows, side === 'south' || side === 'west')
}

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

/** Dark rock behind the south wall, seen from the top-down camera. */
function addLedge(rock: RockBuilder, columns: Column[]) {
  const edge = columns.map(({ along }) => rockVertex('south', along, LEDGE_Y))
  const back = edge.map(
    ({ point: [x, y] }): Vertex => ({
      point: [x, y, LEDGE_END],
      uv: [x, LEDGE_END],
      light: 0.25
    })
  )
  rock.addGrid(
    [
      edge.map(
        (v): Vertex => ({ ...v, uv: [v.point[0], v.point[2]], light: 0.35 })
      ),
      back
    ],
    true
  )
}

function createRockMaterials() {
  const load = (path: string) => {
    const texture = new THREE.TextureLoader().load(path)
    texture.wrapS = THREE.RepeatWrapping
    texture.wrapT = THREE.RepeatWrapping
    texture.anisotropy = 8
    return texture
  }
  const map = load('/world/rock.jpg')
  map.colorSpace = THREE.SRGBColorSpace
  const wall = new THREE.MeshLambertMaterial({
    map,
    normalMap: load('/world/rock-normal.jpg'),
    normalScale: new THREE.Vector2(1.5, 1.5),
    vertexColors: true
  })
  // ponytail: haze would turn the dark end of the tunnel into a bright disc
  const tunnel = wall.clone()
  tunnel.fog = false
  return { wall, tunnel }
}

// ponytail: the top-down camera stands outside, behind the south wall. Drawing
// only the inner side is not enough: broken rock still turns some faces to it
function hideFromOutside(mesh: THREE.Mesh): THREE.Mesh {
  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    const outside = camera.position.z > WALL_Z
    mesh.geometry.setDrawRange(0, outside ? 0 : Infinity)
  }
  return mesh
}

function buildMesh(
  material: THREE.Material,
  fill: (rock: RockBuilder) => void
): THREE.Mesh {
  const rock = createRockBuilder()
  fill(rock)
  return new THREE.Mesh(rock.build(), material)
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
  const { wall, tunnel } = createRockMaterials()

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
