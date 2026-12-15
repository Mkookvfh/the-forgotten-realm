# THE FORGOTTEN REALM — PS2 adaptation

## Goal
Build a compact native PlayStation 2 action RPG inspired by the web prototype. Preserve its dark-fantasy setting and the most recognizable loop—explore, fight, earn rewards, grow stronger—while redesigning content and controls for PS2 hardware.

This is a staged adaptation, not a browser build running on PS2. The current implementation is a **2D side-scrolling gameplay blockout**. A full 3D open-world game with every web feature is outside the current prototype and must not be presented as complete.

## Current playable slice
- Side-scrolling landscape with four provisional regional palettes.
- Player movement and camera follow.
- Five hostile encounters with basic pursuit and timed contact attacks.
- Directional melee attack, dodge with temporary invulnerability, and healing potions.
- Health, XP, level-up, gold, kill objective, enemy health, and defeat/restart flow.
- Basic GS primitive graphics and DualShock 2 controls; optional rumble.

## Future systems
Add these only after the native build and combat slice are verified:
1. Authored character/enemy sprites, animation, and a consistent art direction.
2. Region transitions, landmarks, exploration rewards, and a boss encounter.
3. Rest points and persistent save data.
4. A compact equipment and skill progression system.
5. A small number of authored NPC quests and a shop/crafting loop.
6. Audio, atmosphere, and performance polish.

Online multiplayer, the full web NPC roster, large open-world streaming, and all web inventory/content systems are not initial PS2 targets. Each system must be budgeted for PS2 memory, graphics, and storage before implementation.

## PS2 visual and hardware principles
- Keep the world bounded and stream or reuse authored scenes rather than assuming a large browser-style world.
- Budget textures, animation frames, effects, and audio for the console's constrained memory.
- Prefer readable silhouettes, deliberate color palettes, and stable frame pacing over modern post-processing.
- Build and test with PS2SDK/gsKit in PCSX2 and on hardware; current native build compatibility is not yet verified.
