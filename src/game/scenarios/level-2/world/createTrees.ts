import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

import { fadeInFrontOfPlayer } from './treeFade'
import type { Tree } from './treeLayout'

const GROUND_Y = -1
/** Trees are drawn in square groups, so the ones out of sight cost nothing. */
const GROUP_SIZE = 220

function groupTrees(trees: Tree[]): Tree[][] {
  const groups = Map.groupBy(
    trees,
    ({ x, z }) => `${Math.floor(x / GROUP_SIZE)}:${Math.floor(z / GROUP_SIZE)}`
  )
  return [...groups.values()]
}

function createGroup(
  trees: Tree[],
  geometry: THREE.BufferGeometry,
  material: THREE.Material
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, trees.length)
  const place = new THREE.Object3D()
  trees.forEach(({ x, z, scale, rotation }, i) => {
    place.position.set(x, GROUND_Y, z)
    place.rotation.y = rotation
    place.scale.setScalar(scale)
    place.updateMatrix()
    mesh.setMatrixAt(i, place.matrix)
  })
  mesh.castShadow = true
  return mesh
}

/** The trees show up when the model arrives, and then `onReady` is called. */
export function createTrees(trees: Tree[], onReady: () => void): THREE.Group {
  const forest = new THREE.Group()
  forest.name = 'Trees'
  new GLTFLoader().load('/world/dead-tree.glb', ({ scene }) => {
    const model = scene.getObjectByProperty('isMesh', true) as THREE.Mesh<
      THREE.BufferGeometry,
      THREE.MeshStandardMaterial
    >
    const { map, normalMap } = model.material
    const bark = fadeInFrontOfPlayer(
      new THREE.MeshLambertMaterial({ map, normalMap })
    )
    for (const group of groupTrees(trees))
      forest.add(createGroup(group, model.geometry, bark))
    onReady()
  })
  return forest
}
