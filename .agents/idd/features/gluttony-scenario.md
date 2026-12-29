# Feature: Gluttony Scenario

> **Status**: `in-progress`

This file is the primary execution and maintenance contract for the feature.

## What

Map 4 of the game, for the fourth phase: the inside of a giant stomach, with wet flesh on the ground and walls, pools of glowing acid, and the bones of what was eaten. It refers to the circle of gluttony and to "Blood and Thunder" by Mastodon: the player was swallowed by the Leviathan.

## Acceptance Criteria

- [x] **AC1**: Phase 4 uses the Gluttony map and has its cover. The phase stays disabled until its boss exists.
- [x] **AC2**: The ground is wet, folded flesh with veins. No rock, crack or hard edge shows, and the repeat of the texture has no seam.
- [x] **AC3**: Flesh walls with thick, rounded, upright folds close the four sides, and pulse slowly. The foot of the wall stays still.
- [x] **AC4**: Rib arches, acid pools and skulls fill the arena, always in the same places. They use only three models.
- [x] **AC5**: The player cannot enter an acid pool, the foot of a rib arch or a big skull, slides around them, and can walk under the arch. Small skulls block nothing.
- [x] **AC6**: The acid glows yellow-green and is the brightest thing on the ground. Gas leaves it: green and thick around each pool, with a plume that rises, and thin and bile-colored far from it. The gas never hides the flesh of the whole ground or the edge of a pool.
- [ ] **AC10**: Whoever sees the map for the first time thinks of the inside of a stomach.
- [x] **AC7**: A rib arch between the top-down camera and the player becomes see-through around the player.
- [x] **AC8**: The map is not mistaken for Lust: the flesh is brown wine and ochre, never pink or magenta.
- [x] **AC9**: The Limbo and Lust maps look the same as before.

## Details

### Constraints

- The arena keeps the shared size of `ARENA`. No map has its own size.
- The models and the flesh textures are made by one script, `tools/blender/stomach.py`, which runs in Blender without a window, like the ones of the other maps.
- `createProps` draws only the first mesh of a file, with one material. Each model must be one joined mesh.
- An obstacle is a circle, so the edge of a pool is irregular but stays close to a circle.
- The shadow map is drawn once. Anything that pulses must not cast a shadow.
- Orange light and black rock are kept for the future map of wrath, a volcano with one big lava lagoon. Here the acid is many small pools.

### Palette

The values are at the top of `tools/blender/stomach.py`.

| Part           | Color                | Use                                           |
| -------------- | -------------------- | --------------------------------------------- |
| Flesh, base    | `#6b2f28`            | Ground and walls                              |
| Flesh, hollows | `#2e1214`            | Between the folds, softened on the ground     |
| Fat            | `#b98a45`            | Top of the folds, rim of the pools            |
| Bone           | `#d8c49a`            | Ribs and skulls                               |
| Acid           | `#c6d92e`            | Surface of the pools                          |
| Gas            | `#bcc548`, `#b98a4e` | Close to a pool, and far from it              |
| Haze           | `#5c2c1a`            | Distance. A green haze turned it into a swamp |
| Light          | `#ffd9a0`            | Diffuse amber                                 |

### Models

| File                  | Shape                                                                                                          | Size in units             | Triangles | Block the player                                                       |
| --------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------- | --------- | ---------------------------------------------------------------------- |
| `rib-arch.glb`        | Two pairs of uneven ribs, one of them broken, with flesh around the feet                                       | Feet 26 apart, 23 high    | 1120      | One circle per foot, radius 3, near x of 13 and z of 5 from the center |
| `acid-pool.glb`       | Swollen rim of fat, acid with bubbles, one long bone that sinks                                                | Radius 11                 | 1508      | One circle, radius 11                                                  |
| `leviathan-skull.glb` | Horned beast skull: slanted brow, deep eye holes, wedge snout, uneven teeth, cracks. The back is sunk in flesh | 12 wide, 16 long, 10 high | 1098      | One circle, radius 4.5                                                 |

Small copies of the skull, at about 0.25 of the size and in groups of three, fill the gaps like the small roses of Lust do.

### Modelling Plan

- [x] 1. Script base: `tools/blender/stomach.py`, with parts that can run at the same time.
- [x] 2. Flesh texture, 1024 pixels. Made from whole waves, so it repeats without a seam. Low contrast, so the enemies stand out.
- [x] 3. Rib arch.
- [x] 4. Acid pool, with an emission image where only the acid glows.
- [x] 5. Skull, with dark eye holes that can be seen from above.
- [x] 6. Preview with the light, the haze, the gas and the walls that the game must copy.
- [x] 7. The user approves the preview.
- [x] 8. Export to `public/world/`. Each model is one mesh, under 2000 triangles and 150 KB.
- [x] 9. Cover `gluttony.jpg`: a picture of the game itself, 512 by 512, like the one of Lust. It comes after the game code.

