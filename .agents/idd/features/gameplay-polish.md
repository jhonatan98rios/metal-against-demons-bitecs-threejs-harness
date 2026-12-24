# Feature: Gameplay Polish

> **Status**: `complete`

This file is the primary execution and maintenance contract for the feature.

## What

Remove small gameplay defects: unfair spawns, a map without limits, a level-up tap that confirms by itself, and a separation radius that was not in world units.

## Acceptance Criteria

- [x] **AC1**: Enemies never spawn closer than `MIN_SPAWN_DISTANCE` (40 units) to the player, and always spawn inside the arena.
- [x] **AC2**: The player cannot leave the arena (`ARENA`: x ±400, z ±320), so the edge of the ground is never reached.
- [x] **AC3**: On touch devices, the first tap on a level-up card selects it and only a second tap confirms it.
- [x] **AC4**: `Boids.separationRadius` is a distance in world units, scaled by LOD like the perception radius.

## Details

### Constraints

- The arena is one shared constant, used by both the spawner and the character controller.
- Spawn placement is deterministic for a given random pair: no retry loop.
- The horde must keep reaching a player who stands still. A bigger separation radius looks better but stops contact (see Technical Considerations).

### Out of Scope

- Walls, props or other visible arena borders.
- Clamping enemies to the arena. They follow the player, who is clamped.
- Store items and player attributes without a gameplay effect. That is intentional for now.

---

## Dependencies

### Feature Dependencies

- `enemy-boids.md`, `character-controller.md`, `enemy-pooling.md`.

### External Dependencies

- None.

---

## Technical Considerations

### Performance

- Spawn placement and clamping are O(1).

### Security

- Not applicable — all computation is local client-side.

### Backward Compatibility

- The old code compared a squared distance with the raw radius, so `12` acted as √12 ≈ 3.46 units. `3.5` keeps the horde as it was.
- A simulation with a player standing still (10 seeds per setup) had contact in every run at 3.46. With 60 enemies, 5 of 10 runs had no contact at all at 4.5.

---

## Glossary

| Location                                                                 | Type     | Description                                         |
| ------------------------------------------------------------------------ | -------- | --------------------------------------------------- |
| `src/game/core/scenarios/definitions.ts::ARENA`                          | constant | Half-extents of the playable area.                  |
| `src/game/core/enemies/systems/spawnSystem.ts::pickSpawnPoint`           | function | Random arena point away from the player.            |
| `src/game/core/enemies/systems/spawnSystem.ts::MIN_SPAWN_DISTANCE`       | constant | Smallest allowed spawn distance.                    |
| `src/game/gameplay/characterController.ts::movePlayer`                   | function | Moves the player and clamps it to the arena.        |
| `src/game/ui/LevelUpModal.ts::LevelUpModal`                              | class    | Level-up cards: first tap selects, second confirms. |
| `src/game/core/enemies/systems/boidsSystem.ts::accumulateFlockingForces` | function | Applies both radii, in world units.                 |
| `src/game/core/shared/components/Boids.ts::BOIDS_DEFAULTS`               | constant | Default flocking parameters.                        |
