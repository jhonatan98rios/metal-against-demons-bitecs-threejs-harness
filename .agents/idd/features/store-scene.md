# Feature: Infernal Music Store Scene

> **Status**: `complete`

This file is the primary execution and maintenance contract for the feature.

## What

Show the store as a 3D music shop in hell, with the 12 items for sale standing on a shelf that can be tapped.

## Acceptance Criteria

- [x] **AC1**: `/store` draws a 3D room with records, CDs, instruments, accessories and the "Infernal Music Store" sign.
- [x] **AC2**: Every item of `STORE_ITEMS` has its own model on the central shelf, in 4 rows of 3.
- [x] **AC3**: Each item has a real button over it, with name and level, that opens the upgrade modal. It works with mouse, touch and keyboard.
- [x] **AC4**: The whole shelf fits the screen on phones (both orientations), tablets and desktop.
- [x] **AC5**: The room, the items and their textures come in one file smaller than 1 MB, and Three.js loads after the page shows.
- [x] **AC6**: Without WebGL, or if the model fails to load, the same buttons show as a plain grid and the store still sells.
- [x] **AC7**: With "reduce motion" on, the camera, fire and embers stay still, and there is no entrance.
- [x] **AC8**: The camera moves a little with the mouse, or with the lean of the phone, the shelf and the room move together, and every item stays on the screen.
- [x] **AC9**: On entering, the camera looks at the floor and turns 90 degrees up to the shelf, slow at both ends. The item buttons show when it arrives.

## Details

### Constraints

- The models are written in code: change `tools/blender/store.py` and build again. Do not edit the `.glb` by hand.
- The light is baked in the textures. A moved object needs a new build, or its shadow stays behind.
- `ITEM_IDS` in `store.py` must follow the ids and the order of `STORE_ITEMS`.
- Only faces that the camera can see are exported. A new camera position needs a new list of `eyes` in `store.py`.
- The entrance turns the camera without moving it, so no hidden face shows up. The floor under the camera is a runtime copy of the floor of the model.
- iPhones only share their lean after a tap and the consent of the visitor. The store asks once per visit, on the first tap. Without consent the camera stays centred.
- The lean needs HTTPS.
- Copy in Portuguese only.

### Out of Scope

- Gameplay effects of the items (see `store-upgrade-modal.md`).
- Walking around the store, sounds and a shopkeeper.

---

## Dependencies

### Feature Dependencies

- `store-upgrade-modal.md`: the modal that a button opens, and the prices.

### External Dependencies

- Three.js `GLTFLoader` and `MeshoptDecoder`.
- Blender 5.2, only to build the model.
- The FreeSerif fonts, only to build the model.

---

## Technical Considerations

### Performance

- Unlit materials, two textures of 2048 pixels, about 13,000 triangles, no shadows and no post-processing.
- The loop is limited to 30 frames per second and the pixel ratio to 2.

### Security

- None: static files only.

### Backward Compatibility

- Saved levels and coins are unchanged.

---

## API Contract (if applicable)

```text
blender -b --factory-startup -P tools/blender/store.py -- public/store/store.glb [preview.png] [--draft]

store.glb: room, shelf, item_<id>, flame_* and glow_* (empties; the scale is the size)
```

---

## Glossary

| Location                                                         | Type      | Description                                        |
| ---------------------------------------------------------------- | --------- | -------------------------------------------------- |
| `app/store/page.tsx::StorePage`                                  | component | Page: coins, purchase and modal.                   |
| `app/store/StoreShelf.tsx::StoreShelf`                           | component | Canvas, item buttons and the fallback grid.        |
| `src/game/rendering/createStoreScene.ts::createStoreScene`       | function  | Loads and draws the model, and places the buttons. |
| `src/game/rendering/createStoreFire.ts::createStoreFire`         | function  | Flames, halos and embers.                          |
| `src/game/rendering/storeCamera.ts::frameStore`                  | function  | Keeps the shelf on the screen at any size.         |
| `src/game/rendering/storeMotion.ts::trackVisitor`                | function  | Follows the mouse and the lean of the phone.       |
| `src/game/rendering/createStoreEntrance.ts::createStoreEntrance` | function  | Floor under the camera, seen on entering.          |
| `tools/blender/store.py::main`                                   | function  | Models, lights, bakes and exports the store.       |
| `tools/blender/store_kit.py::bake`                               | function  | Turns the Cycles light into one texture.           |
| `public/store/store.glb`                                         | file      | The built model.                                   |
