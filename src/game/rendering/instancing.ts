import * as THREE from 'three'

/** Most instances one mesh can hold — bump if more enemies are needed. */
export const INSTANCE_CAPACITY = 5000

export interface Facing {
  sin: number
  cos: number
}

/** Rotation around Y that turns a sprite at x, z toward the camera. */
export function faceCamera(
  x: number,
  z: number,
  cam: { x: number; z: number },
  out: Facing
): void {
  const dx = cam.x - x
  const dz = cam.z - z
  // ponytail: Math.hypot allocates, and this runs per sprite per frame
  const length = Math.sqrt(dx * dx + dz * dz)
  out.sin = length > 0 ? dx / length : 0
  out.cos = length > 0 ? dz / length : 1
}

/** Writes position, Y rotation and X scale. Same result as Matrix4.compose. */
export function writeBillboard(
  mesh: THREE.InstancedMesh,
  index: number,
  position: { x: number; y: number; z: number },
  facing: Facing,
  scaleX = 1
): void {
  const m = mesh.instanceMatrix.array
  const o = index * 16
  m[o] = facing.cos * scaleX
  m[o + 1] = 0
  m[o + 2] = -facing.sin * scaleX
  m[o + 3] = 0
  m[o + 4] = 0
  m[o + 5] = 1
  m[o + 6] = 0
  m[o + 7] = 0
  m[o + 8] = facing.sin
  m[o + 9] = 0
  m[o + 10] = facing.cos
  m[o + 11] = 0
  m[o + 12] = position.x
  m[o + 13] = position.y
  m[o + 14] = position.z
  m[o + 15] = 1
}

/** Sends only the first `count` instances to the GPU, not the whole buffer. */
export function uploadInstances(
  attribute: THREE.BufferAttribute,
  count: number
): void {
  attribute.clearUpdateRanges()
  // ponytail: an empty range would upload everything
  if (count === 0) return
  attribute.addUpdateRange(0, count * attribute.itemSize)
  attribute.needsUpdate = true
}
