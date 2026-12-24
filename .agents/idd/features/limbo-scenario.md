# Feature: Limbo Scenario

> **Status**: `complete`

This file is the primary execution and maintenance contract for the feature.

## What

Map 2 of the game, used by the second phase: a dark limbo of gray rock, giant dead trees, haze and blue-green light, like the Unreal version.

## Acceptance Criteria

- [x] **AC1**: Phase 2 opens the Limbo, and its menu card shows the Limbo cover.
- [x] **AC2**: Each scenario has its own light, haze and sprite tint. The desert keeps its look.
- [x] **AC3**: The ground is gray rock with no road, and rock walls close the four sides with no tunnel.
- [x] **AC4**: Dead trees fill the arena, always in the same places. They are one model with different rotations and sizes.
- [x] **AC5**: The player cannot walk through a trunk and slides around it. Enemies and shots pass through.
- [x] **AC6**: Trees draw their shadow on the ground.
- [x] **AC7**: A tree between the top-down camera and the player becomes see-through around the player.
- [x] **AC8**: Enemies fade in the haze like the scenery does.

## Details

### Constraints

- The tree is made by `tools/blender/dead_tree.py`, which runs in Blender without a window. The command is at the top of the file.
- The fade in `fadeInFrontOfPlayer.ts` depends on where the top-down camera keeps the player on the screen.
- The shadow map is drawn once, when the trees arrive. Anything that moves must not cast a shadow.

### Out of Scope

- Enemies that walk around the trees.
- New enemies for this map.
- A map for phase 4, which still uses the desert.

---

## Dependencies

### Feature Dependencies

- `arena-walls.md`: shared rock walls.
- `phase-system.md`: scenario of each phase.
- `character-controller.md`: obstacles.

### External Dependencies

- None.

---

## Technical Considerations

### Performance

- One tree model of 3000 triangles, drawn in groups so the ones out of sight are skipped.
- One shadow map of 2048 pixels, drawn once.

### Security

- None.

### Backward Compatibility

- Saved progress does not change.

---

## Glossary

Use glossary anchors to reconnect later maintenance work to the source code that implements this feature.

| Location                                                                | Type     | Description                     |
| ----------------------------------------------------------------------- | -------- | ------------------------------- |
| `src/game/scenarios/createScenario.ts::createScenario`                  | function | Builds the scenario of a phase. |
| `src/game/core/scenarios/atmosphere.ts::Atmosphere`                     | type     | Light and haze of a scenario.   |
| `src/game/scenarios/level-2/atmosphere.ts::LIMBO_ATMOSPHERE`            | constant | Look of the Limbo.              |
| `src/game/scenarios/level-2/world/treeLayout.ts::layTrees`              | function | Where the trees stand.          |
| `src/game/scenarios/shared/createProps.ts::createProps`                 | function | Loads and draws the trees.      |
| `src/game/scenarios/shared/fadeInFrontOfPlayer.ts::fadeInFrontOfPlayer` | function | See-through trees.              |
| `src/game/scenarios/shared/createRockGround.ts::createRockGround`       | function | Rock ground.                    |
| `src/game/scenarios/shared/createClosedWalls.ts::createClosedWalls`     | function | Closed rock walls.              |
| `src/game/scenarios/shared/rockMesh.ts::addWall`                        | function | Rock wall used by both maps.    |
| `tools/blender/dead_tree.py::build_high`                                | function | Shape of the tree.              |
