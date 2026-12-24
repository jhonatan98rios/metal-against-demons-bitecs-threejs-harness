import * as THREE from 'three'

import { Glow } from '../core/shared/components/Glow'
import { INSTANCE_CAPACITY } from './instancing'

// ponytail: single InstancedMesh per texture — N textures → N draw calls
// per-instance: matrix (position + billboard rotation), UV offset (sprite frame), color (hit flash)

const VERTEX_SHADER = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
uniform vec2 spritesheetSize;
attribute vec2 instanceUVOffset;
attribute vec3 instanceColor;

varying vec2 vUv;
varying vec3 vColor;

void main() {
    #include <begin_vertex>
    #include <project_vertex>
    #include <fog_vertex>

    vec2 cellSize = 1.0 / spritesheetSize;
    vUv = uv * cellSize + instanceUVOffset;
    vColor = instanceColor;
}
`

const FRAGMENT_SHADER = /* glsl */ `
#include <fog_pars_fragment>
uniform sampler2D map;
uniform vec3 tint;

varying vec2 vUv;
varying vec3 vColor;

void main() {
    vec4 texColor = texture2D(map, vUv);
    // ponytail: low threshold keeps soft glows (orbs) while pixel art is unaffected
    if (texColor.a < 0.02) discard;
    gl_FragColor = vec4(texColor.rgb * vColor * tint, texColor.a);
    #include <fog_fragment>
}
`

function createMaterial(
  texture: THREE.Texture,
  columns: number,
  rows: number,
  options: EnemyIMConfig['material'] = {}
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    // ponytail: these values are filled by the renderer from the scene fog
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      tint: { value: new THREE.Color(options.tint ?? 0xffffff) },
      map: { value: texture },
      spritesheetSize: { value: new THREE.Vector2(columns, rows) }
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthTest: true,
    depthWrite: options.depthWrite ?? true,
    blending: options.blending ?? THREE.NormalBlending
  })
}

function initOffScreenInstances(
  mesh: THREE.InstancedMesh,
  colorBuffer: Float32Array
) {
  const offScreen = new THREE.Matrix4().compose(
    new THREE.Vector3(0, -9999, 0),
    new THREE.Quaternion(),
    new THREE.Vector3(1, 1, 1)
  )

  Array.from({ length: INSTANCE_CAPACITY }, (_, i) => {
    colorBuffer[i * 3] = 1
    colorBuffer[i * 3 + 1] = 1
    colorBuffer[i * 3 + 2] = 1
    mesh.setMatrixAt(i, offScreen)
  })

  mesh.instanceMatrix.needsUpdate = true
}

function createShadowMesh(): THREE.InstancedMesh {
  const geometry = new THREE.CircleGeometry(1, 24)
  geometry.rotateX(-Math.PI / 2)
  const material = new THREE.MeshBasicMaterial({
    color: 0x160d0b,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  })
  const shadow = new THREE.InstancedMesh(geometry, material, INSTANCE_CAPACITY)
  shadow.frustumCulled = false
  return shadow
}

export interface EnemyInstancedMesh {
  mesh: THREE.InstancedMesh
  shadow: THREE.InstancedMesh
  uvBuffer: Float32Array
  colorBuffer: Float32Array
}

export interface EnemyIMConfig {
  texturePath: string
  columns: number
  rows: number
  width: number
  height: number
  /** Optional material overrides — additive blending + no depth write gives glow. */
  material?: {
    blending?: THREE.Blending
    depthWrite?: boolean
    /** Multiplies the sprite, which no light reaches. */
    tint?: number
  }
}

// -- glow (emissive) -------------------------------------------------------
// ponytail: emissive = tint * intensity folded into the instance color, so the
// existing bloom pass spreads a halo without new materials or draw calls
const GLOW_COLOR = new THREE.Color(0.35, 0.85, 1)
const GLOW_GAIN = 1.6

export function applyGlow(eid: number, index: number, im: EnemyInstancedMesh) {
  const intensity = Glow.intensity[eid]
  if (intensity === 0) return

  const boost = 1 + (intensity / 255) * GLOW_GAIN
  im.colorBuffer[index * 3] = GLOW_COLOR.r * boost
  im.colorBuffer[index * 3 + 1] = GLOW_COLOR.g * boost
  im.colorBuffer[index * 3 + 2] = GLOW_COLOR.b * boost
}

export function createEnemyIM(
  scene: THREE.Scene,
  config: EnemyIMConfig
): EnemyInstancedMesh {
  const geometry = new THREE.PlaneGeometry(config.width, config.height)

  const texture = new THREE.TextureLoader().load(config.texturePath)
  texture.magFilter = THREE.NearestFilter
  texture.minFilter = THREE.NearestFilter
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping

  const material = createMaterial(
    texture,
    config.columns,
    config.rows,
    config.material
  )
  const mesh = new THREE.InstancedMesh(geometry, material, INSTANCE_CAPACITY)
  mesh.frustumCulled = false

  const shadow = createShadowMesh()

  const uvBuffer = new Float32Array(INSTANCE_CAPACITY * 2)
  const colorBuffer = new Float32Array(INSTANCE_CAPACITY * 3)

  mesh.geometry.setAttribute(
    'instanceUVOffset',
    new THREE.InstancedBufferAttribute(uvBuffer, 2)
  )
  mesh.geometry.setAttribute(
    'instanceColor',
    new THREE.InstancedBufferAttribute(colorBuffer, 3)
  )

  initOffScreenInstances(mesh, colorBuffer)
  initOffScreenInstances(shadow, colorBuffer)
  scene.add(mesh)
  scene.add(shadow)

  return { mesh, shadow, uvBuffer, colorBuffer }
}

// -- legacy compat ---------------------------------------------------------

export function createEnemyInstancedMesh(scene: THREE.Scene) {
  return createEnemyIM(scene, {
    texturePath: '/enemies/apparition.png',
    columns: 2,
    rows: 2,
    width: 3,
    height: 6
  })
}
