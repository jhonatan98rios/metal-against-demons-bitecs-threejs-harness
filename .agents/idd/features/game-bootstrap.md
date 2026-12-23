# Feature: Game Bootstrap & Main Loop

> **Status**: `complete`

This file is the primary execution and maintenance contract for the feature.

## What

Initialize the BitECS world, Three.js renderer, game systems, input, and character controller, then run the main loop.

## Acceptance Criteria

- [x] **AC1**: `setupWorld()` creates a BitECS world, calls `createPlayer()`, stores `world.playerEid`.
- [x] **AC2**: `start()` finds canvas, creates render + scene + camera, creates scenario (level-1 with ground + road).
- [x] **AC3**: Creates `renderSystem`, `animationSystem`, `input`, `characterController`.
- [x] **AC4**: Main loop runs `controller.update(dt)`, `animationSystem(dt)`, `renderSystem()`, `renderer.render()`.
- [x] **AC5**: Frame delta clamped to max 0.1s to prevent spiral-of-death.
- [x] **AC6**: `start()` returns a `stop()` that ends the loop, workers, listeners, HUD and GPU resources. The game page calls it on unmount, so no game keeps running after navigation.
- [x] **AC7**: `start()` clears the shared component arrays and render caches, so a second game in the same tab (including the StrictMode remount in dev) begins clean.

## Details

### Constraints

- Canvas element must have `id="game-canvas"`.
- `start()` returns early if canvas not found or `window` undefined (SSR guard).
- Renderer uses SRGB color space and ACES tone mapping. Shadows are fake sprites, not shadow maps.
- Scene has `Fog(SKY_COLOR, 70, 550)`.
- Only one game runs at a time: component arrays and render caches are module-level.

### Out of Scope

- Pause, game over and restart (see `run-lifecycle.md`).
- No loading screen.

---

## Dependencies

### Feature Dependencies

- All game features: input, controller, rendering, animation, scenarios.
- Three.js renderer and scene setup (`createRender`).

### External Dependencies

- DOM canvas element.

---

## Technical Considerations

### Performance

- `requestAnimationFrame` loop — no fixed timestep.
- `delta` clamped to 0.1s to prevent physics blowup on tab-away.

### Security

- Not applicable.

### Backward Compatibility

- Adding new systems to `start()` is straightforward.

---

## Glossary

| Location                                                | Type      | Description                                                 |
| ------------------------------------------------------- | --------- | ----------------------------------------------------------- |
| `src/game/main.ts`                                      | module    | Entry point: `start()` function.                            |
| `src/game/core/bootstrap/setup.ts`                      | module    | `setupWorld()`: creates world + player.                     |
| `src/game/rendering/createRender.ts`                    | module    | Creates renderer, scene, camera, fog, ambient light.        |
| `src/game/scenarios/createScenario.ts`                  | module    | `createScenario()`: populates scene with level geometry.    |
| `src/game/main.ts::start`                               | function  | Starts the game, returns `stop()`.                          |
| `src/game/main.ts::startGameLoop`                       | function  | Runs the frame loop, returns its stop function.             |
| `src/game/core/shared/constants.ts::clearComponentData` | function  | Zeroes all component arrays.                                |
| `src/game/rendering/createRender.ts::destroyRender`     | function  | Frees geometries, materials, textures and renderer.         |
| `app/scenes/phase-1/page.tsx::GameCanvas`               | component | Mounts the canvas, starts the game and stops it on unmount. |
