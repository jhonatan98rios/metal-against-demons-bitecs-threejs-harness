import type * as THREE from 'three'

import { WALL_Z } from '../../shared/rockSurface'

/**
 * Gives everything inside a tunnel the haze of its mouth. With its own distance,
 * the dark end would get more haze than the wall and look like a bright disc.
 */
export function withMouthHaze<T extends THREE.Material>(material: T): T {
  material.onBeforeCompile = (shader) => {
    // ponytail: tunnel meshes have no transform, so position is in world space
    shader.vertexShader = shader.vertexShader.replace(
      '#include <fog_vertex>',
      `#ifdef USE_FOG
        vec3 mouth = vec3(position.xy, sign(position.z) * ${WALL_Z.toFixed(1)});
        vFogDepth = -(viewMatrix * vec4(mouth, 1.0)).z;
      #endif`
    )
  }
  return material
}
