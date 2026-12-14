import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPlayerCharacter } from './player-character.js';

test('uses the pixel-art sprite by default without allocating the 3D rig', () => {
  const body = new THREE.Group();
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial());

  const character = createPlayerCharacter(body, sprite);
  assert.equal(character.mode, 'pixel');
  assert.equal(sprite.visible, true);
  assert.equal(body.getObjectByName('ProceduralPlayerRig'), undefined);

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
