# Feature: Performance Overlay

> **Status**: `complete`

This file is the primary execution and maintenance contract for the feature.

## What

Show the frame times on the screen, to find stutters on a phone without a debugger.

## Acceptance Criteria

- [x] **AC1**: It appears only when the address of the game has `perf`, as in `/scenes/phase-1?phase=phase-3&perf`.
- [x] **AC2**: It shows FPS and the average time per frame of logic and of draw.
- [x] **AC3**: It shows the GPU time of a recent frame, or `n/a` where the browser hides it.
- [x] **AC4**: It shows the longest gap between frames, and how many gaps passed 25 ms, in the last second.
- [x] **AC5**: It shows the pixel ratio in use.
- [x] **AC6**: It writes to the page once a second and is removed when the game stops.

## Details

### Constraints

- `logic` is the game systems. `draw` is the main-thread time to prepare and send the frame, HUD included. Neither includes the GPU.

### Out of Scope

- History, charts and a button in the menu.

---

## Dependencies

### Feature Dependencies

- `horde-performance.md`, `game-bootstrap.md`.

### External Dependencies

- `EXT_disjoint_timer_query_webgl2`, optional.

---

## Technical Considerations

### Performance

- Nothing is created or measured without `perf`.

### Security

- Not applicable.

### Backward Compatibility

- Not applicable.

---

## Glossary

| Location                                        | Type     | Description                   |
| ----------------------------------------------- | -------- | ----------------------------- |
| `src/game/ui/createProfiler.ts::createProfiler` | function | Overlay and frame marks.      |
| `src/game/ui/createProfiler.ts::formatReport`   | function | Text of the overlay.          |
| `src/game/ui/createProfiler.ts::setupProfiler`  | function | Turns it on from the address. |
