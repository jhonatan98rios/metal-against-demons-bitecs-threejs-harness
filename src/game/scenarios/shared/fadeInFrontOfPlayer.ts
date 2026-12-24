import type * as THREE from 'three'

/**
 * Opens a hole in whatever stands between the top-down camera and the player,
 * and hides what is right in front of the camera.
 */
export function fadeInFrontOfPlayer<T extends THREE.Material>(material: T): T {
  material.onBeforeCompile = (shader) => {
    // ponytail: the top-down camera keeps the player at a fixed place of the
    // screen, 92 units away. Change these numbers with TOPDOWN_OFFSET. The
    // first-person camera is low, and there nothing fades
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>',
      `#include <clipping_planes_fragment>
      if (cameraPosition.y > 14.0) {
        float depth = vViewPosition.z;
        vec2 fromPlayer = -vViewPosition.xy / depth - vec2(0.0, 0.16);
        float hole = smoothstep(0.17, 0.085, length(fromPlayer));
        hole *= smoothstep(89.0, 80.0, depth);
        float gone = max(hole * 0.9, smoothstep(49.0, 31.0, depth));
        float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        if (grain < gone) discard;
      }`
    )
  }
  return material
}
