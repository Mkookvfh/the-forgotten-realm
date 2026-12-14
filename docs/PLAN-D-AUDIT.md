# Plan D — Complete Overhaul Audit

Audit date: 2026-12-15
Repository: Mkookvfh/the-forgotten-realm
Base branch: main
Audited commit: 78130d52096b1ac26ab28086e4d54f4db042a59a

## Safety rules for this overhaul

- Preserve existing gameplay, save compatibility, and mobile controls.
- Do not replace large systems wholesale.
- Work in small, reviewable phases on this branch.
- Run the automated test suite and relevant builds after each meaningful change.
- Do not describe a feature as tested on a physical Android device unless a real-device playtest was performed.

## Baseline verification

The GitHub Actions runs associated with the audited commit completed successfully:

- Deploy Web Game: success (asset extraction, asset preparation, Vite build, Pages artifact upload and deploy).
- Build Android APK: success (asset extraction/conversion, `npm test`, web build, Capacitor sync, Debug APK and Release APK artifacts).

The Android workflow currently runs the Node test suite before building both APK variants.

## Repository findings

### Core application

- `src/main.js`: approximately 5,669 lines; central orchestration for rendering, player input, camera, world updates, saves, UI, and frame loop.
- `src/systems.js`: approximately 4,514 lines; inventory, quests, NPC interaction, crafting, shops, world serialization, and related gameplay systems.
- These files are large and tightly integrated. Extract behavior only behind stable interfaces, preserving current event wiring and state ownership.

### Player presentation mismatch

- `src/main.js` creates a character Sprite and then calls `createPlayerCharacter(body, playerSprite)`.
- `src/player-character.js` creates a procedural 3D rig and hides the supplied fallback Sprite.
- README_TH.md still describes the player as a four-direction Sprite with walk/run/dodge/attack/hurt animation, while the current default is the procedural 3D rig.
- The previously selected visual direction is 2D pixel-art characters in a 3D world. Treat returning to that direction as a dedicated migration phase; preserve the 3D rig as a safe rollback until sprite movement, facing, combat, equipment, shadows, and save behavior are verified.

### World and collision

- Chunk streaming and collision are already separated into `src/world/chunk-manager.js`, `src/world/world-collision.js`, and related world modules.
- Collision uses a spatial hash for chunk colliders, world-bound checks, imported-terrain probing, and procedural terrain fallback.
- Avoid replacing these systems before profiling and adding focused regression tests.

### Save data

- `src/single-player-save.js` currently declares save version 12.
- Primary-save/backup recovery and top-level structural checks exist.
- Existing tests cover valid primary saves, recovery from malformed/invalid primary saves, future-version rejection, and invalid copies.
- Save validation is currently shallow for nested `state` data. Any stricter validation must be based on the actual serialized state schema and must retain older supported save versions.

### Test coverage found

Node's built-in test runner is configured by `npm test` (`node --test`). The repository contains focused tests for ghost animation, town/world events, ecosystem, boss rewards/weaknesses/combat, save recovery, exploration journal, secret-region rewards, dungeon progression, settings, and world life.

### Build workflows

- `.github/workflows/deploy-web.yml` extracts world assets, prepares asset packs, installs dependencies, builds the Vite site with the Pages base path, and deploys.
- `.github/workflows/build-android.yml` extracts/converts bundled 3D assets, prepares asset packs, installs dependencies, runs tests, builds the web bundle, syncs Capacitor, builds Debug and Release APKs, and uploads both artifacts.
- The Android workflow removes `package-lock.json` before `npm install`; dependency resolution is therefore less reproducible than a lockfile-based `npm ci` flow. Do not change this until lockfile generation and asset workflow behavior have been validated together.

## Phased implementation plan

1. **Baseline and guardrails** — retain this audit, capture test/build results, and add focused regression tests before changing behavior.
2. **Player visual migration** — restore the selected 2D pixel-art player in the 3D world behind a reversible implementation; verify four-way facing, idle/walk/run/dodge/attack/hurt, equipment visibility, collision, camera follow, and touch input.
3. **Core decomposition** — split orchestration from `main.js` and `systems.js` by stable subsystem boundaries without changing public behavior.
4. **World and exploration** — improve region discovery, world boundaries, terrain/region transitions, map and exploration feedback while preserving chunk streaming and saved discoveries.
5. **Gameplay completeness** — strengthen quests, NPC schedules/dialogue, inventory/equipment, crafting/shops, companions, dungeons and boss progression without removing existing content.
6. **Android performance and UX** — profile chunk loading, draw calls/meshes, NPC simulation, shadows/post-processing, memory, touch controls and orientation; optimize only against measured bottlenecks.
7. **Release verification** — run all tests, Web build/deploy workflow and Android Debug/Release workflow; inspect artifacts and report remaining device-only checks.

## Known limitations of this audit

This is a source and CI review, not a physical-device gameplay test. Android touch behavior, sustained frame rate, memory use, and installed-APK behavior still require a real-device test.
