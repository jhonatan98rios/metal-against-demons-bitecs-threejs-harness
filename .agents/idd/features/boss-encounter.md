# Feature: Boss Encounter

> **Status**: `complete`

This file is the primary execution and maintenance contract for the feature.

## What

Each phase can declare a boss event: which boss appears and after how many seconds. In a boss phase the horde never runs out, and killing the boss is the only way to win.

## Acceptance Criteria

- [x] **AC1**: `PhaseDef` has a `boss` event with the boss definition (`def`) and the second it appears (`spawnAtS`). `0` means the start of the run.
- [x] **AC2**: In a boss phase common enemies keep spawning until the run ends. There is no total per phase.
- [x] **AC3**: Every phase has `maxActive`, the most common enemies alive at the same time. The boss is not counted, so it appears even when the horde is at the limit.
- [x] **AC4**: In a boss phase, victory happens when the boss dies, no matter how many enemies are alive. It never happens before the boss appears.
- [x] **AC5**: Phase 1 uses `BOSS_1` at 60 seconds, phase 2 uses `BOSS_2` at the start, and phase 3 uses `BOSS_3` at 90 seconds. Boss N belongs to phase N.
- [x] **AC6**: The boss appears `BOSS_SPAWN_DISTANCE` away from the player, always inside the arena.
- [x] **AC7**: Shots and contact damage use the size of the boss, not the size of a common enemy.
- [x] **AC8**: The boss walks straight to the player, is not pushed by the horde, and stops when it touches the player.
- [x] **AC9**: The health bar of the boss is wider than a common one and sits above its head.
- [x] **AC10**: Restart removes the boss and starts its timer again.
- [x] **AC11**: The boss of phase 1 alone pays for 3 store upgrades, the price of a clear before this feature. Every other kill still pays about 1 coin.
- [x] **AC12**: XP is never lost when more enemies die than there are orbs in the pool.
- [x] **AC13**: Only the boss of the current phase is loaded.

## Details

### Constraints

- A phase declares `boss` or `enemyCount`, never both. The type enforces it.
- Phase 4 is disabled and has no boss yet. It keeps `enemyCount`, because an endless horde without a boss could never be won. Every phase is meant to get a boss.
- The frame of a boss ends at its feet, and `Y_OFFSET` is `HEIGHT / 2 - 4`. The shadow and the health bar depend on it.
- Each boss has more health and damage than the boss of the phase before.
- Keep bosses slower than the crawler. A faster one is always the nearest target, takes every shot, and the player stops leveling up.
- `spawnAtS` counts playing time: pause and level-up choices do not advance it.
- The boss event is a `Spawner` entity with a total of 1, so restart and pacing work like the horde.
- A new boss needs a definition file and the `boss` field of its phase.

### Out of Scope

- Special attacks, phases of the fight, music or an announcement for the boss.
- The boss of phase 4, and the dragon, scorpion and spider sprites.

---

## Dependencies

### Feature Dependencies

- `phase-system.md`, `enemy-pooling.md`, `run-lifecycle.md`, `xp-orbs.md`.

### External Dependencies

- `public/enemies/boss-1.png` (1200×400px), `boss-2.png` (1800×600px) and `boss-3.png` (1500×370px): 6 columns × 2 rows, row 0 faces right.

---

## Technical Considerations

### Performance

- One more enemy entity and one more instanced mesh (two draw calls with its shadow).

### Security

- Not applicable.

### Backward Compatibility

- No saved data changes.
- The player can stay in a boss phase as long as they survive, so XP and coins of a run have no upper limit.

---

## API Contract (if applicable)

```text
interface BossEvent { def: EnemyDef; spawnAtS: number }

type PhaseDef = { ..., maxActive: number, spawnInterval: number } &
  ({ boss: BossEvent } | { enemyCount: number })
```

---

## Glossary

Use glossary anchors to reconnect later maintenance work to the source code that implements this feature.

| Location                                                               | Type      | Description                                                |
| ---------------------------------------------------------------------- | --------- | ---------------------------------------------------------- |
| `src/game/core/phases/definitions.ts::PHASES`                          | constant  | Boss event, active limit and spawn pace of each phase.     |
| `src/game/core/enemies/definitions/boss1.ts::BOSS_1`                   | constant  | Health, speed, damage, size and XP of the boss of phase 1. |
| `src/game/core/enemies/definitions/boss2.ts::BOSS_2`                   | constant  | The same for phase 2.                                      |
| `src/game/core/enemies/definitions/boss3.ts::BOSS_3`                   | constant  | The same for phase 3.                                      |
| `src/game/core/enemies/definitions/types.ts::BossDef`                  | type      | Fields every boss must define.                             |
| `src/game/core/enemies/components/Boss.ts::Boss`                       | component | Marks the enemy that is the boss.                          |
| `src/game/core/enemies/entity.ts::setupBoss`                           | function  | Turns a pooled enemy into the boss.                        |
| `src/game/core/enemies/systems/spawnSystem.ts::createPhaseSpawnSystem` | function  | Horde and boss spawners of a phase.                        |
| `src/game/systems/victorySystem.ts::createVictorySystem`               | function  | Victory on boss death, or on the last enemy.               |
| `src/game/core/orbs/pool/orbPool.ts::createOrbPool`                    | function  | Merges XP into the nearest orb when the pool is empty.     |
| `src/game/rendering/createEnemyHealthBars.ts::createEnemyHealthBars`   | function  | Wider and higher bar for the boss.                         |
| `src/game/bossPhase.test.ts`                                           | file      | Tests of the boss event, victory, size and restart.        |
