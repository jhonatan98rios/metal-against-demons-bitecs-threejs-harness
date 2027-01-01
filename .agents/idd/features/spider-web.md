# Feature: Spider Web

> **Status**: `complete`

This file is the primary execution and maintenance contract for the feature.

## What

Spiders shoot webs that make the player walk slower for a moment, so running in a straight line is no longer safe.

## Acceptance Criteria

- [x] **AC1**: A spider between 20 and 35 units from the player can shoot a web. Other enemies never shoot.
- [x] **AC2**: At most 3 webs exist at the same time, whatever the number of spiders. The limit is the size of the pool: a new web needs a free slot.
- [x] **AC3**: Two webs never start less than 1.5 s apart.
- [x] **AC4**: A web waits 0.5 s in place before it flies. That is the warning.
- [x] **AC5**: A web flies in a straight line to where the player will be if they keep their direction, at 1.4 times the current speed of the player. It catches a player who runs straight and misses one who changes direction.
- [x] **AC6**: A hit makes the player walk 70% slower for 2 s. It does no damage, and the skills still fire.
- [x] **AC7**: The slow never adds up: a web that hits during it, or in the 3 s after it, changes nothing.
- [x] **AC8**: The slow is visible with both cameras: the web stays on the player, and covers the screen in first person.
- [x] **AC9**: A restart removes the webs, the slow and the immunity. A pause stops them.

## Details

### Constraints

- The user chose a slow that does not add up. A hold of 1 s was tried first and killed the player too fast.
- The user chose a pool of fixed size, separate from the projectiles of the player, as the limit of attacks.
- State lives only in components (user rule): `EnemyProjectile`, `ShotTimer`, `Slow`, and `Player.moveX/moveZ`.
- The web that slows the player keeps its slot until the slow ends.
- `dodge` applies. A web that is dodged, or that hits an immune player, is used up.
- A phase has one type of shot: the first `PROJECTILE` found in its `enemies`.
- The numbers are first proposals and need a playtest.

### Discovery Notes

- `Projectile` hits enemies through the shared collision system, so enemy shots have their own component.
- The character controller always sets the `Velocity` of the player to 0, so the real movement is measured in `Player.moveX/moveZ`.
- A web from 35 units needs about 5.6 s to reach a player who runs straight away from it. `FLIGHT_S` must stay above that.

### Out of Scope

- The venom of the scorpion. The user does not want both types of shot on the same map, so the scorpion must leave phase 3 when it gets one.
- Shots of the bosses, and webs that stop at obstacles.
- Changes to where and how fast the horde spawns.

---

## Dependencies

### Feature Dependencies

- `horde-roster.md`, `character-controller.md`, `worker-pool.md` (moves the webs), `run-lifecycle.md`.

### External Dependencies

- `public/enemies/web.png` (128×32px, 4 columns × 1 row). A placeholder made for this feature.

---

## Technical Considerations

### Performance

- The horde is searched only while the timer is over and a slot is free.

### Security

- Not applicable.

### Backward Compatibility

- No saved data changes.

---

## API Contract (if applicable)

```text
EnemyDef.PROJECTILE?: EnemyProjectileDef
createEnemyProjectiles(world, enemies): { update(dt), reset() }
```

---

## Glossary

Use glossary anchors to reconnect later maintenance work to the source code that implements this feature.

| Location                                                                                | Type      | Description                                   |
| --------------------------------------------------------------------------------------- | --------- | --------------------------------------------- |
| `src/game/core/enemyProjectiles/index.ts::createEnemyProjectiles`                       | function  | Connects the pool and the systems of a phase. |
| `src/game/core/enemyProjectiles/definitions/web.ts::WEB`                                | constant  | Every number of the web. Tune here.           |
| `src/game/core/enemyProjectiles/definitions/types.ts::EnemyProjectileDef`               | type      | Fields every enemy shot defines.              |
| `src/game/core/enemyProjectiles/components/EnemyProjectile.ts::EnemyProjectile`         | component | Windup of a shot, and if it is on the player. |
| `src/game/core/enemyProjectiles/components/ShotTimer.ts::ShotTimer`                     | component | Wait shared by all the spiders.               |
| `src/game/core/enemyProjectiles/entity.ts::createEnemyProjectile`                       | function  | Creates a shot for the pool.                  |
| `src/game/core/enemyProjectiles/pool/enemyProjectilePool.ts::createEnemyProjectilePool` | function  | Fixed number of shots.                        |
| `src/game/core/enemyProjectiles/systems/shootSystem.ts::createShootSystem`              | function  | Picks the spider that shoots.                 |
| `src/game/core/enemyProjectiles/systems/flightSystem.ts::createFlightSystem`            | function  | Launch, hit and end of a shot.                |
| `src/game/core/enemyProjectiles/aim.ts::aimAhead`                                       | function  | Velocity that meets a moving target.          |
| `src/game/core/player/slow.ts::Slow`                                                    | component | Slow and immunity of the player.              |
| `src/game/gameplay/characterController.ts::createCharacterController`                   | function  | Walks slower during a slow.                   |
| `src/game/ui/FirstPersonOverlay.ts::createFirstPersonOverlay`                           | function  | Web over the screen in first person.          |
| `src/game/core/enemyProjectiles/web.test.ts`                                            | file      | Tests of the webs.                            |
