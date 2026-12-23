import { addComponent, addEntity, createWorld, World } from 'bitecs'
import { createPlayer } from '../player/entity'
import { CameraLook } from '../shared/components/CameraLook'
import { CameraMode } from '../shared/components/CameraMode'
import { GameState, STATES } from '../shared/components/GameState'
import { clearComponentData } from '../shared/constants'

type WorldSetup = World & {
  playerEid: number
  cameraEid: number
  stateEid: number
}

export const setupWorld = () => {
  // ponytail: component arrays outlive the world — drop the previous game's data
  clearComponentData()
  const world = createWorld() as WorldSetup
  world.playerEid = createPlayer(world)

  const cameraEid = addEntity(world)
  addComponent(world, cameraEid, CameraMode)
  CameraMode.mode[cameraEid] = 0
  addComponent(world, cameraEid, CameraLook)
  CameraLook.yaw[cameraEid] = 0
  CameraLook.pitch[cameraEid] = 0
  world.cameraEid = cameraEid

  const stateEid = addEntity(world)
  addComponent(world, stateEid, GameState)
  GameState.status[stateEid] = STATES.PLAYING
  world.stateEid = stateEid

  return world
}
