# Feature: Store Item Effects And Player Attributes

> **Status**: `complete`

This file is the primary execution and maintenance contract for the feature.

## What

Make the player level and every store item raise player stats that change the run.

## Acceptance Criteria

- [x] **AC1**: Each of the 12 items raises its own stat, as in the table below. No two items share a stat.
- [x] **AC2**: `health`, `baseDamage`, `attackSpeed`, `attackRange`, `movementSpeed` and `luck` all change the run. They come from the base value, the player level and the items; there are no attribute points.
- [x] **AC3**: The item for the damage of all skills gives 5% per level; each item for one skill gives 15%.
- [x] **AC4**: `luck` raises the XP of each orb. It is not an item drop chance.
- [x] **AC5**: The modal shows the bonus now and after the purchase. The player page only displays: final value and the bonus of the level and of the store for each attribute, with a link to the store.
- [x] **AC6**: The level-up choices show damage, interval and range with the bonuses in.
- [x] **AC7**: Each player level above 1 raises the six attributes by itself: +5 HP, +1% movement speed and +2% for the others. It gives no coins, so the game can be played without buying anything.
- [x] **AC8**: A restart uses the level reached at the end of the previous run, without a page reload.

| Item id      | Stat                 | Per level |
| ------------ | -------------------- | --------- |
| `guitar`     | `baseDamage`         | +5%       |
| `sticks`     | `attackSpeed`        | +5%       |
| `cable`      | `attackRange`        | +5%       |
| `metronome`  | `movementSpeed`      | +3%       |
| `headphones` | `health`             | +10 HP    |
| `score`      | `luck`               | +5%       |
| `pick`       | `holyBoltDamage`     | +15%      |
| `distortion` | `vampireHordeDamage` | +15%      |
| `amp`        | `skyfallDamage`      | +15%      |
| `strings`    | `pickupRadius`       | +10%      |
| `tuner`      | `coins`              | +5%       |
| `strap`      | `dodge`              | +2%       |

## Details

### Constraints

- Level and items add to the base value. The damage of a skill is `skill × baseDamage × skill item`.
- An item for one skill must stay stronger per level than the one for all skills (user decision).
- A player level gives less than one level of the item of the same stat.
- Systems keep the object of `getRunStats(world)` and read its fields when used, because a restart refreshes it.
- Coins come from the run XP, so `luck` also raises coins.
- Rewards are rounded, so the save holds whole XP and coins.

### Out of Scope

- Item drops, critical hits and damage reduction.
- A visual or sound for a dodge.

---

## Dependencies

### Feature Dependencies

- `store-upgrade-modal.md`, `player-entity.md`, `xp-orbs.md`, `run-lifecycle.md`.

### External Dependencies

- None.

---

## Technical Considerations

### Performance

- A few `localStorage` reads when a run starts and when a level-up opens. None per frame.

### Security

- Not applicable.

### Backward Compatibility

- Item ids and levels in old saves are kept, and start to count. Attribute points and attributes in old saves are ignored.

---

## API Contract (if applicable)

```text
loadRunStats(): Record<ItemStat, number>      // from the save, for the menus
getRunStats(world): Record<ItemStat, number>  // of the current run
refreshRunStats(world): void                  // on restart
boostSkill(skill, run, damageStat?): skill with damage and interval changed
```

---

## Glossary

| Location                                                                        | Type      | Description                             |
| ------------------------------------------------------------------------------- | --------- | --------------------------------------- |
| `src/game/core/player/runStats.ts::loadRunStats`                                | function  | Base plus level plus items.             |
| `src/game/core/player/runStats.ts::BASE_STATS`                                  | constant  | Stats without items.                    |
| `app/player/page.tsx::PlayerPage`                                               | component | Displays the attributes.                |
| `src/game/core/player/runStats.ts::levelBonus`                                  | function  | Bonus of the player level.              |
| `src/game/core/player/runStats.ts::getRunStats`                                 | function  | Stats of the run in a world.            |
| `src/game/core/player/runStats.ts::refreshRunStats`                             | function  | Reads the stats again on restart.       |
| `src/game/runLifecycle.ts::restartRun`                                          | function  | Calls the refresh.                      |
| `src/game/core/player/runStats.ts::boostSkill`                                  | function  | Applies the stats to a skill.           |
| `src/game/core/store/upgrades.ts::STORE_ITEMS`                                  | constant  | Stat and bonus per level of each item.  |
| `src/game/core/store/upgrades.ts::formatItemBonus`                              | function  | The bonus as text for the modal.        |
| `src/game/core/player/meta.ts::grantRunRewards`                                 | function  | Pays XP and coins, with the coin bonus. |
| `src/game/core/orbs/systems/collectSystem.ts::createOrbCollectSystem`           | function  | Applies `luck`.                         |
| `src/game/core/orbs/systems/magnetSystem.ts::createOrbMagnetSystem`             | function  | Applies `pickupRadius`.                 |
| `src/game/core/enemies/systems/playerDamageSystem.ts::createPlayerDamageSystem` | function  | Applies `dodge`.                        |
| `src/game/core/player/runStats.test.ts`                                         | file      | Tests of the stats and of their use.    |
