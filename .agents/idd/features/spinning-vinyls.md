# Feature: Spinning Vinyls

> **Status**: `complete`

This file is the primary execution and maintenance contract for the feature.

## What

A skill that puts saw-toothed vinyl records in orbit around the player, cutting every enemy they touch.

## Acceptance Criteria

- [x] **AC1**: While the skill is active, records circle the player, evenly spaced, and follow the player.
- [x] **AC2**: A record damages every enemy it touches and is not used up by the hit.
- [x] **AC3**: The same enemy is not hit again before 0.4 of a turn, whatever record touches it.
- [x] **AC4**: The number of records, their size, speed and damage scale with the skill level, as in the table below. No level is worse than the one before it in any stat.
- [x] **AC5**: The reach counts `Enemy.extraRadius`, so bosses are hit at their edge.
- [x] **AC6**: `baseDamage`, `attackSpeed` and `attackRange` apply. `attackSpeed` shortens the turn and the wait between hits. `attackRange` raises the size of the records and, with it, the orbit.
- [x] **AC7**: The records are 3D blades that spin. Their color changes with the level, and they are readable with both cameras.
- [x] **AC8**: The skill appears in the level-up choices with an icon, and its detail shows the values with the bonuses in.
- [x] **AC9**: A restart removes every record. A pause stops them.

| Level                 | 1   | 2    | 3   | 4   | 5   |
| --------------------- | --- | ---- | --- | --- | --- |
| Records               | 2   | 3    | 4   | 5   | 6   |
| Turn time (s)         | 2   | 2    | 1.6 | 1.6 | 1.2 |
| Record radius (units) | 1.8 | 2    | 2.3 | 2.6 | 3   |
| Damage per hit        | 1   | 1.25 | 1.5 | 2   | 3   |

## Details

### Constraints

- State lives only in components (user rule): `Vinyl` holds the stats, angle and level of each record, and `HitCooldown` the wait of each enemy.
- The user chose the skill and its mechanic. The numbers are first proposals and need a playtest.
- The center of a record is 2 record radii away from the player. Six records fit at that distance without overlap.
- Enemies within 1 record radius of the player are in a gap that no record covers. That is the weakness of the skill, next to Force Field. Contact damage reaches 1.5 units, so an enemy that crosses the orbit alive can hurt the player safely.

### Discovery Notes

- The shared collision system releases a projectile on its first hit, so the records do not use it.
- Records of 1.2 units were too small to read with the top-down camera.
- Records leaning outward showed only their edge on the far side, so they lie flat.

### Out of Scope

- Knockback and other status effects.
- A store item for this skill.
- Sound effects, which were removed from the game.

---

## Dependencies

### Feature Dependencies

- `area-skills.md` (shared area damage), `store-item-effects.md`, `run-lifecycle.md`.

### External Dependencies

- None.

---

## Technical Considerations

### Performance

- At most 6 distance checks per enemy in each frame, one per record.
- All records are one instanced mesh and one draw call, without textures.

### Security

- Not applicable.

### Backward Compatibility

- Saves do not change.

---

## API Contract (if applicable)

```text
SKILL_ID.SPINNING_VINYLS = 6
damageAreas(world, areas, damage, claim?): claim(eid) can refuse a hit
```

---

## Glossary

| Location                                                                   | Type      | Description                                      |
| -------------------------------------------------------------------------- | --------- | ------------------------------------------------ |
| `src/game/core/skills/definitions/spinningVinyls.ts::createSpinningVinyls` | function  | Turns the records and damages what they touch.   |
| `src/game/core/skills/components/Vinyl.ts::Vinyl`                          | component | Stats, angle on the orbit and level of a record. |
| `src/game/core/shared/components/HitCooldown.ts::HitCooldown`              | component | Wait of each enemy between two cuts.             |
| `src/game/core/skills/area.ts::damageAreas`                                | function  | Hits each enemy once, if `claim` allows it.      |
| `src/game/rendering/createVinylRender.ts::createVinylRender`               | function  | Draws the records as instanced blades.           |
| `src/game/core/skills/skillIds.ts::SKILL_ID`                               | constant  | Ids of the skills.                               |
| `src/game/core/skills/area.test.ts`                                        | file      | Tests of the area skills, this one included.     |
| `public/skills/spinning_vinyl.png`                                         | file      | Icon of the level-up screen, 4 frames.           |
