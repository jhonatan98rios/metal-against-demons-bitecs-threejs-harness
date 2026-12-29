# Feature: Lust Scenario

> **Status**: `complete`

This file is the primary execution and maintenance contract for the feature.

## What

Map 3 of the game, used by the third phase: the map of lust, a garden of giant poisonous roses and thorny vines over red rock, with pink toxic gas close to the ground.

## Acceptance Criteria

- [x] **AC1**: Phase 3 opens the Lust map, and its menu card shows its cover.
- [x] **AC2**: The ground is reddish rock, and rock walls close the four sides.
- [x] **AC3**: Pink mist moves close to the ground, hides the feet of what stands in it, and leaves gaps where the rock shows.
- [x] **AC4**: Giant roses, thorny arches and small roses fill the arena, always in the same places. They use only two models.
- [x] **AC5**: The player cannot walk through a stem or the foot of an arch, and can walk under the arch.
- [x] **AC6**: A plant between the top-down camera and the player becomes see-through around the player.

## Details

### Constraints

- The models are made by `tools/blender/rose_garden.py`. The command is at the top of the file.
- The roses and the gas are only visual: they cause no damage.

### Out of Scope

- Damage from the roses or the gas.
- New enemies for this map (see `horde-roster.md`).
- The moon, the ruins and the floating rocks of the concept.

---

## Dependencies

### Feature Dependencies

- `limbo-scenario.md`: shared ground, walls, models and see-through effect.
- `phase-system.md`: scenario of each phase.

### External Dependencies

- None.

---

## Technical Considerations

### Performance

- Both models stay near 2000 triangles, with textures of 512 pixels.
- The mist is three flat layers that share one small texture made in code. Each layer covers the screen, so more layers cost a lot on phones.

### Security

- None.

### Backward Compatibility

- Saved progress does not change.

---

## Glossary

Use glossary anchors to reconnect later maintenance work to the source code that implements this feature.

| Location                                                            | Type     | Description                        |
| ------------------------------------------------------------------- | -------- | ---------------------------------- |
| `src/game/scenarios/createScenario.ts::createScenario`              | function | Builds the scenario of a phase.    |
| `src/game/scenarios/level-3/atmosphere.ts::LUST_ATMOSPHERE`         | constant | Look of the map.                   |
| `src/game/scenarios/shared/createMist.ts::createMist`               | function | Gas close to the ground.           |
| `src/game/scenarios/level-3/world/gardenLayout.ts::layGarden`       | function | Where the plants stand.            |
| `src/game/scenarios/level-3/world/gardenLayout.ts::gardenObstacles` | function | What blocks the player.            |
| `src/game/scenarios/shared/createProps.ts::createProps`             | function | Loads and draws copies of a model. |
| `tools/blender/rose_garden.py::build_rose`                          | function | Shape of the rose.                 |
| `tools/blender/rose_garden.py::build_vine`                          | function | Shape of the vine.                 |
