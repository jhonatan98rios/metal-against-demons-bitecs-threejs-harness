# Feature: Cutscenes

> **Status**: `complete`

This file is the primary execution and maintenance contract for the feature.

## What

Two videos tell the start of the story: one when the site is opened for the first time, and one when level 1 is played.

## Acceptance Criteria

- [x] **AC1**: The opening video plays by itself on the first visit to the menu, before the menu appears.
- [x] **AC2**: The opening video cannot be skipped. Reloading the page starts it again.
- [x] **AC3**: When it ends, `mad-intro-seen` is saved as `true` in `localStorage`, and it never plays again in that browser.
- [x] **AC4**: The video of level 1 plays each time level 1 is opened from the menu or by its address. Restart inside the run does not replay it.
- [x] **AC5**: The video of level 1 has a Skip button, which also answers to Enter and Space.
- [x] **AC6**: The game starts only after the video ends or is skipped, so no playing time is lost.
- [x] **AC7**: If a video fails to load, the player goes on to the menu or the game. A failed opening video does not count as seen.
- [x] **AC8**: If the browser refuses to start the video by itself, a Play button appears.

## Details

### Constraints

- The videos have no sound. That is why browsers let them start without a click. A video with sound would need a click first.
- A phase gets a video with the `cutscene` field of its definition.
- The menu is not rendered under the opening video, so the keyboard cannot reach it.

### Out of Scope

- Sound, subtitles, and a way to watch the opening video again.
- The opening video on other pages opened by their address (store, player, config, a level).
- Videos for the other levels.

---

## Dependencies

### Feature Dependencies

- `phase-system.md`: phase definitions and the game route.
- `fullscreen.md`: the click on the level card already asked for fullscreen, so the video of level 1 fills the screen.

### External Dependencies

- `public/videos/intro.mp4` (54.6 s, 9.8 MB) and `public/videos/phase-1.mp4` (25 s, 7.5 MB): H.264, 1280×720.

---

## Technical Considerations

### Performance

- The videos are streamed, and only when they are shown.

### Security

- Not applicable. The site serves the files itself.

### Backward Compatibility

- Players with saved progress see the opening video once, because the flag is new.

---

## Glossary

Use glossary anchors to reconnect later maintenance work to the source code that implements this feature.

| Location                                           | Type      | Description                                         |
| -------------------------------------------------- | --------- | --------------------------------------------------- |
| `app/Cutscene.tsx::Cutscene`                       | component | Plays a video over the page, with an optional Skip. |
| `app/page.tsx::Home`                               | component | Opening video on the first visit, then the menu.    |
| `app/scenes/phase-1/page.tsx::GameScene`           | component | Video of the phase, then the game.                  |
| `src/game/core/phases/definitions.ts::PhaseDef`    | type      | `cutscene` field.                                   |
| `src/game/core/progress/storage.ts::isIntroSeen`   | function  | Reads the saved flag.                               |
| `src/game/core/progress/storage.ts::markIntroSeen` | function  | Saves the flag.                                     |
