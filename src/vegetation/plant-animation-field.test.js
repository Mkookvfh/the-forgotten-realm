import test from 'node:test';
import assert from 'node:assert/strict';
import { getPlantFrameIndex, PLANT_ANIMATIONS } from './plant-animation-field.js';

test('plant animation frames loop within their own atlas range', () => {
  const animation = PLANT_ANIMATIONS['Plant 1'];
  assert.equal(getPlantFrameIndex(animation, 0), 120);
  assert.equal(getPlantFrameIndex(animation, 0.2), 122);
  assert.equal(getPlantFrameIndex(animation, 9), 120);
});

test('plant animation frame offsets support staggered motion', () => {
  const animation = PLANT_ANIMATIONS.BlueFlower1;
  assert.equal(getPlantFrameIndex(animation, 0, 0.5), 5);
  assert.equal(getPlantFrameIndex(animation, 0, 6), 0);
});
