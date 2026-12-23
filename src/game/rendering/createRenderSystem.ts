import { query, World } from 'bitecs'
import * as THREE from 'three'

import { Active } from '../core/shared/components/Active'
import { Billboard } from '../core/shared/components/Billboard'
import { Position } from '../core/shared/components/Position'
import { Renderable } from '../core/shared/components/Renderable'
import { Animation } from '../core/shared/components/Animation'
import { AnimationRow } from '../core/shared/components/AnimationRow'
import { Sprite } from '../core/shared/components/Sprite'
import { Health } from '../core/shared/components/Health'
import { HitEffect } from '../core/shared/components/HitEffect'
import { DamagePopup } from '../core/shared/components/DamagePopup'
import { Enemy } from '../core/enemies/components/Enemy'
import { Projectile } from '../core/projectiles/components/Projectile'
import { Orb } from '../core/orbs/components/Orb'
import { ORB } from '../core/orbs/definitions/orb'

import { createSpriteRender, applySpriteGlow } from './createSpriteRender'
import {
  createDamagePopupSprite,
  ENEMY_POPUP_COLOR,
  PLAYER_POPUP_COLOR,
  updateDamagePopup,
  updateWorldDamagePopup
} from './createDamagePopup'
import {
  applyGlow,
  createEnemyIM,
  EnemyIMConfig,
  EnemyInstancedMesh
} from './createEnemyInstancedMesh'
import { APPARITION } from '../core/enemies/definitions/apparition'
import { CRAWLER } from '../core/enemies/definitions/crawler'

const renderObjects = new Map<
  number,
  THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>
>()

// -- non-enemy mesh management (player, projectiles) -----------------------

const getOrCreateRenderObject = (eid: number, scene: THREE.Scene) => {
  const existingObject = renderObjects.get(eid)
  if (existingObject) return existingObject

  const newObject = createSpriteRender(eid)
  if (Projectile.isProjectile[eid] === 0) {
    newObject.add(createFakeShadow(Sprite.width[eid], Sprite.height[eid]))
  }
  renderObjects.set(eid, newObject)
  scene.add(newObject)
  return newObject
}

const createFakeShadow = (width: number, height: number) => {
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
  const shadow = new THREE.Mesh(geometry, material)
  shadow.scale.set(
    Math.max(0.55, width * 0.32),
    Math.max(0.25, height * 0.08),
    1
  )
  shadow.position.y = -height / 2 + 0.3
  shadow.renderOrder = -1
  return shadow
}

const updateSpriteFrame = (eid: number, object: THREE.Mesh) => {
  const columns = Sprite.columns[eid]
  const rows = Sprite.rows[eid]
  const currentFrame = Animation.currentFrame[eid]
  const animationRow =
    AnimationRow.row[eid] ?? Math.floor(currentFrame / columns)

  const frameX = currentFrame % columns
  const frameY = animationRow

  const mat = object.material as THREE.MeshStandardMaterial
  mat.map?.offset.set(frameX / columns, 1 - (frameY + 1) / rows)
}

const syncPosition = (eid: number, object: THREE.Mesh) => {
  object.position.set(Position.x[eid], Position.y[eid], Position.z[eid])
}

// cylindrical billboard on Y, same math as updateEnemyInstance
const syncBillboardRotation = (
  eid: number,
  object: THREE.Mesh,
  cam: { x: number; z: number }
) => {
  if (Billboard.isBillboard[eid] === 0) return
  _rot.setFromAxisAngle(
    _up,
    Math.atan2(cam.x - Position.x[eid], cam.z - Position.z[eid])
  )
  object.quaternion.copy(_rot)
}

// -- health bars -----------------------------------------------------------

const BAR_W = 2
const BAR_H = 0.2
const BAR_Y = 3.5

