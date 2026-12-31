# Feature: Audio

> **Status**: `complete`

This file is the primary execution and maintenance contract for the feature.

## What

One song per map, and volume settings. The game has no sound effects.

## Acceptance Criteria

- [x] Each map loops its own song, set by the `music` field of its phase. If the file fails to load, the game runs in silence.
- [x] The song plays only while the game is played. Pause, level-up, game over and victory pause it, and it goes on from the same point.
- [x] Nothing but the music makes a sound: no effect for shots, hits, deaths, orbs, level-up, game over or victory.
- [x] The music starts with the first click, tap or key press, and stops while the tab is hidden.
- [x] Music volume and mute are set in the pause menu, in the main menu and on `/config`, and kept between visits; the HUD has a mute button.
- [x] The pause menu and the HUD button always show the same setting. Moving the slider takes the mute off.
- [x] Leaving the game closes the audio context.
- [x] `/config` credits the artist and links to the license of the songs.

## Details

### Constraints

- `core/` never touches the audio API.
- The synthesized effects were removed on 2026-12-31, by the user's choice, once the songs were in.
- The music is never synthesized: a generated song was tried and rejected. The user picks the file.
- The songs are MP3, about 135 kb/s, in `public/themes/`. Their source and license are in `assets/music/CREDITS.md`.
- The license is CC BY-NC-SA 3.0: the credit must stay, and it does not cover commercial use.
- The song is streamed by an audio element, not decoded whole into memory.

### Out of Scope

- Music in the main menu, the store and the videos. The user wants the main menu silent.
- Sound effects of any kind.

---

## Dependencies

### Feature Dependencies

- `run-lifecycle.md`: game states and teardown.
- `phase-system.md`: phase definitions.
- `main-menu.md`: volume control of the menu.

### External Dependencies

- Web Audio API.

---

## Technical Considerations

### Performance

- The song is streamed, so it does not hold up the start of the game.

### Security

- The music files are served by the game itself.

### Backward Compatibility

- Settings are stored in `localStorage` under `mad-audio`. Missing or invalid values fall back to the defaults. An `effects` volume saved by an older version is ignored.

---

## Glossary

Use glossary anchors to reconnect later maintenance work to the source code that implements this feature.

| Location                                            | Type      | Description                               |
| --------------------------------------------------- | --------- | ----------------------------------------- |
| `src/game/audio/createAudio.ts::createAudio`        | function  | Music, volume, unlock and teardown.       |
| `src/game/audio/settings.ts::loadAudioSettings`     | function  | Saved volume and mute.                    |
| `src/game/core/phases/definitions.ts::PhaseDef`     | type      | `music` field, the song of each map.      |
| `app/config/page.tsx::ConfigPage`                   | component | Volume settings page and music credits.   |
| `app/useAudioSettings.ts::useAudioSettings`         | function  | Reads and changes the settings on a page. |
| `src/game/ui/volumeControl.ts::createVolumeControl` | function  | Volume and mute in the pause menu.        |