### Notes From the Game

- The ground is tinted, because the light and the film of the game make it redder than the preview.
- The gas is thin right over a pool, so the acid stays bright, and thick around it.
- Pools do not use the see-through effect: they are too low to hide the player.
- Ribs and skulls only turn a little, so they look at the top-down camera.

### Out of Scope

- Damage or slowness from the acid.
- The boss of the phase, planned as a three-headed worm, after the "great worm" that Dante calls Cerberus.
- New enemies for this map.
- Polyps, tendons, falling drops and moving bubbles.
- The song. The reference is only visual, and the recording needs a license.

---

## Dependencies

### Feature Dependencies

- `lust-scenario.md`: gas close to the ground, layout and arches with free space under them.
- `limbo-scenario.md`: shared ground, walls, models and see-through effect.
- `arena-walls.md`: shape of the walls.
- `phase-system.md`: scenario of each phase.
- `character-controller.md`: obstacles.

### External Dependencies

- Blender, only to make the models. No new package.

---

## Technical Considerations

### Performance

- Three models of at most 2000 triangles, with textures of 512 pixels, or 256 for the skull and the ribs, drawn in groups by `createProps`.
- No light per pool. The glow is only in the emission image.
- The gas uses at most the three layers of Lust, because each one covers the screen. The plumes are small and share one material.
- Phase 4 is defined with 5000 enemies, so the map must be measured with that horde on a phone.

### Security

- None.

### Backward Compatibility

- Saved progress does not change while phase 4 is disabled.

### Open Questions

- The map ran at 60 frames per second on a desktop graphics card with a small horde. It was not measured on a phone, or with the 5000 enemies of phase 4.
- AC10 depends on the opinion of people who see the map for the first time.

---

## Glossary

Use glossary anchors to reconnect later maintenance work to the source code that implements this feature.

| Location                                                                 | Type     | Description                              |
| ------------------------------------------------------------------------ | -------- | ---------------------------------------- |
| `src/game/scenarios/createScenario.ts::createScenario`                   | function | Builds the scenario of a phase.          |
| `src/game/core/scenarios/definitions.ts::SCENARIO_DEFS`                  | constant | Name and cover of each map.              |
| `src/game/core/phases/definitions.ts::ALL_PHASES`                        | constant | Phases, with the disabled fourth.        |
| `src/game/scenarios/shared/createProps.ts::createProps`                  | function | Loads and draws copies of a model.       |
| `src/game/scenarios/shared/createRockGround.ts::createRockGround`        | function | Flat ground with a repeated texture.     |
| `src/game/scenarios/shared/createClosedWalls.ts::createClosedWalls`      | function | Walls on the four sides.                 |
| `src/game/scenarios/shared/rockSurface.ts::carving`                      | function | Relief of the walls.                     |
| `src/game/scenarios/shared/scatter.ts::scatter`                          | function | One place per cell, always the same.     |
| `src/game/scenarios/shared/createMist.ts::createMist`                    | function | Gas close to the ground.                 |
| `tools/blender/dead_tree.py::bake`                                       | function | Bakes high detail in a light copy.       |
| `tools/blender/rose_garden.py::solid`                                    | function | Joins limbs in a high and a light model. |
| `tools/blender/store.py::skull_part`                                     | function | Skull made of joined balls.              |
| `tools/blender/stomach.py::flesh_images`                                 | function | Flesh textures without a seam.           |
| `tools/blender/stomach.py::build_ribs`                                   | function | Shape of the rib arch.                   |
| `tools/blender/stomach.py::build_pool`                                   | function | Shape of the acid pool.                  |
| `tools/blender/stomach.py::build_skull`                                  | function | Shape of the skull.                      |
| `tools/blender/stomach.py::wall`                                         | function | Folds of the wall, as in the preview.    |
| `tools/blender/stomach.py::gas`                                          | function | Gas and plumes, as in the preview.       |
| `src/game/scenarios/level-4/atmosphere.ts::GLUTTONY_ATMOSPHERE`          | constant | Look of the map.                         |
| `src/game/scenarios/level-4/world/stomachLayout.ts::layStomach`          | function | Where everything stands.                 |
| `src/game/scenarios/level-4/world/stomachLayout.ts::stomachObstacles`    | function | What blocks the player.                  |
| `src/game/scenarios/level-4/world/createFleshWalls.ts::createFleshWalls` | function | Folded walls that pulse.                 |
| `src/game/scenarios/level-4/world/createPlumes.ts::createPlumes`         | function | Gas that rises from the pools.           |
| `src/game/scenarios/shared/createClosedWalls.ts::createWallsOf`          | function | Four walls of any material.              |
