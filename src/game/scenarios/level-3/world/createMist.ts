import * as THREE from 'three'

import { ARENA } from '../../../core/scenarios/definitions'
import { hash } from '../../shared/rockSurface'

/** World units covered by one repeat of the cloud texture. */
const CLOUD_SIZE = 150
const TEXTURE_SIZE = 128
/** Height and strength of each layer. Few, because each one covers the screen. */
const LAYERS = [
  { y: 0.2, strength: 0.55 },
  { y: 2.2, strength: 0.36 },
  { y: 4.2, strength: 0.22 }
]
const MIST_COLOR = 0xd2609c

const VERTEX_SHADER = /* glsl */ `
#include <fog_pars_vertex>
uniform float shift;
varying vec2 vCloud;

void main() {
  vCloud = shift + position.xy / ${CLOUD_SIZE.toFixed(1)};
  #include <begin_vertex>
  #include <project_vertex>
  #include <fog_vertex>
}
`

// ponytail: two reads of the same small texture that slide past each other look
// like gas that rolls, at almost no cost
const FRAGMENT_SHADER = /* glsl */ `
#include <fog_pars_fragment>
uniform sampler2D clouds;
uniform vec3 color;
uniform float strength;
uniform float time;
varying vec2 vCloud;

void main() {
  float wide = texture2D(clouds, vCloud + time * vec2(0.012, 0.005)).r;
  float fine = texture2D(clouds, vCloud * 2.3 - time * vec2(0.009, 0.014)).r;
  float gas = smoothstep(0.46, 0.8, wide * 0.65 + fine * 0.35);
  gl_FragColor = vec4(color, gas * strength);
  #include <fog_fragment>
}
`

/** Soft noise that repeats without a seam. */
function createClouds(): THREE.DataTexture {
  const noise = (x: number, y: number, cells: number) => {
    const [cx, cy] = [(x / TEXTURE_SIZE) * cells, (y / TEXTURE_SIZE) * cells]
    const [ix, iy] = [Math.floor(cx), Math.floor(cy)]
    const ease = (t: number) => t * t * (3 - 2 * t)
    const at = (dx: number, dy: number) =>
      hash(((ix + dx) % cells) + cells, (iy + dy) % cells)
    const [tx, ty] = [ease(cx - ix), ease(cy - iy)]
    const top = at(0, 0) + (at(1, 0) - at(0, 0)) * tx
    const bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * tx
    return top + (bottom - top) * ty
  }
  const pixels = Uint8Array.from({ length: TEXTURE_SIZE ** 2 }, (_, i) => {
    const [x, y] = [i % TEXTURE_SIZE, Math.floor(i / TEXTURE_SIZE)]
    const value =
      noise(x, y, 4) * 0.55 + noise(x, y, 9) * 0.3 + noise(x, y, 19) * 0.15
    return value * 255
  })
  const texture = new THREE.DataTexture(
    pixels,
    TEXTURE_SIZE,
    TEXTURE_SIZE,
    THREE.RedFormat
  )
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

/** Pink gas that rolls over the ground and hides the feet of everything. */
export function createMist(): THREE.Group {
  const clouds = createClouds()
  const geometry = new THREE.PlaneGeometry(ARENA.HALF_X * 2, ARENA.HALF_Z * 2)
  const mist = new THREE.Group()
  mist.name = 'Mist'
  LAYERS.forEach(({ y, strength }, i) => {
    const material = new THREE.ShaderMaterial({
      fog: true,
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        clouds: { value: clouds },
        color: { value: new THREE.Color(MIST_COLOR) },
        strength: { value: strength },
        // ponytail: each layer starts at another part of the texture
        shift: { value: i * 0.37 },
        time: { value: 0 }
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false
    })
    const layer = new THREE.Mesh(geometry, material)
    layer.rotation.x = -Math.PI / 2
    layer.position.y = y
    // ponytail: after the sprites, which write depth, and before the health bars
    layer.renderOrder = 0.5 + i * 0.1
    layer.onBeforeRender = () => {
      material.uniforms.time.value = performance.now() / 1000
    }
    mist.add(layer)
  })
  return mist
}
