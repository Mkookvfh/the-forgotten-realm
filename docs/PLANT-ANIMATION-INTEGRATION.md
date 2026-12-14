# Plant animation integration

The game now has an optional instanced plant-animation renderer. It expects the atlas image at:

`public/assets/vegetation/plant-atlas.webp`

The uploaded source archive contained 730 RGBA PNG frames in 13 sequences. They were packed into a 12-column atlas with 64 x 64 cells (768 x 4096 pixels) and WebP alpha transparency. The runtime frame ranges are mirrored in `src/vegetation/plant-animation-field.js`; `plant-atlas.json` is the human-readable asset manifest.

## Install the generated atlas

1. Download `plant-atlas-for-github.zip`.
2. Extract it at the repository root so its `public/assets/vegetation/` path is preserved.
3. Keep the filename exactly `plant-atlas.webp`.
4. Run `npm test` and `npm run build`, then check the game on Android.

The renderer intentionally fails soft if the optional WebP is missing: the existing world and grass continue to run, but the new animated plants remain hidden.

## Runtime behavior

- Uses one instanced draw call for all decorative plant sprites in the currently streamed vegetation tiles.
- Uses 10 frames per second with per-instance phase offsets so plants do not move in sync.
- Selects plant groups by biome and rebuilds the instance batch when vegetation tiles stream in or out.
- Existing procedural grass uses the shared `VEGETATION_CONFIG.wind` direction, speed, and strength.
- Streamed foliage materials receive a small vertex-shader sway only when their material names identify leaves, foliage, bushes, plants, or canopy.

## Compatibility notes

The atlas uses transparent WebP and 64-pixel cells to keep mobile texture memory modest. The image is 768 x 4096 pixels; devices with a WebGL maximum texture size below 4096 will not display this atlas. In that case, split the atlas into smaller regional textures before release.

Tree sway depends on the GLB exporter retaining descriptive foliage material names. If the source model uses generic material names, those meshes will remain static; inspect the loaded GLB material names before widening the matcher, so trunks and buildings are not accidentally animated.


## Source rights

The supplied ZIP contains PNG frames but no README or license file. Technical compatibility does not establish permission to redistribute the artwork in a public repository; verify the asset license before committing the WebP atlas to the public project.
