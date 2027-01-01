# Feature: Run Lifecycle

> **Status**: `complete`

This file is the primary execution and maintenance contract for the feature.

## What

Rules for how a run moves between playing, level-up, game over, restart and victory, and for what the player keeps when it ends.

## Acceptance Criteria

- [x] **AC1**: Enter restarts the run only from GAME_OVER. During LEVEL_UP it does nothing, and a key pressed earlier never fires later.
- [x] **AC2**: The game over screen has Restart and Return to Menu buttons, so it works without a keyboard.
- [x] **AC3**: Restart begins a fresh run: enemies, spawner, skills, projectiles, orbs, XP, health and position all reset.
- [x] **AC4**: Leveling a skill never makes one of its stats worse.
- [x] **AC5**: Resizing the window updates the camera, renderer and composer, so the image is not stretched.
- [x] **AC6**: Gaining several levels at once opens one level-up choice per level.
- [x] **AC7**: On victory, orbs still on the ground are granted before the run rewards are calculated.
- [x] **AC8**: The pause menu has Resume, Return to Menu, the volume of the music and the resolution. A new resolution shows at once behind the menu.
- [x] **AC9**: Pause, game over and victory share the look of the main menu, each with its own color of sun behind the title, and fit a phone upright or on its side.
- [x] **AC10**: The level-up screen has the same look. Each card shows the skill, its next level or "New", and its stats; a stat that changes shows the old and the new value.
- [x] **AC11**: The first press on a card selects it and says so. The second takes it.
- [x] **AC12**: With every skill at its last level, the level-up screen has a Continue button, so the run is never stuck.

## Details

### Constraints

- Restart happens in place, without a page reload, so the camera mode is kept.
- Pool entities are released, never removed: `createRenderSystem` caches meshes by entity ID.
- Skill upgrade patches are totals relative to the base stats, not increments over the previous level.
- Orbs on the ground are lost on death. Only victory collects them.

### Out of Scope

- Store and attribute effects on gameplay.
- Stopping the loop and workers when leaving the page.

---

## Dependencies

### Feature Dependencies

- `audio.md`, `main-menu.md`, `phase-system.md`, `xp-orbs.md`, `enemy-pooling.md`, `game-bootstrap.md`.

### External Dependencies

- None.

---

## Technical Considerations

### Performance

- Skill systems are created once per page and reused on restart, so restarting does not allocate new pools.

### Security

- Not applicable.

### Backward Compatibility

- No saved data changes.

---

## Glossary

| Location                                                              | Type     | Description                                                  |
| --------------------------------------------------------------------- | -------- | ------------------------------------------------------------ |
| `src/game/systems/gameStateSystem.ts::createGameStateSystem`          | function | Run state transitions and key input.                         |
| `src/game/ui/PlayerHUD.ts::PlayerHUD`                                 | class    | HUD plus pause, game over and victory screens.               |
| `src/game/runLifecycle.ts::restartRun`                                | function | Resets the world to the first frame of a run.                |
| `src/game/runLifecycle.ts::wireRunEndings`                            | function | Death and victory handling, including run rewards.           |
| `src/game/rendering/createRender.ts::createResizer`                   | function | Keeps camera, renderer and composer in sync with the window. |
| `src/game/core/player/levelUpSystem.ts::createLevelUpSystem`          | function | Turns XP into one level per update.                          |
| `src/game/core/orbs/systems/collectSystem.ts::createOrbCollectSystem` | function | Orb pick-up, plus `collectAll()` for victory.                |
| `src/game/ui/overlay.ts::createOverlay`                               | function | Screen of pause, game over and victory.                      |
| `src/game/ui/resolutionControl.ts::createSettings`                    | function | Volume and resolution of the pause menu.                     |
| `src/game/ui/LevelUpModal.ts::LevelUpModal`                           | class    | Skill choices on level-up.                                   |
| `src/game/ui/skillStats.ts::compareStats`                             | function | Stats of a skill now and after the choice.                   |
