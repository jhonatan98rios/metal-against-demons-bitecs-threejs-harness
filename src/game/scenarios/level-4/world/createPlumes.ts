import * as THREE from 'three'

import { createClouds } from '../../shared/createMist'
import type { Placement } from '../../shared/scatter'

const GROUND_Y = -1
const PLUME_COLOR = 0x9aa838

// ponytail: a sheet that turns around its own height to look at the camera
const VERTEX_SHADER = /* glsl */ `
#include <fog_pars_vertex>
varying vec2 vUv;
varying float vSeed;

void main() {
  vUv = uv;
  vec4 foot = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float size = length(instanceMatrix[0].xyz);
  vSeed = fract(foot.x * 0.137 + foot.z * 0.071);
  vec2 toCamera = normalize(cameraPosition.xz - foot.xz);
  vec3 right = vec3(toCamera.y, 0.0, -toCamera.x);
  vec3 place = foot.xyz;
  place += right * position.x * size * 20.0 * (0.75 + 0.6 * uv.y);
  place.x += uv.y * uv.y * 9.0 * size;
  place.y += 1.5 + uv.y * 25.0 * size;
  vec4 mvPosition = viewMatrix * vec4(place, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`

const FRAGMENT_SHADER = /* glsl */ `
#include <fog_pars_fragment>
uniform sampler2D clouds;
uniform vec3 color;
uniform float time;
varying vec2 vUv;
varying float vSeed;

void main() {
  vec2 at = vUv * vec2(0.22, 0.3) + vSeed;
  float wide = texture2D(clouds, at - time * vec2(0.004, 0.035)).r;
  float fine = texture2D(clouds, at * 2.1 - time * vec2(-0.006, 0.06)).r;
  float gas = smoothstep(0.34, 0.74, wide * 0.6 + fine * 0.4);
  float side = pow(sin(vUv.x * 3.14159), 1.5);
  float rise = pow(1.0 - vUv.y, 1.2) * min(1.0, vUv.y * 7.0);
  gl_FragColor = vec4(color, gas * side * rise * 0.8);
  #include <fog_fragment>
}
`

/** Gas that rises from each acid pool. */
export function createPlumes(pools: Placement[]): THREE.InstancedMesh {
  const material = new THREE.ShaderMaterial({
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      clouds: { value: createClouds() },
      color: { value: new THREE.Color(PLUME_COLOR) },
      time: { value: 0 }
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false
  })
  const plumes = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    material,
    pools.length
  )
  const matrix = new THREE.Matrix4()
  pools.forEach(({ x, z, scale }, i) => {
    matrix.makeScale(scale, scale, scale).setPosition(x, GROUND_Y, z)
    plumes.setMatrixAt(i, matrix)
  })
  plumes.name = 'Plumes'
  // ponytail: the shader moves the sheets, so the box of the mesh is not true
  plumes.frustumCulled = false
  // ponytail: after the mist and before the health bars
  plumes.renderOrder = 0.8
  plumes.onBeforeRender = () => {
    material.uniforms.time.value = performance.now() / 1000
  }
  return plumes
}
