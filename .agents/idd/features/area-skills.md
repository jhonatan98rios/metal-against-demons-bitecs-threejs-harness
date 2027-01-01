# Feature: Area Skills (Hellfire Trail And Force Field)

> **Status**: `complete`

This file is the primary execution and maintenance contract for the feature.

## What

Bring back two area skills of the old game: flames the player leaves on the ground, and a field around the player that hurts nearby enemies.

## Acceptance Criteria

### Hellfire Trail

- [x] **AC1**: Every X seconds a flame appears at the feet of the player. It stays where it was dropped for Y seconds, then disappears.
- [x] **AC2**: Every enemy touching a flame takes the damage per second of the skill, applied in ticks of 0.5 s. The damage stops when the enemy leaves the flame.
- [x] **AC3**: An enemy touching several flames takes the damage of only one.
- [x] **AC4**: A hit does not remove the flame.

### Force Field

- [x] **AC5**: While the skill is active, a field follows the player. Every X seconds, every enemy inside radius Y takes damage.
- [x] **AC6**: The field is drawn as a see-through magic sphere around the player, with the same radius as the damage. A wave runs down it at each hit, and its color changes with the level.

### Both

- [x] **AC7**: X and Y scale with the skill level, as in the tables below. No level is worse than the one before it in any stat.
- [x] **AC8**: The reach counts `Enemy.extraRadius`, so bosses are hit at their edge.
- [x] **AC9**: `baseDamage`, `attackSpeed` and `attackRange` apply. `attackSpeed` shortens the flame drop interval and the field interval, but not the 0.5 s flame tick. `attackRange` raises the flame radius and the field radius.
- [x] **AC10**: Both appear in the level-up choices with an icon, and their detail shows the values with the bonuses in.
- [x] **AC11**: A restart removes every flame and the field.
- [x] **AC12**: Each level of Hellfire Trail uses its own sprite sheet from the old game.
- [x] **AC13**: The player and the enemies stay readable through the field, also with the first-person camera inside it.

| Hellfire Trail level  | 1   | 2   | 3    | 4    | 5   |
| --------------------- | --- | --- | ---- | ---- | --- |
| Drop interval, X (s)  | 1   | 1   | 0.75 | 0.75 | 0.5 |
| Flame duration, Y (s) | 5   | 6   | 7    | 8    | 12  |
| Flame radius (units)  | 1.5 | 2   | 2.5  | 3    | 3.5 |
| Damage per second     | 1   | 1.5 | 2    | 3    | 4   |

| Force Field level      | 1   | 2    | 3   | 4   | 5   |
| ---------------------- | --- | ---- | --- | --- | --- |
| Damage interval, X (s) | 1   | 1    | 0.8 | 0.8 | 0.6 |
| Radius, Y (units)      | 5   | 6    | 6.5 | 8   | 10  |
| Damage per hit         | 0.5 | 0.75 | 1   | 1.5 | 2   |

## Details

### Constraints

- The mechanics and the scaling by level come from the user.
- The flame intervals and durations come from the old game, except the duration at level 2 (5 s there), raised so that every level improves X or Y. The field radii follow the proportions of the old sprite sizes.
- Damage, flame radius and field interval are first proposals for the balance of this game. They need a playtest.
- The old game hit only the first enemy found in each area. Here every enemy in the area is hit.
- No lasting burn: the damage exists only during contact.
- State lives only in components (user rule). The systems keep entity ids and the pools of free entities, nothing else.

### Discovery Notes

- Old source: sibling repository `metal-against-demons-web`, `src/application/entities/skills/Managers/FireWalk/` and `Managers/ForceField/`.
- The sheets in `public/skills/` are the old ones with a stronger alpha: the sprite material cut the soft pixels of the flames.
- Old sprites: `public/img/skills/fire_walk_1..5.png` (4 frames in levels 1 to 3, 6 in levels 4 and 5) and `force_field_1..5.png` (4 frames). `fire_walk_1.png` is 193 px wide, 1 px more than 4 frames of 48.
- This repository has an unused `public/force_field_1.png` (960×240, 4 frames), larger than the old one.
- The shared collision system releases a projectile on its first hit, so neither skill can register a pool in it. Skyfall already does its own area damage.
- The old field sprites drawn flat on the ground looked like a carpet (user feedback), so the field is a sphere with a shader. Only `force_field_5.png` is kept, as the icon.

### Out of Scope

- Burn, slow, knockback and other status effects.
- Store items for these two skills.
- A limit of active skills per run (proposed, not decided by the user).
- Sound effects, which were removed from the game.

---

## Dependencies

### Feature Dependencies

- `store-item-effects.md`, `run-lifecycle.md`, `sprite-rendering.md`, `horde-performance.md`.

### External Dependencies

- None.

---

## Technical Considerations

### Performance

- Query the enemies once per damage tick, not once per flame and not every frame.
- Flames come from a fixed pool. If it is empty, the oldest flame is reused.
- The field is one sphere and one draw call, without textures. The damage stays a distance check on the ground plane.
- Flame pools are made per level, when the level is reached; old flames keep their look.

### Security

- Not applicable.

### Backward Compatibility

- Saves do not change.
- `boostSkill` accepts a skill without a store item of its own.

---

## API Contract (if applicable)

```text
SKILL_ID.HELLFIRE_TRAIL = 4
SKILL_ID.FORCE_FIELD = 5
areaStatsAt(base, upgrades, level): stats with the level and store bonuses in
damageAreas(world, areas, damage): void
```

---

## Glossary

| Location                                                                 | Type      | Description                                    |
| ------------------------------------------------------------------------ | --------- | ---------------------------------------------- |
| `src/game/core/skills/definitions/hellfireTrail.ts::createHellfireTrail` | function  | Drops, ages and damages with the flames.       |
| `src/game/core/skills/definitions/forceField.ts::createForceField`       | function  | The field that follows the player.             |
| `src/game/core/skills/area.ts::areaStatsAt`                              | function  | Stats of a level with the run bonuses.         |
| `src/game/core/skills/area.ts::damageAreas`                              | function  | Hits each enemy once, whatever the overlap.    |
| `src/game/core/skills/area.ts::tickTimer`                                | function  | Interval timer kept in a component field.      |
| `src/game/core/skills/area.ts::writeStats`                               | function  | Writes the stats of a level into a component.  |
| `src/game/core/skills/components/FlameTrail.ts::FlameTrail`              | component | Stats, timers and level of Hellfire Trail.     |
| `src/game/core/skills/components/Flame.ts::Flame`                        | component | Radius and level of a flame on the ground.     |
| `src/game/core/skills/components/Aura.ts::Aura`                          | component | Stats, level and time since the last hit.      |
| `src/game/rendering/createAuraRender.ts::createAuraRender`               | function  | Draws the field as a sphere, with its shader.  |
| `src/game/core/skills/skillIds.ts::SKILL_ID`                             | constant  | Ids of the skills.                             |
| `src/game/core/skills/area.test.ts`                                      | file      | Tests of both skills.                          |
| `public/skills/`                                                         | folder    | Flame sheets of each level and the field icon. |
