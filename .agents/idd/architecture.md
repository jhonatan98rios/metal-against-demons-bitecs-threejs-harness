# Architecture

## Summary

Metal Against Demons is a horde roguelite that runs entirely in the browser.
Next.js 16 serves the menu, store and player pages and hosts one game scene. The
game under `src/game/` uses BitECS for state and Three.js for rendering, with a
Web Worker pool for movement and animation. There is no backend: progress is
saved in `localStorage`.

## Mode

- Mode: brownfield
- Source: discovery
- Last Updated: 2026-12-30

## Projects

| Name          | Path                           | Role              | Notes                                                              |
| ------------- | ------------------------------ | ----------------- | ------------------------------------------------------------------ |
| Web app       | `app/`                         | Pages             | Menu, game scene, store, player and config routes (App Router).    |
| Game          | `src/game/`                    | Game runtime      | ECS core, gameplay, rendering, scenarios, systems and UI.          |
| Local tooling | `tools/` and root config files | Developer tooling | Lint, types, tests, boundaries, unused code and complexity checks. |

## Capabilities

- Three phases, unlocked in order (all open while `UNLOCK_ALL` is true), that differ in enemy
  types, spawn pace, active enemy limit and goal. Each one is an endless
  horde won by killing its boss. A fourth phase exists but is disabled.
- Run loop: enemies chase the player, skills attack automatically, kills drop XP
  orbs, and each level offers a skill choice.
- Six skills with upgrades: projectile, red bolt, lightning, hellfire trail,
  force field and spinning vinyls.
- One enemy type of each phase shoots: venom, fireballs, or webs that slow the player.
- Top-down and first-person cameras; keyboard, mouse and touch controls.
- Meta progression: XP, coins, level and store items are kept between
  runs.
- Player attributes go up a little with each player level, for free, and more
  with store items. `loadRunStats()` adds both to the base stats; see `features/store-item-effects.md`.

## Runtime Topology

`app/scenes/phase-1/page.tsx` plays the cutscene of the phase, if it has one,
then calls `start(phaseId)` on mount and the returned
`stop()` on unmount. Only one game runs at a time, because component arrays and
render caches are module-level.

Each frame, while the state is PLAYING: spawn → player controller → boids →
skills → collision → worker pool → enemy shots → player damage → enemy death → orbs → player
death → level up → victory. Rendering and the HUD run in every state.

| Component    | Type       | Runtime Or Host | Notes                                                                                                                                    |
| ------------ | ---------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Next.js app  | Web app    | Node.js         | Serves pages and assets, and sets the COOP/COEP headers that `SharedArrayBuffer` needs.                                                  |
| Game loop    | Web client | Browser (main)  | `src/game/main.ts`: systems, rendering and HUD in one `requestAnimationFrame` loop.                                                      |
| Worker pool  | Web Worker | Browser         | Cores − 1 workers apply velocity and animation over shared memory. The main thread does it below 2000 entities or without shared memory. |
| Boids system | ECS system | Browser (main)  | Fixed 20 Hz tick over a spatial grid. Not in the workers.                                                                                |

## Data Stores

| Name                 | Type           | Used By                                  | Notes                                 |
| -------------------- | -------------- | ---------------------------------------- | ------------------------------------- |
| `mad-player`         | `localStorage` | `src/game/core/player/meta.ts`           | Level, XP, coins.                     |
| `mad-progress`       | `localStorage` | `src/game/core/progress/storage.ts`      | Index of the highest completed phase. |
| `mad-store-upgrades` | `localStorage` | `src/game/core/store/upgrades.ts`        | Level of each store item.             |
| `mad-intro-seen`     | `localStorage` | `src/game/core/progress/storage.ts`      | `true` after the opening video ends.  |
| `mad-audio`          | `localStorage` | `src/game/audio/settings.ts`             | Music volume and mute.                |
| `mad-resolution`     | `localStorage` | `src/game/systems/resolutionSettings.ts` | Resolution chosen in the menus.       |
| Component arrays     | Shared memory  | `src/game/core/shared/constants.ts`      | Zeroed when a new world is set up.    |

## Integrations

| System          | Direction         | Purpose    | Notes                                                                                                                                                |
| --------------- | ----------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Next.js / React | Runtime framework | Pages      | Next 16.5, React 19.3.                                                                                                                               |
| BitECS          | Runtime library   | Game state | 0.4, components as plain typed arrays.                                                                                                               |
| Three.js        | Runtime library   | Rendering  | 0.188, WebGL renderer with bloom and a damage vignette.                                                                                              |
| Vercel          | Deploy            | Hosting    | A push to `main` publishes to production; a push to any other branch creates a dev release. Set up outside the repo, according to the project owner. |

## Open Questions

- There is no CI workflow: only local Husky hooks check a push to `main`.
- `bun.lock` is kept next to `pnpm-lock.yaml`. Is it still needed?
- `README.md` is still the create-next-app default.
- `src/game/core/plugins/` is a plugin registry that nothing uses yet.
- The `@ecs/*` alias points to `src/game/ecs`, which does not exist.

## Evidence

- `package.json`, `next.config.ts`, `tsconfig.json`
- `app/**/page.tsx`
- `src/game/main.ts`, `src/game/runLifecycle.ts`
- `src/game/systems/createWorkerPool.ts`
- `src/game/core/shared/constants.ts`
- `src/game/core/phases/definitions.ts`
- `src/game/core/player/meta.ts`, `src/game/core/store/upgrades.ts`
- `.husky/pre-commit`, `.husky/pre-push`
