# Inventory

## Summary

One Next.js app with five pages, one browser game under `src/game/`, and local
QA tooling. No backend, API routes or database.

## Projects

| Name          | Path                           | Role             | Notes                                  |
| ------------- | ------------------------------ | ---------------- | -------------------------------------- |
| Web app       | `app/`                         | App Router pages | Menu, scene, store, player and config. |
| Game          | `src/game/`                    | Game runtime     | Started by the scene page.             |
| Local tooling | `tools/` and root config files | Validation       | Harness script and quality configs.    |

## Modules

| Name        | Path                                 | Role          | Notes                                                                           |
| ----------- | ------------------------------------ | ------------- | ------------------------------------------------------------------------------- |
| Bootstrap   | `src/game/core/bootstrap/`           | ECS setup     | Creates the world, player, camera and state entities.                           |
| Enemies     | `src/game/core/enemies/`             | ECS domain    | Five common types and the bosses, pool, spawner, boids, damage, death.          |
| Orbs        | `src/game/core/orbs/`                | ECS domain    | XP orb pool, magnet and collection.                                             |
| Projectiles | `src/game/core/projectiles/`         | ECS domain    | Pool, spawn, collision and despawn shared by the skills.                        |
| Enemy shots | `src/game/core/enemyProjectiles/`    | ECS domain    | Fixed pool, shooting and flight of the venom, fireballs and webs.               |
| Skills      | `src/game/core/skills/`              | ECS domain    | Registry, manager and the six skill definitions.                                |
| Player      | `src/game/core/player/`              | ECS domain    | Entity, level up, death and saved meta progression.                             |
| Phases      | `src/game/core/phases/`, `progress/` | Game data     | Phase list and unlock progress.                                                 |
| Store       | `src/game/core/store/`               | Game data     | Item catalog, prices and saved levels.                                          |
| Shared      | `src/game/core/shared/`              | ECS shared    | Common components, shared-memory allocation and damage helper.                  |
| Gameplay    | `src/game/gameplay/`                 | Input         | Keyboard, joystick, camera look and character controller.                       |
| Rendering   | `src/game/rendering/`                | Three.js      | Renderer, instanced enemies and orbs, sprites, popups and vignette.             |
| Scenarios   | `src/game/scenarios/`                | Three.js      | Desert (map 1), Limbo (map 2), Lust (map 3), Gluttony (map 4) and shared parts. |
| Systems     | `src/game/systems/`                  | Cross-domain  | Game state, camera, victory and worker pool.                                    |
| UI          | `src/game/ui/`                       | DOM           | HUD, level-up modal, camera button and first-person hands.                      |
| Audio       | `src/game/audio/`                    | Web Audio     | One song per map, and volume settings.                                          |
| Run control | `src/game/runLifecycle.ts`           | Orchestration | Restart, starting skills and end-of-run rewards.                                |

## Entrypoints

| Name        | Path                              | Type              | Notes                                |
| ----------- | --------------------------------- | ----------------- | ------------------------------------ |
| Root layout | `app/layout.tsx`                  | App entrypoint    | Wraps every route.                   |
| Game start  | `src/game/main.ts`                | Game entrypoint   | `start(phaseId)` returns `stop()`.   |
| Game worker | `src/game/systems/game.worker.ts` | Worker entrypoint | Processes one partition of entities. |
| Harness CLI | `tools/harness/index.ts`          | Script entrypoint | Run with `pnpm harness`.             |

## Routes

| Route                        | Method | Path                          | Notes                                                                       |
| ---------------------------- | ------ | ----------------------------- | --------------------------------------------------------------------------- |
| `/`                          | GET    | `app/page.tsx`                | Opening video on the first visit, then the menu with the levels and volume. |
| `/scenes/phase-1?phase=<id>` | GET    | `app/scenes/phase-1/page.tsx` | Game scene for every phase, despite the route name.                         |
| `/store`                     | GET    | `app/store/page.tsx`          | 3D store, item buttons and upgrade modal.                                   |
| `/player`                    | GET    | `app/player/page.tsx`         | Attributes and upgrade points.                                              |
| `/config`                    | GET    | `app/config/page.tsx`         | Settings page.                                                              |

## Data Models

| Name          | Path                                  | Type          | Notes                                              |
| ------------- | ------------------------------------- | ------------- | -------------------------------------------------- |
| `PlayerState` | `src/game/core/player/meta.ts`        | Saved state   | Level, XP, coins.                                  |
| `StoreItem`   | `src/game/core/store/upgrades.ts`     | Static data   | 12 items, up to level 10 each.                     |
| `PhaseDef`    | `src/game/core/phases/definitions.ts` | Static data   | Boss or enemy count, active limit, spawn interval. |
| Components    | `src/game/core/*/components/`         | ECS component | Shared typed arrays indexed by entity.             |

## Jobs

| Name            | Path                | Trigger    | Notes                             |
| --------------- | ------------------- | ---------- | --------------------------------- |
| Pre-commit hook | `.husky/pre-commit` | git commit | lint-staged, lint and typecheck.  |
| Pre-push hook   | `.husky/pre-push`   | git push   | `pnpm validate:full`.             |
| Local harness   | `tools/harness/`    | Manual     | Runs the checks and returns JSON. |

## Evidence

- `app/`, `src/game/`, `tools/harness/index.ts`
- `package.json`, `.husky/`
