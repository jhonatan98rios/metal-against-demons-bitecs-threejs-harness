# Feature: Horde Performance

> **Status**: `in-progress`

This file is the primary execution and maintenance contract for the feature.

## What

Lower the cost of a frame with thousands of enemies, mainly for phones, without changing how the game plays.

## Acceptance Criteria

- [x] **AC1**: The boids tick compares pairs of enemies only for separation. Alignment and cohesion use totals per grid cell.
- [x] **AC2**: The horde behaves as before: same spacing, and it still reaches a player who stands still.
- [ ] **AC3**: Enemy health bars take two draw calls in total, whatever the number of hurt enemies.
- [ ] **AC4**: Damage numbers share one texture per value and color, and hidden ones leave the scene.
- [ ] **AC5**: Only the instances in use are uploaded to the GPU each frame.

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

### Security

- Not applicable.

### Backward Compatibility

- A cell counts for alignment and cohesion when its center is inside the perception radius. Before, each enemy was checked. Simulations with 60, 200 and 600 enemies gave the same spacing, and contact in every run.

---

## Glossary

| Location                                                             | Type     | Description                               |
| -------------------------------------------------------------------- | -------- | ----------------------------------------- |
| `src/game/core/enemies/systems/spatialGrid.ts::buildSpatialGrid`     | function | Sorts enemies by cell and sums each cell. |
| `src/game/core/enemies/systems/boidsSystem.ts::accumulateSeparation` | function | Exact pair loop for separation.           |
| `src/game/core/enemies/systems/boidsSystem.ts::accumulateTotals`     | function | Alignment and cohesion from cell totals.  |
