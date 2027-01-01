# Feature: Horde Roster per Phase

> **Status**: `complete`

This file is the primary execution and maintenance contract for the feature.

## What

Each phase declares which enemy types its horde has. The scorpion, the spider and the dragon join the apparition and the crawler, each one as the shooter of its phase (see `enemy-shots.md`).

## Acceptance Criteria

- [x] **AC1**: `PhaseDef.enemies` lists the enemy types of the horde. Each type has the same chance to spawn.
- [x] **AC2**: The horde of each phase is:

  | Phase | Apparition | Crawler | Scorpion | Spider | Dragon |
  | ----- | ---------- | ------- | -------- | ------ | ------ |
  | 1     | yes        |         | yes      |        |        |
  | 2     | yes        | yes     |          |        | yes    |
  | 3     | yes        | yes     |          | yes    |        |
  | 4     | yes        | yes     | yes      | yes    | yes    |

- [x] **AC3**: The new types have their own role:

  | Type     | Health | Speed | Damage | XP  | Role                   |
  | -------- | ------ | ----- | ------ | --- | ---------------------- |
  | Scorpion | 10     | 0.42  | 8      | 11  | Armored                |
  | Spider   | 6      | 0.7   | 6      | 9   | Fast, with little life |
  | Dragon   | 20     | 0.38  | 12     | 20  | Slow, tough, hits hard |

- [x] **AC4**: Shots and contact damage use the size of the new types (`EXTRA_RADIUS`).
- [x] **AC5**: The health bar of a tall enemy sits above its frame, not over its face.
- [x] **AC6**: Only the sprites of the current phase are loaded.
- [x] **AC7**: Every boss is slower than the fastest enemy of its horde.

## Details

### Constraints

- The sheets have 2 rows: row 0 faces right and row 1 faces left (`LEFT_ROW` 1).
- For the new types `Y_OFFSET` is `HEIGHT / 2 - 4`, like the bosses, so the feet are level with the feet of the player.
- All types share one pool. `setupEnemy` writes every field, so a pooled entity keeps nothing of its last type.
- A new type needs a definition file and a place in the `enemies` of a phase.

### Out of Scope

- A different AI per type. The shots are in `enemy-shots.md`.
- Spawn weights, or types that appear only after some time.
- Enabling phase 4. Its horde is defined, but the phase stays disabled until it has a boss.

---

## Dependencies

### Feature Dependencies

- `phase-system.md`, `boss-encounter.md`, `enemy-crawler.md`, `enemy-pooling.md`.

### External Dependencies

- `public/enemies/scorpion.png` and `spider.png` (1224×410px, 6 columns × 2 rows), `dragon.png` (2048×512px, 8 columns × 2 rows).

---

## Technical Considerations

### Performance

- Each type adds two draw calls, for its sprites and its shadows.

### Security

- Not applicable.

### Backward Compatibility

- No saved data changes.
- The coin rate still uses the average XP of an apparition and a crawler, so the other kills can pay more than 1 coin (a dragon pays about 2).

---

## API Contract (if applicable)

```text
type PhaseDef = { ..., enemies: readonly EnemyDef[] }

function setupEnemy(eid, def: EnemyDef, x, z, facingLeft): void
```

---

## Glossary

Use glossary anchors to reconnect later maintenance work to the source code that implements this feature.

| Location                                                               | Type     | Description                                              |
| ---------------------------------------------------------------------- | -------- | -------------------------------------------------------- |
| `src/game/core/phases/definitions.ts::ALL_PHASES`                      | constant | The horde of each phase.                                 |
| `src/game/core/enemies/definitions/scorpion.ts::SCORPION`              | constant | Size, animation and stats of the scorpion.               |
| `src/game/core/enemies/definitions/spider.ts::SPIDER`                  | constant | The same for the spider.                                 |
| `src/game/core/enemies/definitions/dragon.ts::DRAGON`                  | constant | The same for the dragon.                                 |
| `src/game/core/enemies/definitions/types.ts::EnemyDef`                 | type     | Fields every enemy type defines.                         |
| `src/game/core/enemies/entity.ts::setupEnemy`                          | function | Turns a pooled entity into an enemy of any type.         |
| `src/game/core/enemies/systems/spawnSystem.ts::createPhaseSpawnSystem` | function | Spawns the horde of the phase.                           |
| `src/game/rendering/createRenderSystem.ts::createRenderSystem`         | function | One instanced mesh per enemy type of the phase.          |
| `src/game/rendering/createEnemyHealthBars.ts::createEnemyHealthBars`   | function | Height of the health bar, from the height of the sprite. |
| `src/game/bossPhase.test.ts`                                           | file     | Tests of the horde of each phase and of boss speed.      |
