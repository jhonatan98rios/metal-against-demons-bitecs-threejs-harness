export enum SCENARIOS {
  LEVEL1,
  LEVEL2,
  LEVEL3,
  LEVEL4
}

// ponytail: half-extents of the playable area. The ground reaches ±500, so its
// edge stays behind the walls
export const ARENA = { HALF_X: 400, HALF_Z: 320 } as const

export interface ScenarioDef {
  name: string
  cover: string
}

export const SCENARIO_DEFS: Record<SCENARIOS, ScenarioDef> = {
  [SCENARIOS.LEVEL1]: { name: 'Desert', cover: '/world/sand.jpg' },
  [SCENARIOS.LEVEL2]: { name: 'Limbo', cover: '/world/limbo.jpg' },
  [SCENARIOS.LEVEL3]: { name: 'Lust', cover: '/world/lust.jpg' },
  [SCENARIOS.LEVEL4]: { name: 'Gluttony', cover: '/world/gluttony.jpg' }
}
