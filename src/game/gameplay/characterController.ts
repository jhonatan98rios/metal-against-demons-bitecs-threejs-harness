import * as THREE from 'three'
import { World } from 'bitecs'

import type { Obstacle } from '../core/scenarios/atmosphere'
import { Player } from '../core/player/components'
import { getRunStats, PLAYER_SPEED } from '../core/player/runStats'
import { slowFactor, tickSlow } from '../core/player/slow'
import { ARENA } from '../core/scenarios/definitions'
import { Position } from '../core/shared/components/Position'
import { Velocity } from '../core/shared/components/Velocity'
import { AnimationRow } from '../core/shared/components/AnimationRow'

type Axis = {
  x: number
  z: number
}

type ControllerInput = {
  getAxis: () => Axis
}

type AnimatedPlayerObject = THREE.Object3D & {
  updateAnimation?: (delta: number, velocity: THREE.Vector3) => void
}

type ControllerWorld = World & {
  playerEid?: number
  playerObject?: AnimatedPlayerObject
  playerFacingX?: number
  playerFacingZ?: number
}

const rotateAxis = (axis: Axis, angle: number): Axis => {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return {
    x: axis.x * cos - axis.z * sin,
    z: axis.x * sin + axis.z * cos
  }
}

const normalizeAxis = (axis: Axis): Axis => {
  const length = Math.hypot(axis.x, axis.z)

  if (length <= 1) {
    return axis
  }

  return {
    x: axis.x / length,
    z: axis.z / length
  }
}

const updateFacing = (world: ControllerWorld, axis: Axis) => {
  const hasMovement = Math.hypot(axis.x, axis.z) > 0.0001

  if (!hasMovement) {
    return
  }

  world.playerFacingX = axis.x
  world.playerFacingZ = axis.z
}

const resetToIdleRow = (playerEid: number) => {
  if (AnimationRow.row[playerEid] === 1) {
    AnimationRow.row[playerEid] = 0
  } else if (AnimationRow.row[playerEid] === 3) {
    AnimationRow.row[playerEid] = 2
  }
}

const setWalkRowFromHorizontal = (playerEid: number, axisX: number) => {
  if (axisX < -0.0001) {
    AnimationRow.row[playerEid] = 1
  } else {
    AnimationRow.row[playerEid] = 3
  }
}

const setVerticalWalkRow = (playerEid: number) => {
  const currentRow = AnimationRow.row[playerEid]

  if (currentRow === 0 || currentRow === 1) {
    AnimationRow.row[playerEid] = 1
  } else {
    AnimationRow.row[playerEid] = 3
  }
}

const setAnimationRowFromAxis = (playerEid: number, axis: Axis) => {
  const moving = Math.hypot(axis.x, axis.z) > 0.0001

  if (!moving) {
    resetToIdleRow(playerEid)
    return
  }

  if (Math.abs(axis.x) > 0.0001) {
    setWalkRowFromHorizontal(playerEid, axis.x)
  } else {
    setVerticalWalkRow(playerEid)
  }
}

const clamp = (value: number, limit: number) =>
  Math.max(-limit, Math.min(limit, value))

// ponytail: moves the player out to the edge of the circle, which makes them
// slide around the obstacle instead of stopping
const leaveObstacles = (playerEid: number, obstacles: Obstacle[]) => {
  for (const { x, z, radius } of obstacles) {
    const dx = Position.x[playerEid] - x
    const dz = Position.z[playerEid] - z
    // ponytail: runs for every obstacle on every frame, and Math.hypot allocates
    const distSq = dx * dx + dz * dz
    if (distSq >= radius * radius || distSq === 0) continue
    const distance = Math.sqrt(distSq)
    Position.x[playerEid] = x + (dx / distance) * radius
    Position.z[playerEid] = z + (dz / distance) * radius
  }
}

const movePlayer = (
  playerEid: number,
  axis: Axis,
  speed: number,
  delta: number
) => {
  const fromX = Position.x[playerEid]
  const fromZ = Position.z[playerEid]
  Position.x[playerEid] = clamp(
    Position.x[playerEid] + axis.x * speed * delta,
    ARENA.HALF_X
  )
  Position.z[playerEid] = clamp(
    Position.z[playerEid] + axis.z * speed * delta,
    ARENA.HALF_Z
  )

  // ponytail: measured after the walls; 0 / 0 on a frame without time → 0
  Player.moveX[playerEid] = (Position.x[playerEid] - fromX) / delta || 0
  Player.moveZ[playerEid] = (Position.z[playerEid] - fromZ) / delta || 0

  Velocity.x[playerEid] = 0
  Velocity.z[playerEid] = 0
}

const updateAnimation = (
  playerObject: AnimatedPlayerObject | undefined,
  delta: number,
  velocity: THREE.Vector3
) => {
  if (!playerObject || typeof playerObject.updateAnimation !== 'function') {
    return
  }

  playerObject.updateAnimation(delta, velocity)
}

export function createCharacterController(
  world: World,
  input: ControllerInput,
  speed = PLAYER_SPEED,
  getCameraAngle: () => number = () => 0,
  obstacles: Obstacle[] = []
) {
  const controllerWorld = world as ControllerWorld
  const run = getRunStats(world)

  return {
    update(delta: number) {
      const playerEid = controllerWorld.playerEid

      if (typeof playerEid !== 'number') {
        return new THREE.Vector3(0, 0, 0)
      }

      const rawAxis = normalizeAxis(input.getAxis())
      const axis = rotateAxis(rawAxis, getCameraAngle())

      updateFacing(controllerWorld, axis)

      setAnimationRowFromAxis(playerEid, axis)

      movePlayer(
        playerEid,
        axis,
        speed * run.movementSpeed * slowFactor(playerEid),
        delta
      )
      leaveObstacles(playerEid, obstacles)
      tickSlow(playerEid, delta)

      const velocity = new THREE.Vector3(axis.x, 0, axis.z)

      updateAnimation(controllerWorld.playerObject, delta, velocity)

      return velocity
    }
  }
}
