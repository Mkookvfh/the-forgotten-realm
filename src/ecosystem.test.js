import assert from 'node:assert/strict';
import test from 'node:test';
import { createEcosystem } from './ecosystem.js';

function fakeScene() {
  const children = new Set();
  return {
    children,
    add(object) { children.add(object); },
    remove(object) { children.delete(object); }
  };
}

test('a corpse rots through its stages and is removed when spent', () => {
  const scene = fakeScene();
  const ecosystem = createEcosystem({ scene, getHeight: () => 2 });
  const corpse = ecosystem.spawnCorpse(3, 4, 'wolf');
  assert.ok(corpse);
  assert.equal(corpse.mesh.position.y, 2);
  assert.ok(scene.children.has(corpse.mesh));

  ecosystem.update(50, { x: 3, z: 4 });
  assert.equal(corpse.stage, 'rotting');
  assert.equal(corpse.flesh.visible, true);

  ecosystem.update(70, { x: 3, z: 4 });
  assert.equal(corpse.stage, 'bones');
  assert.equal(corpse.flesh.visible, false);
  assert.equal(corpse.bones.visible, true);

  ecosystem.update(80, { x: 3, z: 4 });
  assert.equal(ecosystem.countCorpses(), 0);
  assert.equal(scene.children.has(corpse.mesh), false);
});

test('vultures fly down to fresh carrion and hasten the decay', () => {
  const scene = fakeScene();
  let notices = 0;
  const ecosystem = createEcosystem({
    scene,
    getHeight: () => 0,
    toast: () => { notices += 1; }
  });
  const corpse = ecosystem.spawnCorpse(-8, 12, 'deer');
  assert.equal(corpse.stage, 'fresh');

  for (let i = 0; i < 40; i++) ecosystem.update(.5, { x: -8, z: 12 });
  assert.ok(ecosystem.countVultures() > 0, 'expected at least one vulture');
  assert.ok(notices > 0, 'expected the scavenger toast once');

  const before = corpse.age;
  for (let i = 0; i < 20; i++) ecosystem.update(.2, { x: -8, z: 12 });
  assert.ok(corpse.age > before + 1, 'vultures should speed up decay');
});

test('carcasses are recycled when far from the player', () => {
  const scene = fakeScene();
  const ecosystem = createEcosystem({ scene, getHeight: () => 0 });
  const corpse = ecosystem.spawnCorpse(0, 0);
  ecosystem.update(.1, { x: 900, z: 900 });
  assert.equal(ecosystem.countCorpses(), 0);
  assert.equal(scene.children.has(corpse.mesh), false);
});
