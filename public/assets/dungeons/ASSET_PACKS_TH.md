# Asset packs already stored in this repository

This project build uses the ZIP archives already committed under
`public/assets/dungeons/`. It does **not** download or require
`KayKit_Dungeon_Pack_1.1_FREE.zip` or a GitHub Release.

## Assets used by the current build

- `kenney_skyboxes.zip` — the build script extracts the five panoramic PNGs
  into `public/assets/skyboxes/kenney/`. The game blends the day, morning and
  night panoramas into its existing procedural sky, while keeping the live
  sun, moon and stars.
- `KayKit_Skeletons_1.1_FREE.zip` — the build script extracts only
  `Skeleton_Minion.glb` for the character model loader. If the model is absent,
  the game's existing fallback remains available.
- `kenney_retro-textures-fantasy.zip` — the build script extracts the image
  files and writes an asset manifest for future material integration.
- The existing world chunks and Craftpix environment archive continue to be
  prepared by the Android build workflow.

## Build behavior

The source ZIP files stay in GitHub. The workflow unpacks selected files only
inside its temporary runner, then Vite copies the prepared runtime assets into
the web build and Android assets. No extra Release upload is required.

Kenney Skyboxes are released under CC0. The preparation script keeps the
included text/license files in the prepared asset folder.
