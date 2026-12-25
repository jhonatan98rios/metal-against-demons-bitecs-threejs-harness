import * as THREE from 'three'

/** The floor of the model ends here, but the camera stands further back. */
const FLOOR_END = 7
/** Edge of the rug closest to the shelf. The floor after it is too dark. */
const RUG_EDGE = 1.5
const FLOOR_HEIGHT = 0.05

/** The triangles of a mesh that lie on the floor. */
function cutFloor({ geometry, matrixWorld }: THREE.Mesh) {
  const { index, attributes } = geometry
  const corner = new THREE.Vector3()
  const isLow = (vertex: number) =>
    corner
      .fromBufferAttribute(attributes.position, vertex)
      .applyMatrix4(matrixWorld).y < FLOOR_HEIGHT
  const corners = [...(index?.array ?? [])]
  const floor = new THREE.BufferGeometry()
  floor.setAttribute('position', attributes.position)
  floor.setAttribute('uv', attributes.uv)
  floor.setIndex(
    corners.filter((_, i) => {
      const first = i - (i % 3)
      return corners.slice(first, first + 3).every(isLow)
    })
  )
  return floor
}

/**
 * Floor under the camera, seen when the visitor walks in. It repeats the floor
 * of the model, so there is nothing else to download: mirrored, straight
 * and mirrored again, which makes the edges match. The renderer needs local clipping.
 */
export function createStoreEntrance(model: THREE.Object3D) {
  const entrance = new THREE.Group()
  const seam = FLOOR_END * 2 - RUG_EDGE
  const near = new THREE.Plane(new THREE.Vector3(0, 0, -1), seam)
  const far = near.clone().negate()
  const pieces = [
    { side: -1, z: FLOOR_END * 2, clip: near },
    { side: 1, z: seam - RUG_EDGE, clip: far },
    // Only the narrowest phones stand this far.
    { side: -1, z: seam - RUG_EDGE + FLOOR_END * 2, clip: far }
  ]
  model.updateMatrixWorld(true)

  model.getObjectByName('room')?.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return
    const floor = cutFloor(child as THREE.Mesh)
    for (const { side, z, clip } of pieces) {
      const { map } = child.material as THREE.MeshBasicMaterial
      const material = new THREE.MeshBasicMaterial({
        map,
        clippingPlanes: [clip]
      })
      const mesh = new THREE.Mesh(floor, material)
      mesh.applyMatrix4(child.matrixWorld)
      const piece = new THREE.Group()
      piece.scale.z = side
      piece.position.z = z
      piece.add(mesh)
      entrance.add(piece)
    }
  })
  return entrance
}
