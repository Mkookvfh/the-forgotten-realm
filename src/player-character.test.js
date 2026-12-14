import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPlayerCharacter } from './player-character.js';

test('uses the pixel-art sprite by default and keeps the 3D rig hidden', () => {
  const body = new THREE.Group();
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial());

  const character = createPlayerCharacter(body, sprite);
  const rig = body.getObjectByName('ProceduralPlayerRig');

  assert.equal(character.mode, 'pixel');
  assert.equal(sprite.visible, true);
  assert.ok(rig);
  assert.equal(rig.visible, false);

  assert.doesNotThrow(() => character.update(1 / 60, {
    moving: true,
    running: false,
    attacking: false,
    dodging: false,
    hurt: false,
    jumping: false,
    time: 1,
    armor: 'leather'
  }));

  sprite.material.dispose();
  body.clear();
});
