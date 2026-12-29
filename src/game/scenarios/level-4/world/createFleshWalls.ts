import * as THREE from 'three'

import { createWallsOf } from '../../shared/createClosedWalls'
import {
  createRockMaterial,
  TEXTURE_SIZE,
  type WallSurface
} from '../../shared/rockMesh'
import { pointBehind, valueNoise } from '../../shared/rockSurface'

/** Width of one fold of the wall. */
const FOLD_WIDTH = 30
const FOLD_DEPTH = 21
/** Height where the folds reach their full depth. The foot is almost straight. */
const FULL_FOLD_Y = 28
/** Narrower than in rock, or the dark lines between the folds get lost. */
const COLUMN_WIDTH = 3.5
/** Wall covered by one repeat of the flesh, stretched upwards like muscle. */
const FLESH_WIDTH = 75
const FLESH_HEIGHT = 190

/** Thick upright folds that wind a little, crossed by rings of muscle. */
const fleshSurface: WallSurface = (side, along, y) => {
  // ponytail: the sine moves the folds sideways, so no two walls look combed
  const winding =
    along / FOLD_WIDTH +
    valueNoise(along / 70 + 50, y / 60) * 1.8 +
    0.18 * Math.sin(y / 17)
  const fold = Math.abs(Math.sin(winding * Math.PI)) ** 0.55
  const ring = Math.sin(y / 5.5 + valueNoise(along / 40, 3) * 4)
  const depth = 1 + FOLD_DEPTH * Math.min(1, Math.max(0, y / FULL_FOLD_Y))
  return {
    point: pointBehind(
      side,
      along,
      y,
      (1.12 - fold + 0.12 * ring * fold) * depth
    ),
    uv: [
      (along * TEXTURE_SIZE) / FLESH_WIDTH,
      (y * TEXTURE_SIZE) / FLESH_HEIGHT
    ],
    light: 0.12 + 1.25 * fold ** 1.6 * (1 - 0.11 * Math.max(0, ring))
  }
}

/** Makes the folds swell and sink slowly, as if the stomach worked. */
function pulse<T extends THREE.Material>(material: T): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = {
      get value() {
        return performance.now() / 1000
      }
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float time;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float wave = sin(time * 1.1 - position.y * 0.05 + (position.x + position.z) * 0.025);
        transformed += normal * wave * 1.6 * smoothstep(6.0, 40.0, position.y);`
      )
  }
  return material
}

export const createFleshWalls = (): THREE.Group =>
  createWallsOf({
    material: pulse(
      createRockMaterial('/world/flesh.jpg', '/world/flesh-normal.jpg')
    ),
    surface: fleshSurface,
    columnWidth: COLUMN_WIDTH
  })
