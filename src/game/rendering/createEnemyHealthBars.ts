import * as THREE from 'three'

import { Boss } from '../core/enemies/components/Boss'
import { Health } from '../core/shared/components/Health'
import { Position } from '../core/shared/components/Position'
import { Sprite } from '../core/shared/components/Sprite'
import {
  type Facing,
  INSTANCE_CAPACITY,
  uploadInstances,
  writeBillboard
} from './instancing'

export const BAR_W = 2
export const BAR_H = 0.2
export const BAR_Y = 3.5
// ponytail: the feet of a boss are 4 below its position, so this is just above
// the top of its frame
const BOSS_BAR_GAP = -3.5
const BOSS_BAR_SCALE = 5

/** Green, yellow or red, by how much health is left. */
export const setHealthColor = (color: THREE.Color, ratio: number) =>
  color.setHSL(ratio > 0.5 ? 0.33 : ratio > 0.25 ? 0.15 : 0, 1, 0.5)

const createBarMesh = (color: number, renderOrder: number) => {
  const mesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(BAR_W, BAR_H),
    new THREE.MeshBasicMaterial({
      color,
      depthTest: false,
      depthWrite: false,
      transparent: true
    }),
    INSTANCE_CAPACITY
  )
  mesh.count = 0
  mesh.frustumCulled = false
  mesh.renderOrder = renderOrder
  return mesh
}

// ponytail: two draw calls for the whole horde — one mesh per hurt enemy made
// the scene slower with every enemy ever hit
export function createEnemyHealthBars(scene: THREE.Scene) {
  const back = createBarMesh(0x333333, 1)
  const fill = createBarMesh(0xffffff, 2)
  const color = new THREE.Color()
  // ponytail: creates the color buffer now, so the shader compiles with it
  fill.setColorAt(0, color)
  scene.add(back, fill)

  const position = { x: 0, y: 0, z: 0 }
  const counter = { value: 0 }

  return {
    /** Adds the bar of one enemy. Enemies at full health have none. */
    add(eid: number, facing: Facing) {
      const current = Health.current[eid]
      const max = Health.max[eid]
      if (current >= max || counter.value >= INSTANCE_CAPACITY) return

      const index = counter.value++
      const ratio = Math.max(0, current / max)
      const isBoss = Boss.isBoss[eid] === 1
      const scale = isBoss ? BOSS_BAR_SCALE : 1
      position.x = Position.x[eid]
      position.y =
        Position.y[eid] + (isBoss ? Sprite.height[eid] + BOSS_BAR_GAP : BAR_Y)
      position.z = Position.z[eid]
      writeBillboard(back, index, position, facing, scale)

      // ponytail: shrink toward the left edge of the bar
      const offset = (BAR_W * scale * (ratio - 1)) / 2
      position.x += facing.cos * offset
      position.z -= facing.sin * offset
      writeBillboard(fill, index, position, facing, ratio * scale)
      fill.setColorAt(index, setHealthColor(color, ratio))
    },

    /** Sends the bars of this frame and starts over for the next one. */
    flush() {
      back.count = fill.count = counter.value
      uploadInstances(back.instanceMatrix, counter.value)
      uploadInstances(fill.instanceMatrix, counter.value)
      if (fill.instanceColor) uploadInstances(fill.instanceColor, counter.value)
      counter.value = 0
    }
  }
}
