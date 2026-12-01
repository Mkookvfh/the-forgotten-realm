import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseGhostAnimation } from './ghost-model.js';

test('ghost animation prioritizes death, hurt, and attack states', () => {
  assert.equal(chooseGhostAnimation({ alive: false, deathTimer: 0.2, hurtTimer: 0.2 }), 'death');
  assert.equal(chooseGhostAnimation({ alive: true, deathTimer: 0, hurtTimer: 0.2, attackTimer: 0.2 }), 'hurt');
  assert.equal(chooseGhostAnimation({ alive: true, deathTimer: 0, hurtTimer: 0, attackTimer: 0.2 }), 'attack');
});

test('ghost animation selects walk and idle from movement state', () => {
  assert.equal(chooseGhostAnimation({ alive: true, moving: true }), 'walk');
  assert.equal(chooseGhostAnimation({ alive: true, moving: false }), 'idle');
});
