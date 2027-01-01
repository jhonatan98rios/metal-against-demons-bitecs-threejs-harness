import { Not, query, type World } from 'bitecs'
import * as THREE from 'three'

import { Animation } from '../core/shared/components/Animation'
import { Inactive } from '../core/shared/components/Inactive'
import { Position } from '../core/shared/components/Position'
import { Sprite } from '../core/shared/components/Sprite'
import { Aura } from '../core/skills/components/Aura'

/** Just under the fake shadows of the player and the enemies. */
const AURA_Y = 1.2

function loadSheet(path: string, columns: number): THREE.Texture {
  const texture = new THREE.TextureLoader().load(path)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.repeat.set(1 / columns, 1)
  return texture
}

function createAuraMesh() {
  // a plane of side 2, so the scale of the mesh is the radius
  const geometry = new THREE.PlaneGeometry(2, 2)
  geometry.rotateX(-Math.PI / 2)
  // ponytail: no alphaTest, unlike the sprites — the sheets are see-through
  const material = new THREE.MeshBasicMaterial({
    transparent: true,
    depthWrite: false
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.y = AURA_Y
  mesh.renderOrder = -2
  mesh.visible = false
  return mesh
}

/** Draws the aura flat on the ground. Only the player has one, so one mesh. */
export function createAuraRender(world: World, scene: THREE.Scene) {
  const mesh = createAuraMesh()
  const sheets = new Map<string, THREE.Texture>()
  scene.add(mesh)

  const getSheet = (eid: number) => {
    const path = Sprite.texture[eid]
    const sheet = sheets.get(path) ?? loadSheet(path, Sprite.columns[eid])
    sheets.set(path, sheet)
    return sheet
  }

  return () => {
    const [eid] = query(world, [Aura, Position, Not(Inactive)])
    mesh.visible = eid !== undefined
    if (eid === undefined) return

    const sheet = getSheet(eid)
    if (mesh.material.map !== sheet) {
      mesh.material.map = sheet
      mesh.material.needsUpdate = true
    }
    sheet.offset.x = Animation.currentFrame[eid] / Sprite.columns[eid]
    mesh.position.x = Position.x[eid]
    mesh.position.z = Position.z[eid]
    mesh.scale.setScalar(Aura.radius[eid])
  }
}
