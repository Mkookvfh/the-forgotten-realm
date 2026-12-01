# Ghost GLB enemy asset

Place the supplied model at:

`public/assets/models/ghost.glb`

The game loads this file through Vite's `BASE_URL`, so it works on both the GitHub Pages subpath and the Android build.

The current uploaded GLB is a static mesh (27,284 vertices) and does not contain a skeleton, skin, or animation clips. The game adds procedural whole-model idle, float, walk-bob, attack-lunge, hurt-recoil, and death-fade animations. These animate the model's root; they do not bend its limbs like a rigged skeletal animation.

If the file is absent or fails to load, the wraith keeps its existing sprite as a safe fallback.
