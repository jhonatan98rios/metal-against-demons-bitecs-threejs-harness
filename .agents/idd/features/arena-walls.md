# Feature: Arena Walls And Tunnel

> **Status**: `complete`

This file is the primary execution and maintenance contract for the feature.

## What

Giant rock walls close the desert arena, and the road leaves it through an arched tunnel at each end, as in the original Unreal version of the game.

## Acceptance Criteria

- [x] Four rock walls surround the arena, just outside the limit where the player stops.
- [x] The road enters an arched tunnel in the north and in the south wall, and the tunnel fades to black.
- [x] No wall enters the area where the player can walk, and no rock covers the lanes of the road.
- [x] The foot of every wall is at most 4 units past the limit where the player stops, so there is no invisible wall in front of the rock.
- [x] The south wall never hides the player from the top-down camera.
- [x] From one end of the arena, the haze hides the wall at the opposite end.
- [x] The walls are visible in top-down and first-person view, in portrait and landscape.

## Details

### Constraints

- The walls follow `ARENA`, so a change to the arena moves them too.
- The south wall is not drawn while the camera is outside the arena, which is where the top-down camera stands near it.
- The top-down camera always sees the horizon, so a bigger arena alone does not hide the opposite wall. The haze starts at 250 units and closes at the full length of the arena (`ARENA.HALF_Z * 2`), and a tunnel gets the haze of its mouth, so its end stays dark.
- The ground reaches ±500 units. A bigger arena needs a bigger ground, and a further `LEDGE_END`.
- The relief of the rock is shallow at the ground and grows with height.
- The rock shape comes from fixed noise, so it is the same in every game.
- `public/world/rock.jpg` and `public/world/rock-normal.jpg` can be replaced by any tileable texture.

### Out of Scope

- Walking inside the tunnel.
- Enemies coming out of the tunnel.
- Shots stopping at the walls.

---

## Dependencies

### Feature Dependencies

- `gameplay-polish.md`: arena limits.
- `phase-system.md`: the desert is the map of phases 1, 3 and 4.

### External Dependencies

- None.

---

## Technical Considerations

### Performance

- Fixed geometry built once: four rock meshes, three road meshes, and no light or shadow of its own.

### Security

- None.

### Backward Compatibility

- None.

---

## Glossary

Use glossary anchors to reconnect later maintenance work to the source code that implements this feature.

| Location                                                        | Type     | Description                                |
| --------------------------------------------------------------- | -------- | ------------------------------------------ |
| `src/game/core/scenarios/definitions.ts::ARENA`                 | constant | Limits the walls follow.                   |
| `src/game/scenarios/shared/rockSurface.ts::wallPoint`           | function | Point of a wall at a position and height.  |
| `src/game/scenarios/level-1/world/tunnel.ts::tunnelArch`        | function | Outline of the tunnel mouth.               |
| `src/game/scenarios/level-1/world/createWalls.ts::createWalls`  | function | Rock mesh: walls, tunnels and outer ledge. |
| `src/game/scenarios/level-1/world/tunnelHaze.ts::withMouthHaze` | function | Haze of the tunnels.                       |
| `src/game/scenarios/level-1/atmosphere.ts::DESERT_ATMOSPHERE`   | function | Distance where the haze closes.            |
| `src/game/scenarios/level-1/world/createRoad.ts::createRoad`    | function | Road in the arena and in the tunnels.      |