const createHealthBar = (): { bg: THREE.Mesh; fill: THREE.Mesh } => {
  const fillGeo = new THREE.PlaneGeometry(BAR_W, BAR_H)
  const fillMat = new THREE.MeshBasicMaterial({
    color: 0x00ff00,
    depthTest: false,
    depthWrite: false,
    transparent: true
  })
  const fill = new THREE.Mesh(fillGeo, fillMat)
  fill.userData.healthBarFill = true
  fill.renderOrder = 1

  const bgGeo = new THREE.PlaneGeometry(BAR_W, BAR_H)
  const bgMat = new THREE.MeshBasicMaterial({
    color: 0x333333,
    depthTest: false,
    depthWrite: false,
    transparent: true
  })
  const bg = new THREE.Mesh(bgGeo, bgMat)
  bg.userData.healthBarBg = true
  bg.position.y = BAR_Y
  bg.add(fill)
  fill.position.z = 0.01

  return { bg, fill }
}

// -- non-enemy health bars (attached to mesh) ------------------------------

const getOrCreateHealthBar = (
  mesh: THREE.Mesh
): { bg: THREE.Mesh; fill: THREE.Mesh } => {
  const existing = mesh.children.find((c) => c.userData.healthBarBg) as
    | THREE.Mesh
    | undefined

  if (existing) {
    return { bg: existing, fill: existing.children[0] as THREE.Mesh }
  }

  const parts = createHealthBar()
  mesh.add(parts.bg)
  return parts
}

const updateHealthBar = (mesh: THREE.Mesh, eid: number) => {
  const current = Health.current[eid]
  const max = Health.max[eid]
  const visible = current < max

  const parts = getOrCreateHealthBar(mesh)
  parts.bg.visible = visible

  if (!visible) return

  const ratio = Math.max(0, current / max)
  parts.fill.scale.x = ratio
  parts.fill.position.x = (BAR_W * (ratio - 1)) / 2

  const fillMat = parts.fill.material as THREE.MeshBasicMaterial
  if (ratio > 0.5) {
    fillMat.color.setHSL(0.33, 1, 0.5)
  } else if (ratio > 0.25) {
    fillMat.color.setHSL(0.15, 1, 0.5)
  } else {
    fillMat.color.setHSL(0, 1, 0.5)
  }
}

// -- enemy health bars (standalone, not attached to instanced mesh) --------

const enemyHealthBars = new Map<number, { bg: THREE.Mesh; fill: THREE.Mesh }>()

const syncEnemyHealthBar = (
  eid: number,
  scene: THREE.Scene,
  cam: { x: number; z: number }
) => {
  const current = Health.current[eid]
  const max = Health.max[eid]

  if (current >= max) {
    const existing = enemyHealthBars.get(eid)
    if (existing) existing.bg.visible = false
    return
  }

  const bar =
    enemyHealthBars.get(eid) ??
    (() => {
      const hb = createHealthBar()
      scene.add(hb.bg)
      enemyHealthBars.set(eid, hb)
      return hb
    })()

  bar.bg.visible = true
  bar.bg.position.set(Position.x[eid], Position.y[eid] + BAR_Y, Position.z[eid])
  _rot.setFromAxisAngle(
    _up,
    Math.atan2(cam.x - Position.x[eid], cam.z - Position.z[eid])
  )
  bar.bg.quaternion.copy(_rot)

  const ratio = Math.max(0, current / max)
  bar.fill.scale.x = ratio
  bar.fill.position.x = (BAR_W * (ratio - 1)) / 2

  const fillMat = bar.fill.material as THREE.MeshBasicMaterial
  if (ratio > 0.5) {
    fillMat.color.setHSL(0.33, 1, 0.5)
  } else if (ratio > 0.25) {
    fillMat.color.setHSL(0.15, 1, 0.5)
  } else {
    fillMat.color.setHSL(0, 1, 0.5)
  }
}

// -- enemy damage popups (scene sprites, follow enemy position) ------------

const enemyPopups = new Map<number, THREE.Sprite>()

const syncEnemyPopup = (eid: number, scene: THREE.Scene, delta: number) => {
  if (DamagePopup.timer[eid] <= 0) {
    const existing = enemyPopups.get(eid)
    if (existing) existing.visible = false
    return
  }

  const sprite =
    enemyPopups.get(eid) ??
    (() => {
      const s = createDamagePopupSprite(ENEMY_POPUP_COLOR)
      scene.add(s)
      enemyPopups.set(eid, s)
      return s
    })()

  updateWorldDamagePopup(sprite, eid, delta)
}

