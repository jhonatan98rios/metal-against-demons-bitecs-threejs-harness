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
import { gardenObstacles, layGarden } from './level-3/world/gardenLayout'
import { GLUTTONY_ATMOSPHERE } from './level-4/atmosphere'
import { createFleshWalls } from './level-4/world/createFleshWalls'
import { createPlumes } from './level-4/world/createPlumes'
import { layStomach, stomachObstacles } from './level-4/world/stomachLayout'
import { createClosedWalls } from './shared/createClosedWalls'
import { createMist } from './shared/createMist'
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
    createMist({
      color: 0xd2609c,
      layers: [
        { y: 0.2, strength: 0.55 },
        { y: 2.2, strength: 0.36 },
        { y: 4.2, strength: 0.22 }
      ]
    })
  )
  return gardenObstacles(garden)
}

function buildGluttony(scene: THREE.Scene, onReady: () => void): Obstacle[] {
  const stomach = layStomach()
  const { ribs, pools, skulls, remains } = stomach
  scene.add(
    createRockGround(0xcce0d2, '/world/flesh.jpg', '/world/flesh-normal.jpg'),
    createFleshWalls(),
    createProps('/world/rib-arch.glb', ribs, onReady),
    createProps('/world/acid-pool.glb', pools, onReady, false),
    createProps('/world/leviathan-skull.glb', [...skulls, ...remains], onReady),
    // ponytail: green only close to the acid. Everywhere, it hid the flesh
    createMist({
      color: 0x8a5a30,
      layers: [
        { y: 0.9, strength: 0.26 },
        { y: 2.4, strength: 0.17 },
        { y: 4.5, strength: 0.07 }
      ],
      sources: {
        places: pools,
        color: 0x9aa838,
        strength: 0.75,
        reach: 23,
        clear: 11
      }
    }),
    createPlumes(pools)
  )
  return stomachObstacles(stomach)
}

const SCENARIO_BUILDS: Record<
  SCENARIOS,
  { atmosphere: Atmosphere; build: ScenarioBuilder }
> = {
  [SCENARIOS.LEVEL1]: { atmosphere: DESERT_ATMOSPHERE, build: buildDesert },
  [SCENARIOS.LEVEL2]: { atmosphere: LIMBO_ATMOSPHERE, build: buildLimbo },
  [SCENARIOS.LEVEL3]: { atmosphere: LUST_ATMOSPHERE, build: buildLust },
  [SCENARIOS.LEVEL4]: { atmosphere: GLUTTONY_ATMOSPHERE, build: buildGluttony }
}

export const getAtmosphere = (scenarioId: SCENARIOS): Atmosphere =>
  SCENARIO_BUILDS[scenarioId].atmosphere

/** `onReady` is called when a model that arrives later is in the scene. */
export const createScenario = (
  scene: THREE.Scene,
  scenarioId: SCENARIOS,
  onReady: () => void
): Obstacle[] => SCENARIO_BUILDS[scenarioId].build(scene, onReady)
