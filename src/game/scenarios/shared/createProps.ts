import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

import { fadeInFrontOfPlayer } from './fadeInFrontOfPlayer'
import type { Placement } from './scatter'

const GROUND_Y = -1
/** Copies are drawn in square groups, so the ones out of sight cost nothing. */
const GROUP_SIZE = 220

function groupByPlace(places: Placement[]): Placement[][] {
  const groups = Map.groupBy(
    places,
    ({ x, z }) => `${Math.floor(x / GROUP_SIZE)}:${Math.floor(z / GROUP_SIZE)}`
  )
  return [...groups.values()]
}

function createGroup(
  places: Placement[],
  geometry: THREE.BufferGeometry,
  material: THREE.Material
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, places.length)
  const place = new THREE.Object3D()
  places.forEach(({ x, z, scale, rotation }, i) => {
    place.position.set(x, GROUND_Y, z)
    place.rotation.y = rotation
    place.scale.setScalar(scale)
    place.updateMatrix()
    mesh.setMatrixAt(i, place.matrix)
  })
  mesh.castShadow = true
  return mesh
}

/** Lighter version of the material that comes in the file. */
function createMaterial(source: THREE.MeshStandardMaterial, fades: boolean) {
  const { map, normalMap, emissive, emissiveMap, emissiveIntensity, side } =
    source
  const material = new THREE.MeshLambertMaterial({
    map,
    normalMap,
    emissive,
    emissiveMap,
    emissiveIntensity,
    side
  })
  return fades ? fadeInFrontOfPlayer(material) : material
}

/**
 * Copies of one model. They show up when the file arrives, and then `onReady`
 * is called. Models too low to hide the player do not need `fades`.
 */
export function createProps(
  path: string,
  places: Placement[],
  onReady: () => void,
  fades = true
): THREE.Group {
  const props = new THREE.Group()
  props.name = path
  new GLTFLoader().load(path, ({ scene }) => {
    const model = scene.getObjectByProperty('isMesh', true) as THREE.Mesh<
      THREE.BufferGeometry,
      THREE.MeshStandardMaterial
    >
    const material = createMaterial(model.material, fades)
    for (const group of groupByPlace(places))
      props.add(createGroup(group, model.geometry, material))
    onReady()
  })
  return props
}
