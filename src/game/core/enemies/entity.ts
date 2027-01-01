import { addComponent, addEntity, World } from 'bitecs'

import { Boss } from './components/Boss'
import { Enemy } from './components/Enemy'

import { Health } from '../shared/components/Health'
import { Position } from '../shared/components/Position'
import { Velocity } from '../shared/components/Velocity'
import { Renderable } from '../shared/components/Renderable'
import { Sprite } from '../shared/components/Sprite'
import { Animation } from '../shared/components/Animation'
import { AnimationRow } from '../shared/components/AnimationRow'
import { Boids, BOIDS_DEFAULTS } from '../shared/components/Boids'
import { Billboard } from '../shared/components/Billboard'

import { APPARITION } from './definitions/apparition'
import { CRAWLER } from './definitions/crawler'
import type { BossDef, EnemyDef } from './definitions/types'

const ENEMY_COMPONENTS = [
  Enemy,
  Health,
  Position,
  Velocity,
  Renderable,
  Sprite,
  Animation,
  AnimationRow,
  Boids,
  Billboard
] as const

const addEnemyComponents = (world: World, eid: number) => {
  ENEMY_COMPONENTS.forEach((component) => {
    addComponent(world, eid, component)
  })
}

const setupStats = (eid: number, def: EnemyDef) => {
  Enemy.isEnemy[eid] = 1
  Enemy.xpValue[eid] = def.XP_VALUE
  Enemy.damage[eid] = def.DAMAGE
  Enemy.leftRow[eid] = def.LEFT_ROW
  Enemy.extraRadius[eid] = def.EXTRA_RADIUS ?? 0
  Enemy.shoots[eid] = def.PROJECTILE ? 1 : 0
  Health.current[eid] = def.HEALTH
  Health.max[eid] = def.MAX_HEALTH
}

const setupMotion = (eid: number, x: number, z: number) => {
  Position.x[eid] = x
  Position.y[eid] = 5
  Position.z[eid] = z
  Velocity.x[eid] = 0
  Velocity.z[eid] = 0
}

const setupSprite = (eid: number, def: EnemyDef) => {
  Renderable.isRenderable[eid] = 1
  Billboard.isBillboard[eid] = 1
  Sprite.texture[eid] = def.TEXTURE
  Sprite.columns[eid] = def.COLUMNS
  Sprite.rows[eid] = def.ROWS
  Sprite.width[eid] = def.WIDTH
  Sprite.height[eid] = def.HEIGHT
}

const setupAnimation = (eid: number, def: EnemyDef, facingLeft: boolean) => {
  Animation.currentFrame[eid] = 0
  Animation.elapsed[eid] = 0
  Animation.fps[eid] = def.ANIM_FPS
  Animation.startFrame[eid] = def.START_FRAME
  Animation.endFrame[eid] = def.END_FRAME
  AnimationRow.row[eid] = facingLeft ? def.LEFT_ROW : 1 - def.LEFT_ROW
}

const setupBoids = (eid: number, def: EnemyDef) => {
  Boids.maxSpeed[eid] = BOIDS_DEFAULTS.MAX_SPEED * def.SPEED
  Boids.perceptionRadius[eid] = BOIDS_DEFAULTS.PERCEPTION_RADIUS
  Boids.separationRadius[eid] = BOIDS_DEFAULTS.SEPARATION_RADIUS
  Boids.separationWeight[eid] = BOIDS_DEFAULTS.SEPARATION_WEIGHT
  Boids.alignmentWeight[eid] = BOIDS_DEFAULTS.ALIGNMENT_WEIGHT
  Boids.cohesionWeight[eid] = BOIDS_DEFAULTS.COHESION_WEIGHT
  Boids.pursuitWeight[eid] = BOIDS_DEFAULTS.PURSUIT_WEIGHT
}

/** Turns a pooled entity into an enemy of any type. */
// ponytail: writes every field, so it keeps nothing of its last use
export const setupEnemy = (
  eid: number,
  def: EnemyDef,
  x: number,
  z: number,
  facingLeft: boolean
) => {
  setupStats(eid, def)
  setupMotion(eid, x, z)
  setupSprite(eid, def)
  setupAnimation(eid, def, facingLeft)
  setupBoids(eid, def)
}

export function setupApparition(
  eid: number,
  x: number,
  z: number,
  facingLeft = true
) {
  setupEnemy(eid, APPARITION, x, z, facingLeft)
}

export function createApparition(
  world: World,
  x: number,
  z: number,
  facingLeft = true
) {
  const eid = addEntity(world)
  addEnemyComponents(world, eid)
  setupApparition(eid, x, z, facingLeft)
  return eid
}

export function setupCrawler(
  eid: number,
  x: number,
  z: number,
  facingLeft = true
) {
  setupEnemy(eid, CRAWLER, x, z, facingLeft)
}

export function createCrawler(
  world: World,
  x: number,
  z: number,
  facingLeft = true
) {
  const eid = addEntity(world)
  addEnemyComponents(world, eid)
  setupCrawler(eid, x, z, facingLeft)
  return eid
}

/** Turns a pooled enemy into the boss of the phase. */
export function setupBoss(
  world: World,
  eid: number,
  def: BossDef,
  x: number,
  z: number
) {
  setupEnemy(eid, def, x, z, true)
  addComponent(world, eid, Boss)
  Boss.isBoss[eid] = 1
  // ponytail: ignores the horde and always walks at full speed
  Boids.separationWeight[eid] = 0
  Boids.alignmentWeight[eid] = 0
  Boids.cohesionWeight[eid] = 0
  Boids.pursuitWeight[eid] = Boids.maxSpeed[eid]
}
