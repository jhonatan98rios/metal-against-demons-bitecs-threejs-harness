export enum SCENARIOS {
  LEVEL1
}

// ponytail: half-extents of the playable area. The ground reaches ±500, so its
// edge stays behind the walls
export const ARENA = { HALF_X: 400, HALF_Z: 320 } as const

export interface ScenarioDef {
  name: string
  cover: string
}

export const SCENARIO_DEFS: Record<SCENARIOS, ScenarioDef> = {
  // ponytail: single desert scenario for now; add a new entry per scenario
  [SCENARIOS.LEVEL1]: { name: 'Desert', cover: '/world/sand.jpg' }
}