// -- non-enemy hit flash ---------------------------------------------------

const applyHitFlash = (
  object: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>,
  eid: number,
  delta: number
) => {
  const hitTimer = HitEffect.timer[eid]
  const mat = object.material

  if (hitTimer > 0) {
    mat.emissive.set(0xff0000)
    mat.emissiveIntensity = hitTimer / 0.15
    HitEffect.timer[eid] = Math.max(0, hitTimer - delta)
    return
  }

  if (mat.emissiveIntensity > 0) {
    mat.emissive.set(0x000000)
    mat.emissiveIntensity = 0
  }
}

// -- per-frame helpers (reuse allocations) ---------------------------------

const _pos = new THREE.Vector3()
const _rot = new THREE.Quaternion()
const _scl = new THREE.Vector3(1, 1, 1)
const _mat = new THREE.Matrix4()
const _up = new THREE.Vector3(0, 1, 0)

// -- enemy instanced mesh routing ------------------------------------------

interface EnemyIMSlot {
  im: EnemyInstancedMesh
  counter: number
}

// ponytail: per-texture sprite Y offset — crawler frame is centered, needs to sit lower
const SPRITE_Y_OFFSET: Record<string, number> = {
  [APPARITION.TEXTURE]: APPARITION.Y_OFFSET,
  [CRAWLER.TEXTURE]: CRAWLER.Y_OFFSET,
  [ORB.TEXTURE]: ORB.Y_OFFSET
}

function updateShadowMatrix(
  im: EnemyInstancedMesh,
  index: number,
  eid: number,
  yOffset: number
) {
  _pos.y = Position.y[eid] + yOffset - Sprite.height[eid] / 2 + 0.3
  _scl.set(Math.max(0.55, Sprite.width[eid] * 0.32), 0.28, 1)
  _mat.compose(_pos, new THREE.Quaternion(), _scl)
  im.shadow.setMatrixAt(index, _mat)
}

function updateEnemyInstance(
  eid: number,
  index: number,
  im: EnemyInstancedMesh,
  cam: { x: number; z: number },
  delta: number
) {
  const columns = Sprite.columns[eid]
  const rows = Sprite.rows[eid]
  const frame = Animation.currentFrame[eid]
  const row = AnimationRow.row[eid] ?? 0
  im.uvBuffer[index * 2] = (frame % columns) / columns
  im.uvBuffer[index * 2 + 1] = 1 - (row + 1) / rows

  const hitTimer = HitEffect.timer[eid]
  if (hitTimer > 0) {
    HitEffect.timer[eid] = Math.max(0, hitTimer - delta)
    const flash = hitTimer / 0.15
    im.colorBuffer[index * 3] = 1
    im.colorBuffer[index * 3 + 1] = 1 - flash
    im.colorBuffer[index * 3 + 2] = 1 - flash
  } else {
    im.colorBuffer[index * 3] = 1
    im.colorBuffer[index * 3 + 1] = 1
    im.colorBuffer[index * 3 + 2] = 1
  }

  const yOffset = SPRITE_Y_OFFSET[Sprite.texture[eid]] ?? 0
  _pos.set(Position.x[eid], Position.y[eid] + yOffset, Position.z[eid])
  _scl.set(1, 1, 1)
  _rot.setFromAxisAngle(
    _up,
    Math.atan2(cam.x - Position.x[eid], cam.z - Position.z[eid])
  )
  _mat.compose(_pos, _rot, _scl)
  im.mesh.setMatrixAt(index, _mat)

  updateShadowMatrix(im, index, eid, yOffset)
}

function finalizeEnemyIM(slot: EnemyIMSlot) {
  slot.im.mesh.count = slot.counter
  slot.im.mesh.instanceMatrix.needsUpdate = true
  slot.im.shadow.count = slot.counter
  slot.im.shadow.instanceMatrix.needsUpdate = true
  slot.im.mesh.geometry.attributes.instanceUVOffset.needsUpdate = true
  slot.im.mesh.geometry.attributes.instanceColor.needsUpdate = true
}

