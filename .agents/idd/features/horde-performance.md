# Feature: Horde Performance

> **Status**: `complete`

This file is the primary execution and maintenance contract for the feature.

## What

Lower the cost of a frame with thousands of enemies, mainly for phones, without changing how the game plays.

## Acceptance Criteria

- [x] **AC1**: The boids tick compares pairs of enemies only for separation. Alignment and cohesion use totals per grid cell.
- [x] **AC2**: The horde behaves as before: same spacing, and it still reaches a player who stands still.
- [x] **AC3**: Enemy health bars take two draw calls in total, whatever the number of hurt enemies.
- [x] **AC4**: Damage numbers share one texture per value and color, and hidden ones leave the scene.
- [x] **AC5**: Only the instances in use are uploaded to the GPU each frame.
- [x] **AC6**: Code that runs per enemy, per shot or per obstacle creates no objects or lists, and does not use `Math.hypot`, which allocates.
- [x] **AC7**: The HUD writes to the page only when a value it shows changes. The bars move with a transform.
- [x] **AC8**: With fewer than 2000 moving entities, the main thread moves them and no message goes to the workers.
- [x] **AC9**: With the resolution on Auto, the game starts at a pixel ratio of 2 at most. When it stays below 50 FPS for 2 seconds, the pixel ratio drops by 0.25, down to 1.25. The first 2 seconds do not count. It does not go back up in the same game.
- [x] **AC10**: The damage vignette is drawn only while it shows damage.
- [x] **AC11**: The bloom blurs at half of its usual size, and the relief of the sand uses a weaker texture filter than its colors.
- [x] **AC12**: The player can choose 50%, 75% or Native instead of Auto. They are shares of the pixel ratio of the device, and the game keeps the choice even when it runs slow.

## Details

### Constraints

- No gameplay change: speeds, radii, damage and spawn stay the same.
- Measure before and after with the same scenario.

### Out of Scope

- Moving the boids to the workers.
- Fewer effects on weak devices. Lower resolution left this list with AC9.

---

## Dependencies

### Feature Dependencies

- `enemy-boids.md`, `sprite-rendering.md`, `enemy-pooling.md`.

### External Dependencies

- None.

---

## Technical Considerations

### Performance

- Boids tick with 4000 enemies, on the development PC: 5.96 ms before, 1.66 ms after.
- Full frame on a CPU slowed down 6 times, to stand in for a phone (production build, average / 95th percentile):

| Scenario                              | Before           | After          |
| ------------------------------------- | ---------------- | -------------- |
| Phase 4 played, about 1500 enemies    | 17.9 / 33.8 ms   | 9.0 / 14.9 ms  |
| 1260 enemies, all hurt                | 107.1 / 118.1 ms | 12.6 / 17.2 ms |
| Worst case, 4060 enemies and no kills | 48.2 / 118.4 ms  | 17.6 / 38.5 ms |

- AC6 to AC8, phase 3 on a CPU slowed down 6 times, two runs of each build, average per frame:

| Cost                      | Before       | After         |
| ------------------------- | ------------ | ------------- |
| JavaScript                | 7.6 – 8.1 ms | 5.7 – 6.5 ms  |
| Page style, layout, paint | 2.3 – 2.5 ms | 0.3 – 0.5 ms  |
| Frames with a page layout | 165 of 165   | 1 – 3 of ~160 |

- Sampled allocation fell from 82 to 42 KB per frame, but the time in garbage collection did not fall in these runs.
- Not measured: a real phone, and the GPU. The test PC only had software rendering.
- On a Galaxy A50, phase 1 took 6 ms of CPU per frame (`logic` 0.8 + `draw` 5.3) but ran at 15 FPS, so the GPU is the limit there. It began at 30 FPS and fell after minutes, also after a restart.
- No leak that explains it was found in two accelerated tests of about five minutes, with 6 and 2 restarts: draw calls and triangles per frame return to the start after each restart, and memory stays flat. Textures and buffers grow with the most projectiles ever in flight (one texture each, 44 to 64 in the test), limited by the pools and not drawn while hidden. Heat is the likely cause of the fall.
- On the same phone, a pixel ratio of 1 gave 60 FPS, which confirms the GPU as the limit, but the user found the picture too poor. That is why AC9 stops at 1.25.
- AC11 took about 19% off the frame time at the same resolution, with software rendering on the PC (153 to 124 ms, two runs each). Not measured on the phone.

### Security

- Not applicable.

### Backward Compatibility

- A cell counts for alignment and cohesion when its center is inside the perception radius. Before, each enemy was checked. Simulations with 60, 200 and 600 enemies gave the same spacing, and contact in every run.

---

## Glossary

| Location                                                             | Type      | Description                                    |
| -------------------------------------------------------------------- | --------- | ---------------------------------------------- |
| `src/game/core/enemies/systems/spatialGrid.ts::buildSpatialGrid`     | function  | Sorts enemies by cell and sums each cell.      |
| `src/game/core/enemies/systems/boidsSystem.ts::accumulateSeparation` | function  | Exact pair loop for separation.                |
| `src/game/core/enemies/systems/boidsSystem.ts::accumulateTotals`     | function  | Alignment and cohesion from cell totals.       |
| `src/game/rendering/createEnemyHealthBars.ts::createEnemyHealthBars` | function  | Instanced health bars of the horde.            |
| `src/game/rendering/createDamagePopup.ts::getDamageTexture`          | function  | Shared texture per value and color.            |
| `src/game/rendering/instancing.ts::writeBillboard`                   | function  | Writes one instance matrix facing the camera.  |
| `src/game/rendering/instancing.ts::uploadInstances`                  | function  | Limits the GPU upload to the instances in use. |
| `src/game/core/enemies/systems/boidsSystem.ts::applyForces`          | function  | New velocity of one enemy, without objects.    |
| `src/game/core/enemyProjectiles/systems/shootSystem.ts::pickShooter` | function  | Picks a shooter without a list.                |
| `src/game/systems/createWorkerPool.ts::MIN_ENTITIES_FOR_WORKERS`     | constant  | Below it, the main thread moves the entities.  |
| `src/game/ui/PlayerHUD.ts::setText`                                  | function  | Writes a text only when it changed.            |
| `src/game/systems/resolutionSystem.ts::createResolutionSystem`       | function  | Lowers the pixel ratio while the game is slow. |
| `src/game/systems/resolutionSettings.ts::RESOLUTIONS`                | constant  | The choices of the menus.                      |
| `src/game/core/shared/components/FrameRate.ts::FrameRate`            | component | Auto or chosen, and the frames of the window.  |
| `src/game/rendering/createRender.ts::halveBloom`                     | function  | Runs the bloom at half size.                   |
