import { addComponent, addEntity, World } from 'bitecs'

import { Active } from '../shared/components/Active'
import { Animation } from '../shared/components/Animation'
import { Billboard } from '../shared/components/Billboard'
import { Glow } from '../shared/components/Glow'
import { Inactive } from '../shared/components/Inactive'
import { Position } from '../shared/components/Position'
import { Renderable } from '../shared/components/Renderable'
import { Sprite } from '../shared/components/Sprite'
import { TTL } from '../shared/components/TTL'
import { Velocity } from '../shared/components/Velocity'
import { EnemyProjectile } from './components/EnemyProjectile'
import type { EnemyProjectileDef } from './definitions/types'

const COMPONENTS = [
  Active,
  Animation,
  Billboard,
  EnemyProjectile,
  Glow,
  Inactive,
  Position,
  Renderable,
  Sprite,
  TTL,
  Velocity
] as const

/** Creates a shot that waits in the pool. */
export function createEnemyProjectile(
  world: World,
  def: EnemyProjectileDef
): number {
  const eid = addEntity(world)
  COMPONENTS.forEach((component) => addComponent(world, eid, component))

  EnemyProjectile.isEnemyProjectile[eid] = 1
  Active.isActive[eid] = 0
  Renderable.isRenderable[eid] = 1
  Billboard.isBillboard[eid] = 1
  Glow.intensity[eid] = def.GLOW
  Sprite.texture[eid] = def.TEXTURE
  Sprite.columns[eid] = def.COLUMNS
  Sprite.rows[eid] = def.ROWS
  Sprite.width[eid] = def.WIDTH
  Sprite.height[eid] = def.HEIGHT
  Animation.fps[eid] = def.ANIM_FPS
  Animation.startFrame[eid] = 0
  Animation.endFrame[eid] = def.COLUMNS - 1
  return eid
}
