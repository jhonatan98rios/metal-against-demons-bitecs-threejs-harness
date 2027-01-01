# Feature: Main Menu

> **Status**: `complete`

This file is the primary execution and maintenance contract for the feature.

## What

The first page of the game: its title over the art of the videos, the levels, the way to the other pages, the volume of the music and the resolution of the game.

## Acceptance Criteria

- [x] **AC1**: The background is the road and the giant sun of the level 1 video, with sparks rising.
- [x] **AC2**: Each level is a card with its map, its boss, its name and its description. The boss walks while the card is hovered or focused.
- [x] **AC3**: A completed level says "Cleared". A locked one is dark, says "Locked" and cannot be opened.
- [x] **AC4**: The volume of the music and mute are in the menu. They are the same settings as on `/config`, and are kept between visits.
- [x] **AC5**: Moving the slider also takes the mute off.
- [x] **AC6**: The player level, with its XP, leads to `/player`. Store and Settings have their own buttons.
- [x] **AC7**: The whole menu fits without vertical scroll on a desktop, on a phone and on a phone on its side. Cards that do not fit side by side scroll sideways.
- [x] **AC8**: With reduced motion on in the system, sparks and boss stay still.
- [x] **AC9**: On a phone held upright, the levels are a carousel with one card in the middle, and bars below show how many there are and jump to one. There is no scrollbar.
- [x] **AC10**: The carousel opens at the next level to play. Its card has a "Play" button and its boss walks, because a phone has no hover.
- [x] **AC11**: A tap on a card at the edge brings it to the middle; only the card in the middle starts its level.
- [x] **AC12**: On a phone held upright, the Store button shows the coins of the player.
- [x] **AC13**: The resolution is in the menu: Auto, 50%, 75% and Native. It is the same setting as in the pause menu, and is kept between visits.

## Details

### Constraints

- The art is a frame of `public/videos/phase-1.mp4`, saved as `public/menu/road.jpg`. It is enlarged a little so that the guitarist stays behind the cards.
- The boss comes from the boss definition of the phase, so a new boss shows up by itself.
- Colors come from the videos: purple night and orange outline. They are in `app/globals.css`, and the fonts in `app/layout.tsx`, because the pause menu uses them too.

- The query of the carousel (640 px wide at most, upright) is both in `Levels.tsx` and in `menu.module.css`. Keep them equal.

### Out of Scope

- A song in the menu: the user wants it silent. The volume is heard once a level starts.
- The look of the store, player and config pages.

---

## Dependencies

### Feature Dependencies

- `phase-system.md`: phases, and which ones are unlocked.
- `audio.md`: audio settings.
- `horde-performance.md`: what each resolution does.
- `cutscenes.md`: the opening video comes before the menu.
- `fullscreen.md`: opening a level asks for fullscreen.

### External Dependencies

- New Rocker and Barlow Condensed, from Google Fonts. `next/font` downloads them at build time and the site serves them itself.

---

## Technical Considerations

### Performance

- The sparks move only `transform` and `opacity`.

### Security

- Not applicable.

### Backward Compatibility

- The resolution is saved under `mad-resolution`. A missing or unknown value means Auto.

---

## Glossary

Use glossary anchors to reconnect later maintenance work to the source code that implements this feature.

| Location                                    | Type      | Description                                         |
| ------------------------------------------- | --------- | --------------------------------------------------- |
| `app/menu/Menu.tsx::Menu`                   | component | The page: plates, title, levels and volume.         |
| `app/menu/Levels.tsx::Levels`               | component | The levels, and the carousel of a phone.            |
| `app/menu/LevelCard.tsx::LevelCard`         | component | One level, with its map and boss.                   |
| `app/menu/MusicVolume.tsx::MusicVolume`     | component | Volume slider and mute button.                      |
| `app/menu/Resolution.tsx::Resolution`       | component | Resolution buttons.                                 |
| `src/game/ui/resolution.module.css`         | file      | Look of the resolution, shared with the pause menu. |
| `app/menu/menu.module.css`                  | file      | Colors, layout and animations.                      |
| `src/game/ui/volume.module.css`             | file      | Look of the volume, shared with the pause menu.     |
| `app/useAudioSettings.ts::useAudioSettings` | function  | Audio settings, for the menu and `/config`.         |
