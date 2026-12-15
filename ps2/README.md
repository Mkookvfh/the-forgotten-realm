# THE FORGOTTEN REALM — PS2 action-RPG prototype

This is a native PS2 adaptation, separate from the Three.js web game. It is an early playable 2D side-scrolling action-RPG slice; it is **not** a direct 3D port or an AAA release.

## Playable systems
- Move through a scrolling world with D-pad left/right.
- Attack nearby enemies with Square; face an enemy before attacking.
- Dodge with Circle, including a short invulnerability window.
- Use a healing potion with Triangle.
- Defeat five enemies to complete the hunt, gain gold and XP, and level up.
- Enemy contact attacks, health bars, player health, XP, potion count, and gold are shown in the HUD.
- Cross restarts after defeat. Select toggles optional DualShock 2 rumble.

The renderer still uses GS primitive blockouts rather than authored 3D models or finished sprite art. The full web game's equipment, crafting, NPC dialogue, companions, dungeons, save slots, and online play are not implemented in this PS2 prototype.

## Build and test
A Linux/PC build environment with PS2DEV, PS2SDK, and gsKit is required. In a configured PS2DEV shell:

```sh
cd ps2
make
```

The expected output is `forgotten_path.elf`. Test it in PCSX2 or compatible PS2 hardware. A PS2SDK build has not yet been verified.

The platform-independent combat/progression logic can be tested on a host compiler:

```sh
cd ps2
make test-gameplay
```

## Controls
- D-pad left/right: move
- Square: attack
- Circle: dodge
- Triangle: use potion
- Cross: restart after defeat
- Select: toggle optional rumble

## Next development milestones
1. Verify native build and playability in PCSX2.
2. Replace primitive characters and scenery with PS2-budgeted art and animation.
3. Add a second region, a boss encounter, rest points, and save data.
4. Add equipment, skills, shops/crafting, and NPC quests in small, testable stages.
