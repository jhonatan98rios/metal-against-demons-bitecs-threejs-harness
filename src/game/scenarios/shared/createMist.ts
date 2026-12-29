import * as THREE from 'three'

import { ARENA } from '../../core/scenarios/definitions'
import { hash } from './rockSurface'
import type { Placement } from './scatter'

/** World units covered by one repeat of the cloud texture. */
const CLOUD_SIZE = 150
const TEXTURE_SIZE = 128
/** Units of the arena covered by one pixel of the map of sources. */
const SOURCE_PIXEL = 5

/** Places where the gas comes from. It is thicker there, with another color. */
interface MistSources {
  places: Placement[]
  color: number
  strength: number
  /** How far the gas goes from a place of scale 1. */
  reach: number
  /** Radius around a place of scale 1 that stays almost clear. */
  clear: number
}

interface MistLook {
  color: number
  /** Height and strength of each layer. Few, because each one covers the screen. */
  layers: { y: number; strength: number }[]
  sources?: MistSources
}

const VERTEX_SHADER = /* glsl */ `
#include <fog_pars_vertex>
uniform float shift;
varying vec2 vCloud;
varying vec2 vPlace;

void main() {
  vPlace = uv;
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
#ifdef HAS_SOURCES
uniform sampler2D sources;
uniform vec3 sourceColor;
uniform float sourceStrength;
varying vec2 vPlace;
#endif

void main() {
  float wide = texture2D(clouds, vCloud + time * vec2(0.012, 0.005)).r;
  float fine = texture2D(clouds, vCloud * 2.3 - time * vec2(0.009, 0.014)).r;
  float gas = smoothstep(0.46, 0.8, wide * 0.65 + fine * 0.35);
  #ifdef HAS_SOURCES
  float near = texture2D(sources, vPlace).r;
  gl_FragColor = vec4(
    mix(color, sourceColor, smoothstep(0.05, 0.6, near)),
    gas * min(1.0, strength + near * sourceStrength)
  );
  #else
  gl_FragColor = vec4(color, gas * strength);
  #endif
  #include <fog_fragment>
}
`

/** Soft noise that repeats without a seam. */
export function createClouds(): THREE.DataTexture {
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

/** Map of the arena, bright where the gas comes from. */
function createSourceMap({
  places,
  reach,
  clear
}: MistSources): THREE.DataTexture {
  const width = Math.ceil((ARENA.HALF_X * 2) / SOURCE_PIXEL)
  const height = Math.ceil((ARENA.HALF_Z * 2) / SOURCE_PIXEL)
  const pixels = Uint8Array.from({ length: width * height }, (_, i) => {
    const x = ((i % width) + 0.5) * SOURCE_PIXEL - ARENA.HALF_X
    // ponytail: the first row of the texture is the south side of the arena
    const z = ARENA.HALF_Z - (Math.floor(i / width) + 0.5) * SOURCE_PIXEL
    const amounts = places.map((place) => {
      const far = Math.hypot(x - place.x, z - place.z) / place.scale
      return Math.exp(-((far / reach) ** 2)) * Math.min(1, 0.3 + far / clear)
    })
    return Math.max(...amounts) * 255
  })
  const texture = new THREE.DataTexture(pixels, width, height, THREE.RedFormat)
  // ponytail: rows of one byte per pixel are not a multiple of four
  texture.unpackAlignment = 1
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearFilter
  texture.needsUpdate = true
  return texture
}

const sourceUniforms = (sources: MistSources) => ({
  sources: { value: createSourceMap(sources) },
  sourceColor: { value: new THREE.Color(sources.color) },
  sourceStrength: { value: sources.strength }
})

/** Gas that rolls over the ground and hides the feet of everything. */
export function createMist({ color, layers, sources }: MistLook): THREE.Group {
  const clouds = createClouds()
  const extra = sources ? sourceUniforms(sources) : {}
  const geometry = new THREE.PlaneGeometry(ARENA.HALF_X * 2, ARENA.HALF_Z * 2)
  const mist = new THREE.Group()
  mist.name = 'Mist'
  layers.forEach(({ y, strength }, i) => {
    const material = new THREE.ShaderMaterial({
      fog: true,
      defines: sources ? { HAS_SOURCES: 1 } : {},
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        clouds: { value: clouds },
        color: { value: new THREE.Color(color) },
        strength: { value: strength },
        // ponytail: each layer starts at another part of the texture
        shift: { value: i * 0.37 },
        time: { value: 0 },
        ...extra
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
