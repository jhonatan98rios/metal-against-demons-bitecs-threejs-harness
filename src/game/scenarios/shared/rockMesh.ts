import * as THREE from 'three'

import {
  carving,
  type Point,
  type Side,
  WALL_BOTTOM,
  WALL_Z,
  wallPoint,
  wallTop
} from './rockSurface'

const COLUMN_WIDTH = 5
const WALL_ROWS = 22
/** World units covered by one repeat of the rock texture. */
const TEXTURE_SIZE = 55
/** Height of the rock ledge behind the south wall, above the sand. */
const LEDGE_Y = 2.5
const LEDGE_END = 520

export interface Vertex {
  point: Point
  uv: [number, number]
  /** 0 is black, 1 is the full color of the texture. */
  light: number
}

export interface Column {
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

export type RockBuilder = ReturnType<typeof createRockBuilder>

export const range = (from: number, to: number): Column[] => {
  const count = Math.ceil((to - from) / COLUMN_WIDTH)
  return Array.from({ length: count + 1 }, (_, i) => ({
    along: from + ((to - from) * i) / count,
    bottom: WALL_BOTTOM
  }))
}

// ponytail: carved rock gets less light, which reads as depth without shadows
export const rockVertex = (side: Side, along: number, y: number): Vertex => ({
  point: wallPoint(side, along, y),
  uv: [along, y],
  light: 1.15 - carving(side, along, y) * 0.85
})

export function addWall(rock: RockBuilder, side: Side, columns: Column[]) {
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

/** Dark rock behind the south wall, seen from the top-down camera. */
export function addLedge(rock: RockBuilder, columns: Column[]) {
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

export function createRockMaterial(texture = '/world/rock.jpg') {
  const load = (path: string) => {
    const texture = new THREE.TextureLoader().load(path)
    texture.wrapS = THREE.RepeatWrapping
    texture.wrapT = THREE.RepeatWrapping
    texture.anisotropy = 8
    return texture
  }
  const map = load(texture)
  map.colorSpace = THREE.SRGBColorSpace
  return new THREE.MeshLambertMaterial({
    map,
    normalMap: load('/world/rock-normal.jpg'),
    normalScale: new THREE.Vector2(1.5, 1.5),
    vertexColors: true
  })
}

// ponytail: the top-down camera stands outside, behind the south wall. Drawing
// only the inner side is not enough: broken rock still turns some faces to it
export function hideFromOutside(mesh: THREE.Mesh): THREE.Mesh {
  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    const outside = camera.position.z > WALL_Z
    mesh.geometry.setDrawRange(0, outside ? 0 : Infinity)
  }
  return mesh
}

export function buildMesh(
  material: THREE.Material,
  fill: (rock: RockBuilder) => void
): THREE.Mesh {
  const rock = createRockBuilder()
  fill(rock)
  return new THREE.Mesh(rock.build(), material)
}
