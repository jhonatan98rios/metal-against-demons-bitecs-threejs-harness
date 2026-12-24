import * as THREE from 'three'

import type { Atmosphere, Obstacle } from '../core/scenarios/atmosphere'
import { SCENARIOS } from '../core/scenarios/definitions'
import { DESERT_ATMOSPHERE } from './level-1/atmosphere'
import { createFillGrounds, createGround } from './level-1/world/createGround'
import { createRoad } from './level-1/world/createRoad'
import { createWalls } from './level-1/world/createWalls'
import { LIMBO_ATMOSPHERE } from './level-2/atmosphere'
import { createGround as createLimboGround } from './level-2/world/createGround'
import { createTrees } from './level-2/world/createTrees'
import { createWalls as createLimboWalls } from './level-2/world/createWalls'
import { layTrees, trunkOf } from './level-2/world/treeLayout'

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
    createLimboGround(),
    createLimboWalls(),
    createTrees(trees, onReady)
  )
  return trees.map(trunkOf)
}

const SCENARIO_BUILDS: Record<
  SCENARIOS,
  { atmosphere: Atmosphere; build: ScenarioBuilder }
> = {
  [SCENARIOS.LEVEL1]: { atmosphere: DESERT_ATMOSPHERE, build: buildDesert },
  [SCENARIOS.LEVEL2]: { atmosphere: LIMBO_ATMOSPHERE, build: buildLimbo }
}

export const getAtmosphere = (scenarioId: SCENARIOS): Atmosphere =>
  SCENARIO_BUILDS[scenarioId].atmosphere

/** `onReady` is called when a model that arrives later is in the scene. */
export const createScenario = (
  scene: THREE.Scene,
  scenarioId: SCENARIOS,
  onReady: () => void
): Obstacle[] => SCENARIO_BUILDS[scenarioId].build(scene, onReady)
