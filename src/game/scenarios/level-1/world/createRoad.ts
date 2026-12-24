import * as THREE from 'three'

import { WALL_Z } from '../../shared/rockSurface'
import { ROAD_WIDTH, ROAD_X, TUNNEL_DEPTH } from './tunnel'
import { withMouthHaze } from './tunnelHaze'

const ROAD_Y = -1
/** World units covered by one repeat of the road texture. */
const TEXTURE_LENGTH = 40
// ponytail: the wall leans and is carved, so the tunnel road reaches further
const TUNNEL_ROAD_LENGTH = TUNNEL_DEPTH + 40

function setupTexture(): THREE.Texture {
  const texture = new THREE.TextureLoader().load('/world/road.jpg')
  texture.anisotropy = 8
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function createMaterial(map: THREE.Texture): THREE.MeshStandardMaterial {
  // ponytail: white color so texture shows at full brightness, low roughness for ambient reflectivity
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map,
    roughness: 0.5,
    metalness: 0.1,
    emissive: 0x333333,
    emissiveIntensity: 1.0
  })
}

/** Flat road between two z positions, with its markings tied to the world. */
function createStrip(fromZ: number, toZ: number, rows: number) {
  const geometry = new THREE.PlaneGeometry(ROAD_WIDTH, toZ - fromZ, 1, rows)
  geometry.rotateX(-Math.PI / 2)
  geometry.translate(ROAD_X, ROAD_Y, (fromZ + toZ) / 2)
  const { position, uv } = geometry.attributes
  // eslint-disable-next-line functional/no-let
  for (let i = 0; i < uv.count; i++)
    uv.setY(i, -position.getZ(i) / TEXTURE_LENGTH)
  return geometry
}

/** Darkens the road from the mouth of the tunnel to its end. */
function darken(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const { position } = geometry.attributes
  const colors = Array.from({ length: position.count }, (_, i) => {
    const depth = (Math.abs(position.getZ(i)) - WALL_Z) / TUNNEL_DEPTH
    const light = Math.max(0, 1 - depth) ** 2
    return [light, light, light]
  }).flat()
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  return geometry
}

export function createRoad(): THREE.Group {
  const texture = setupTexture()
  const end = WALL_Z + TUNNEL_ROAD_LENGTH
  const tunnelMaterial = withMouthHaze(createMaterial(texture))
  tunnelMaterial.vertexColors = true
  // ponytail: vertex colors do not darken emission, so the tunnel has none
  tunnelMaterial.emissive.set(0x000000)

  const road = new THREE.Group()
  road.add(
    new THREE.Mesh(createStrip(-WALL_Z, WALL_Z, 1), createMaterial(texture)),
    new THREE.Mesh(darken(createStrip(-end, -WALL_Z, 12)), tunnelMaterial),
    new THREE.Mesh(darken(createStrip(WALL_Z, end, 12)), tunnelMaterial)
  )
  road.name = 'Road'
  return road
}
