import * as THREE from 'three'

import type { Atmosphere, Obstacle } from '../core/scenarios/atmosphere'
import { SCENARIOS } from '../core/scenarios/definitions'
import { DESERT_ATMOSPHERE } from './level-1/atmosphere'
import { createFillGrounds, createGround } from './level-1/world/createGround'
import { createRoad } from './level-1/world/createRoad'
import { createWalls } from './level-1/world/createWalls'
import { LIMBO_ATMOSPHERE } from './level-2/atmosphere'
import { layTrees, trunkOf } from './level-2/world/treeLayout'
import { LUST_ATMOSPHERE } from './level-3/atmosphere'
import { createMist } from './level-3/world/createMist'
import { gardenObstacles, layGarden } from './level-3/world/gardenLayout'
import { createClosedWalls } from './shared/createClosedWalls'
import { createProps } from './shared/createProps'
import { createRockGround } from './shared/createRockGround'

/** Builds a scenario and returns what blocks the player in it. */
type ScenarioBuilder = (scene: THREE.Scene, onReady: () => void) => Obstacle[]

function buildDesert(scene: THREE.Scene): Obstacle[] {
  // ponytail: flat sand fill behind the real floor hides the gray bg through noise gaps
  scene.add(...createGround(), ...createFillGrounds())
  scene.add(createRoad(), createWalls())
  return []
}

function buildLimbo(scene: THREE.Scene, onReady: () => void): Obstacle[] {
  const trees = layTrees()
  scene.add(
    createRockGround(),
    createClosedWalls(),
    createProps('/world/dead-tree.glb', trees, onReady)
  )
  return trees.map(trunkOf)
}

function buildLust(scene: THREE.Scene, onReady: () => void): Obstacle[] {
  const garden = layGarden()
  const { roses, vines, bushes } = garden
  scene.add(
    createRockGround(0xf07a78),
    createClosedWalls(0xb05068),
    createProps('/world/rose.glb', [...roses, ...bushes], onReady),
    createProps('/world/thorn-vine.glb', vines, onReady),
    createMist()
  )
  return gardenObstacles(garden)
}

const SCENARIO_BUILDS: Record<
  SCENARIOS,
  { atmosphere: Atmosphere; build: ScenarioBuilder }
> = {
  [SCENARIOS.LEVEL1]: { atmosphere: DESERT_ATMOSPHERE, build: buildDesert },
  [SCENARIOS.LEVEL2]: { atmosphere: LIMBO_ATMOSPHERE, build: buildLimbo },
  [SCENARIOS.LEVEL3]: { atmosphere: LUST_ATMOSPHERE, build: buildLust }
}

export const getAtmosphere = (scenarioId: SCENARIOS): Atmosphere =>
  SCENARIO_BUILDS[scenarioId].atmosphere

/** `onReady` is called when a model that arrives later is in the scene. */
export const createScenario = (
  scene: THREE.Scene,
  scenarioId: SCENARIOS,
  onReady: () => void
): Obstacle[] => SCENARIO_BUILDS[scenarioId].build(scene, onReady)
