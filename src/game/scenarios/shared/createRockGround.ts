import * as THREE from 'three'

const GROUND_Y = -1
const SIZE = 1000
/** World units covered by one repeat of the rock texture. */
const TEXTURE_SIZE = 90

function setupTexture(path: string): THREE.Texture {
  const texture = new THREE.TextureLoader().load(path)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.setScalar(SIZE / TEXTURE_SIZE)
  // ponytail: the cracks of the texture stand up, on the ground they lie across
  texture.rotation = Math.PI / 2
  texture.anisotropy = 8
  return texture
}

/** Flat rock, or what the images show. The relief is only in the texture. */
export function createRockGround(
  color = 0xffffff,
  texture = '/world/limbo-rock.jpg',
  normals = '/world/rock-normal.jpg'
): THREE.Mesh {
  const map = setupTexture(texture)
  map.colorSpace = THREE.SRGBColorSpace
  const material = new THREE.MeshLambertMaterial({
    color,
    map,
    normalMap: setupTexture(normals),
    normalScale: new THREE.Vector2(0.6, 0.6)
  })
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), material)
  ground.rotation.x = -Math.PI / 2
  ground.position.y = GROUND_Y
  ground.receiveShadow = true
  ground.name = 'Ground'
  return ground
}
