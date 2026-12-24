# Feature: Audio

> **Status**: `complete`

This file is the primary execution and maintenance contract for the feature.

## What

Metal music and sound effects during a run, with volume settings, and without any audio file in the repository.

## Acceptance Criteria

- [x] Music loops while the game is played, is quieter during a level-up, and is silent on pause, game over and victory.
- [x] Every skill shot, enemy hit, enemy death, orb and hit taken has a sound; so do level-up, game over and victory.
- [x] However many enemies are hit in one frame, each sound plays once, with a minimum gap between repeats.
- [x] Sound starts with the first click, tap or key press, and stops while the tab is hidden.
- [x] Music volume, effects volume and mute are set on `/config` and kept between visits; the HUD has a mute button.
- [x] Leaving the game closes the audio context.

## Details

### Constraints

- `core/` never touches the audio API. It calls `requestSound`, and the audio layer drains the requests once per frame.
- Sounds are computed as samples at 22050 Hz, after the first frame, one per task. The music is rendered in layers so no single task blocks a phone for long.
- Samples are kept for the whole visit, so a second game does not render them again.

### Out of Scope

- One song per phase.
- Sounds placed in space.
- Menu sounds.

---

## Dependencies

### Feature Dependencies

- `run-lifecycle.md`: game states and teardown.

### External Dependencies

- Web Audio API.

---

## Technical Considerations

### Performance

- The render of the samples runs on the main thread, once per visit.

### Security

- No external request.

### Backward Compatibility

- Settings are stored in `localStorage` under `mad-audio`. Missing or invalid values fall back to the defaults.

---

## Glossary

Use glossary anchors to reconnect later maintenance work to the source code that implements this feature.

| Location                                            | Type      | Description                                  |
| --------------------------------------------------- | --------- | -------------------------------------------- |
| `src/game/core/shared/soundEvents.ts::requestSound` | function  | How game rules ask for a sound.              |
| `src/game/core/shared/soundEvents.ts::drainSounds`  | function  | Hands the requests of a frame to the player. |
| `src/game/audio/createAudio.ts::createAudio`        | function  | Mixer, effects, music, unlock and teardown.  |
| `src/game/audio/effects.ts::renderEffect`           | function  | Samples of one effect.                       |
| `src/game/audio/music.ts::mixMusic`                 | function  | The eight bars of the song.                  |
| `src/game/audio/synth.ts::renderTone`               | function  | Base of every sound.                         |
| `src/game/audio/settings.ts::loadAudioSettings`     | function  | Saved volumes and mute.                      |
| `app/config/page.tsx::ConfigPage`                   | component | Volume settings page.                        |
