# Feature: Phase System & Victory Condition

> **Status**: `complete`

This file is the primary execution and maintenance contract for the feature.

## What

Replace the fixed-100-enemy spawn with a data-driven phase definition system. Each phase specifies its spawn pace, how many enemies can be alive at once, and how it is won: by killing its boss (see `boss-encounter.md`) or, until it has one, a number of enemies. The home page lists available phases for selection. A kill counter tracks progress: when the goal of the phase is met, the game transitions to a VICTORY state with a menu that redirects back to the home screen. A new `VICTORY` state is added alongside `PLAYING`, `PAUSED`, `LEVEL_UP`, and `GAME_OVER`.

## Acceptance Criteria

- [x] **AC1**: `src/game/core/phases/definitions.ts` defines three playable phases and a disabled fourth, with `id`, `name`, `description`, `enemies`, `maxActive`, `spawnInterval`, `scenario` and either `boss` (phases 1 to 3) or `enemyCount` (phase 4). `PHASES` leaves out the ones marked `disabled`.
- [x] **AC2**: `createEnemyPool` has `maxActive` slots plus one for the boss, and `createPhaseSpawnSystem` builds the spawners of the phase.
- [x] **AC3**: `GameState` extended with `VICTORY = 4`. `createGameStateSystem` gains a `setVictory()` method. The HUD knows about the VICTORY state for overlay rendering.
- [x] **AC4**: `createVictorySystem` triggers victory when no target is alive and none is still to come. The target is the boss in a boss phase, and every enemy in the others. Runs after `deathSystem` in the loop.
- [x] **AC5**: The victory screen shows "VICTORY" and a Return to Menu button, which stops the game and loads `/`.
- [x] **AC6**: During VICTORY state, game systems (controller, boids, damage, death, etc.) are NOT updated — only render and HUD. Same pattern as GAME_OVER already follows.
- [x] **AC7**: The home page shows the phases as cards with name and description (see `main-menu.md`). Locked phases cannot be opened. While `UNLOCK_ALL` is true, for testing, no phase is locked.
- [x] **AC8**: Selecting a phase navigates to `/scenes/phase-1?phase=<id>`. The phase-1 page reads `searchParams.phase` and passes it to `start(phaseId)`.
- [x] **AC9**: `start()` accepts an optional `phaseId`. A missing, unknown or locked phase falls back to the first one.
- [x] **AC10**: Phase definitions are imported by `app/menu/Menu.tsx` to render the selection list — shared data, no duplication.

## Details

### Constraints

- Phase data is a static array — no JSON loading, no runtime mutation. Defined in `src/game/core/phases/definitions.ts`.
- Victory check uses `query` + `Active.isActive` filter — a single loop over pooled enemies. Not a counter accumulator (avoid drift bugs).
- `VICTORY` state is treated identically to `GAME_OVER` in the game loop guard: only `render`, `camera`, `billboard` update. No input processing beyond the victory button.
- HUD overlay for VICTORY follows the same pattern as PAUSED/GAME_OVER — `createOverlay(text, subtext)`.
- Phase data is plain TS objects, so pages and the game share it.
- Route: `/` → home with phase list. `/scenes/phase-1?phase=<id>` → game scene. No new routes needed.

### Out of Scope

- No difficulty curve beyond spawn pace, count and the enemy types of the horde (see `horde-roster.md`). The stats of each type, spawn patterns, and AI are identical across phases.
- No between-phase transition screen during gameplay (endless runner with end-of-phase victory, not sequential waves).
- No saved run state. Only the highest completed phase is saved, to unlock the next one.
- No phase deletion callback (phases are static definitions, not runtime entities to be deleted).

---

## Dependencies

### Feature Dependencies

- `GameState` component — needs new `VICTORY` value.
- `gameStateSystem` — needs `setVictory()` method.
- `PlayerHUD` — needs VICTORY overlay rendering and redirect button.
- `enemyPool` and `enemyDeathSystem` — already track Active state, used by victory check.
- `main.ts` / `start()` — needs phase parameter passthrough.
- App router — `app/page.tsx` (home, with `app/menu/`), `app/scenes/phase-1/page.tsx` (game scene, gains `searchParams`).

### External Dependencies

- No new npm packages.

---

## Technical Considerations

### Performance

- Victory check: single `query` per frame over pooled enemies. With a typical pool of <200 entities, negligible cost. This runs only while `PLAYING`, and stops once victory triggers.
- Phase data: static const array, zero runtime allocation.

### Security

- Not applicable. Client-side game only.

### Backward Compatibility

- `start()` signature changes: gains optional `phaseId` parameter. Defaults to first phase when omitted — existing direct calls (e.g., Phase1 page without query param) keep working.
- `GameState` enum extended — existing code checking `STATES.GAME_OVER` is unaffected. Any `switch` without a `default` case may need the VICTORY arm (checked in `gameStateSystem.ts` and `PlayerHUD.ts`).

---

## API Contract (if applicable)

```text
// Phase definition (static)
interface PhaseDef {
  id: string          // e.g. "phase-1"
  name: string        // e.g. "First Contact"
  description: string
  enemies: readonly EnemyDef[] // types of the horde
  maxActive: number     // common enemies alive at the same time
  spawnInterval: number // seconds between spawns
  scenario: SCENARIOS
  boss?: BossEvent      // exactly one of boss or enemyCount
  enemyCount?: number
}

// Phase definitions array
const PHASES: PhaseDef[]

// Updated start() signature
function start(phaseId?: string): void

// New GameState value
STATES.VICTORY = 4

// New system
function createVictorySystem(world, onVictory: () => void, isBossPhase?: boolean): { update(): void }

// Updated gameStateSystem
createGameStateSystem(...): { ..., setVictory(): void }
```

---

## Glossary

Use glossary anchors to reconnect later maintenance work to the source code that implements this feature.

| Location                                       | Type          | Description                                                                                         |
| ---------------------------------------------- | ------------- | --------------------------------------------------------------------------------------------------- |
| `src/game/core/phases/definitions.ts`          | file (new)    | Static phase data array: goal, active limit, spawn pace, scenario.                                  |
| `src/game/core/shared/components/GameState.ts` | file (modify) | Add `VICTORY: 4` to STATES enum.                                                                    |
| `src/game/systems/gameStateSystem.ts`          | file (modify) | Add `setVictory()` method. Handle VICTORY alongside GAME_OVER in terminal state handler.            |
| `src/game/systems/victorySystem.ts`            | file (new)    | `createVictorySystem`: calls `onVictory` when the boss, or every enemy, is dead.                    |
| `src/game/main.ts`                             | file (modify) | Accept `phaseId`, use phase data for pool/spawn, wire `createVictorySystem`, guard loop on VICTORY. |
| `src/game/ui/PlayerHUD.ts`                     | file (modify) | Add VICTORY overlay with a "Return to Menu" button.                                                 |
| `app/menu/Menu.tsx`                            | file          | Phase selection list: name, description, select button → navigates with `phase` query param.        |
| `app/scenes/phase-1/page.tsx`                  | file (modify) | Read `searchParams.phase`, pass to `start(phaseId)`.                                                |
