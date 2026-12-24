import {
  addComponent,
  addEntity,
  Not,
  query,
  removeComponent,
  World
} from 'bitecs'

import { Active } from '../../shared/components/Active'
import { Glow } from '../../shared/components/Glow'
import { Inactive } from '../../shared/components/Inactive'
import { Position } from '../../shared/components/Position'
import { Renderable } from '../../shared/components/Renderable'
import { Sprite } from '../../shared/components/Sprite'
import { Orb } from '../components/Orb'
import { ORB } from '../definitions/orb'

const ORB_COMPONENTS = [
  Active,
  Glow,
  Orb,
  Position,
  Renderable,
  Sprite
] as const

const addOrbComponents = (world: World, eid: number) => {
  ORB_COMPONENTS.forEach((component) => {
    addComponent(world, eid, component)
  })
}

const initOrb = (world: World, eid: number) => {
  Active.isActive[eid] = 0
  Glow.intensity[eid] = 0
  Orb.isOrb[eid] = 1
  Renderable.isRenderable[eid] = 1
  Sprite.texture[eid] = ORB.TEXTURE
  Sprite.columns[eid] = ORB.COLUMNS
  Sprite.rows[eid] = ORB.ROWS
  Sprite.width[eid] = ORB.WIDTH
  Sprite.height[eid] = ORB.HEIGHT
  addComponent(world, eid, Inactive)
}

const setOrbXp = (eid: number, xpValue: number) => {
  Orb.xpValue[eid] = xpValue
  Glow.intensity[eid] = Math.min(255, ORB.GLOW_BASE + xpValue * ORB.GLOW_PER_XP)
}

/** Adds the XP to the orb on the ground closest to the kill. */
const mergeIntoNearest = (
  world: World,
  x: number,
  z: number,
  xpValue: number
): number => {
  const distSq = (eid: number) =>
    (Position.x[eid] - x) ** 2 + (Position.z[eid] - z) ** 2
  const orbs = [...query(world, [Orb, Not(Inactive)])]
  if (orbs.length === 0) return -1
  const nearest = orbs.reduce((a, b) => (distSq(b) < distSq(a) ? b : a))
  setOrbXp(nearest, Orb.xpValue[nearest] + xpValue)
  return nearest
}

export function createOrbPool(world: World, size: number) {
  const freeList: number[] = []

  Array.from({ length: size }, () => {
    const eid = addEntity(world)
    addOrbComponents(world, eid)
    initOrb(world, eid)
    freeList.push(eid)
  })

  const release = (eid: number) => {
    Active.isActive[eid] = 0
    addComponent(world, eid, Inactive)
    freeList.push(eid)
  }

  return {
    acquire(x: number, z: number, xpValue: number): number {
      const eid = freeList.pop()
      // ponytail: an endless horde can drop more orbs than the pool holds
      if (eid === undefined) return mergeIntoNearest(world, x, z, xpValue)

      Active.isActive[eid] = 1
      removeComponent(world, eid, Inactive)
      setOrbXp(eid, xpValue)
      Position.x[eid] = x
      Position.y[eid] = ORB.HOVER_Y
      Position.z[eid] = z
      return eid
    },

    release,

    /** Release every active orb (called on run restart). */
    releaseAll() {
      const active = query(world, [Orb, Not(Inactive)]) as readonly number[]

      // eslint-disable-next-line functional/no-let
      for (let i = 0; i < active.length; i++) {
        release(active[i])
      }
    }
  }
}
