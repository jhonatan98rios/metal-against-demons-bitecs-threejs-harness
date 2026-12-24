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

## Details

### Constraints

- No gameplay change: speeds, radii, damage and spawn stay the same.
- Measure before and after with the same scenario.

### Out of Scope

- Moving the boids to the workers.
- Lower resolution or fewer effects on weak devices.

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

### Security

- Not applicable.

### Backward Compatibility

- A cell counts for alignment and cohesion when its center is inside the perception radius. Before, each enemy was checked. Simulations with 60, 200 and 600 enemies gave the same spacing, and contact in every run.

---

## Glossary

| Location                                                             | Type     | Description                                    |
| -------------------------------------------------------------------- | -------- | ---------------------------------------------- |
| `src/game/core/enemies/systems/spatialGrid.ts::buildSpatialGrid`     | function | Sorts enemies by cell and sums each cell.      |
| `src/game/core/enemies/systems/boidsSystem.ts::accumulateSeparation` | function | Exact pair loop for separation.                |
| `src/game/core/enemies/systems/boidsSystem.ts::accumulateTotals`     | function | Alignment and cohesion from cell totals.       |
| `src/game/rendering/createEnemyHealthBars.ts::createEnemyHealthBars` | function | Instanced health bars of the horde.            |
| `src/game/rendering/createDamagePopup.ts::getDamageTexture`          | function | Shared texture per value and color.            |
| `src/game/rendering/instancing.ts::writeBillboard`                   | function | Writes one instance matrix facing the camera.  |
| `src/game/rendering/instancing.ts::uploadInstances`                  | function | Limits the GPU upload to the instances in use. |
