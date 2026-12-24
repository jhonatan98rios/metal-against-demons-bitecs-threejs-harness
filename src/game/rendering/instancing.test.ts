import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { faceCamera, uploadInstances, writeBillboard } from './instancing'

const createMesh = () =>
  new THREE.InstancedMesh(
    new THREE.PlaneGeometry(),
    new THREE.MeshBasicMaterial(),
    2
  )

describe('writeBillboard', () => {
  it.each([
    [10, 20],
    [-7, 3],
    [0, -5]
  ])('matches Matrix4.compose for a camera at %d, %d', (camX, camZ) => {
    const position = new THREE.Vector3(4, 5, 6)
    const expected = new THREE.Matrix4().compose(
      position,
      new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        Math.atan2(camX - position.x, camZ - position.z)
      ),
      new THREE.Vector3(0.5, 1, 1)
    )

    const mesh = createMesh()
    const facing = { sin: 0, cos: 1 }
    faceCamera(position.x, position.z, { x: camX, z: camZ }, facing)
    writeBillboard(mesh, 1, position, facing, 0.5)

    const actual = new THREE.Matrix4()
    mesh.getMatrixAt(1, actual)
    actual.elements.forEach((value, i) =>
      expect(value).toBeCloseTo(expected.elements[i], 5)
    )
  })
})

describe('uploadInstances', () => {
  it('marks only the instances in use', () => {
    const attribute = createMesh().instanceMatrix
    uploadInstances(attribute, 1)
    expect(attribute.updateRanges).toEqual([{ start: 0, count: 16 }])
  })

  it('uploads nothing when there are none', () => {
    const attribute = createMesh().instanceMatrix
    const { version } = attribute
    uploadInstances(attribute, 0)
    expect(attribute.version).toBe(version)
  })
})
