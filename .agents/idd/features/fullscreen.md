# Feature: Fullscreen

> **Status**: `complete`

This file is the primary execution and maintenance contract for the feature.

## What

The game takes the whole screen when a run starts, so the browser bars do not cover the arena on phones.

## Acceptance Criteria

- [x] Choosing a phase in the menu starts the run in fullscreen.
- [x] Leaving fullscreen during a run pauses the game.
- [x] Resume, Restart and picking an upgrade bring fullscreen back.
- [x] Returning to the menu leaves fullscreen.
- [x] In a browser without fullscreen support, or when it refuses, the game runs as before.

## Details

### Constraints

- Browsers only allow fullscreen inside a user gesture, so it is requested by the click itself, never by the game loop or on page load.
- The whole document goes fullscreen, not the canvas. The document survives the move from the menu to the game, and the HUD is outside the canvas.
- In fullscreen, Esc and the Android back gesture leave fullscreen before the page hears about them. That is why leaving it pauses.

### Out of Scope

- Fullscreen on the menu, store and settings pages.
- A fullscreen button or setting.
- Fullscreen after opening a phase by its address or reloading it: there is no gesture. It comes with the next Resume.
- Locking the screen orientation.

---

## Dependencies

### Feature Dependencies

- `phase-system.md`: phase cards of the menu.
- `run-lifecycle.md`: pause, restart and teardown.

### External Dependencies

- Fullscreen API of the browser.

---

## Technical Considerations

### Performance

- None. The renderer already follows the window size.

### Security

- None.

### Backward Compatibility

- Safari on iPhone may not support fullscreen for pages. The game keeps the browser bars there.

---

## Glossary

Use glossary anchors to reconnect later maintenance work to the source code that implements this feature.

| Location                                      | Type      | Description                                 |
| --------------------------------------------- | --------- | ------------------------------------------- |
| `src/game/ui/fullscreen.ts::enterFullscreen`  | function  | Asks for fullscreen inside a gesture.       |
| `src/game/ui/fullscreen.ts::onFullscreenExit` | function  | Reports when fullscreen ends.               |
| `app/page.tsx::LevelCard`                     | component | Requests fullscreen when a phase is chosen. |
| `src/game/main.ts::setupHud`                  | function  | Requests fullscreen again on resume.        |