const findDamagePopup = (object: THREE.Mesh) =>
  object.children.find((c) => c.userData.damagePopup) as
    | THREE.Sprite
    | undefined

const getOrCreateDamagePopup = (object: THREE.Mesh): THREE.Sprite => {
  const existing = findDamagePopup(object)
  if (existing) return existing

  const sprite = createDamagePopupSprite(PLAYER_POPUP_COLOR)
  sprite.userData.damagePopup = true
  object.add(sprite)
  return sprite
}

function renderNonEnemy(
  eid: number,
  scene: THREE.Scene,
  delta: number,
  cam: { x: number; z: number }
) {
  const object = getOrCreateRenderObject(eid, scene)
  object.visible = true
  updateSpriteFrame(eid, object)
  syncPosition(eid, object)
  syncBillboardRotation(eid, object, cam)
  applyHitFlash(object, eid, delta)
  applySpriteGlow(eid, object.material)
  updateHealthBar(object, eid)
  // ponytail: an expired timer still updates once so the popup hides itself
  const popup =
    DamagePopup.timer[eid] > 0
      ? getOrCreateDamagePopup(object)
      : findDamagePopup(object)
  if (popup) updateDamagePopup(popup, eid, delta)
}

function handleInactive(eid: number) {
  if (Enemy.isEnemy[eid]) {
    const bar = enemyHealthBars.get(eid)
    if (bar) bar.bg.visible = false
    const popup = enemyPopups.get(eid)
    if (popup) popup.visible = false
    DamagePopup.timer[eid] = 0
    return
  }
  const obj = renderObjects.get(eid)
  if (obj) obj.visible = false
}

// ponytail: one InstancedMesh per texture, pre-created at system init
function createEnemyIMSlots(scene: THREE.Scene): Map<string, EnemyIMSlot> {
  const map = new Map<string, EnemyIMSlot>()

  type SpriteDef = {
    TEXTURE: string
    COLUMNS: number
    ROWS: number
    WIDTH: number
    HEIGHT: number
  }

  const makeSlot = (def: SpriteDef, material?: EnemyIMConfig['material']) => {
    map.set(def.TEXTURE, {
      im: createEnemyIM(scene, {
        texturePath: def.TEXTURE,
        columns: def.COLUMNS,
        rows: def.ROWS,
        width: def.WIDTH,
        height: def.HEIGHT,
        material
      }),
      counter: 0
    })
  }

  makeSlot(APPARITION)
  makeSlot(CRAWLER)
  makeSlot(ORB, {
    // ponytail: additive glow — a magic XP sphere, not a flat sprite
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })

  return map
}

export const createRenderSystem = (
  world: World,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera
) => {
  // ponytail: these caches hold objects of the previous scene after a remount
  renderObjects.clear()
  enemyHealthBars.clear()
  enemyPopups.clear()
  const enemyIMByTexture = createEnemyIMSlots(scene)

  return (delta: number) => {
    const entities = query(world, [Active, Position, Renderable])
    const cam = { x: camera.position.x, z: camera.position.z }

    enemyIMByTexture.forEach((s) => {
      s.counter = 0
    })

    for (const eid of entities) {
      if (Active.isActive[eid] === 0) {
        handleInactive(eid)
        continue
      }

      if (Enemy.isEnemy[eid] === 1) {
        const slot = enemyIMByTexture.get(Sprite.texture[eid])!
        updateEnemyInstance(eid, slot.counter, slot.im, cam, delta)
        syncEnemyHealthBar(eid, scene, cam)
        syncEnemyPopup(eid, scene, delta)
        slot.counter++
      } else if (Orb.isOrb[eid] === 1) {
        // ponytail: cap at instanced capacity instead of throwing on overflow
        const slot = enemyIMByTexture.get(Sprite.texture[eid])
        if (slot && slot.counter * 2 < slot.im.uvBuffer.length) {
          updateEnemyInstance(eid, slot.counter, slot.im, cam, delta)
          applyGlow(eid, slot.counter, slot.im)
          slot.counter++
        }
      } else {
        renderNonEnemy(eid, scene, delta, cam)
      }
    }

    enemyIMByTexture.forEach((slot) => finalizeEnemyIM(slot))
  }
}
