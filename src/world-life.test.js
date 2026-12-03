import assert from 'node:assert/strict';
import test from 'node:test';
import {
  phaseAt, scheduleStopAt, routineGoal, isShopOpen, nearestSheriffPost,
  createSocialMemory, sanitizeSocialMemory, corpseStage, nearestPrey,
  pickWitnesses, findWitnessToIntimidate,
  UMBRELLA_RANGE, SHOP_HOURS
} from './world-life.js';

test('phaseAt walks the daily routine in order', () => {
  assert.equal(phaseAt(0.05).id, 'sleep');
  assert.equal(phaseAt(0.25).id, 'breakfast');
  assert.equal(phaseAt(0.5).id, 'work');
  assert.equal(phaseAt(0.7).id, 'social');
  assert.equal(phaseAt(0.95).id, 'home');
  assert.equal(phaseAt(-0.5).id, phaseAt(0.5).id);
});

test('scheduleStopAt picks the stop for the current hour', () => {
  const schedule = [
    { from: 0, to: .5, position: [1, 0, 2] },
    { from: .5, to: 1, position: [3, 0, 4] }
  ];
  assert.deepEqual(scheduleStopAt(schedule, .1).position, [1, 0, 2]);
  assert.deepEqual(scheduleStopAt(schedule, .7).position, [3, 0, 4]);
  assert.equal(scheduleStopAt([], .5), null);
});

test('rain sends nearby villagers to shelter and distant ones under umbrellas', () => {
  const schedule = [{ from: 0, to: 1, position: [10, 0, 0] }];
  const dry = routineGoal({ schedule, dayTime: .5 });
  assert.equal(dry.mode, 'routine');
  assert.deepEqual([dry.x, dry.z], [10, 0]);
  assert.equal(dry.umbrella, false);

  const near = routineGoal({ schedule, dayTime: .5, raining: true, shelter: { x: 1, z: 1 }, shelterDistance: 4 });
  assert.equal(near.mode, 'shelter');
  assert.deepEqual([near.x, near.z], [1, 1]);
  assert.ok(near.speed > dry.speed);

  const far = routineGoal({ schedule, dayTime: .5, raining: true, shelter: { x: 1, z: 1 }, shelterDistance: UMBRELLA_RANGE + 5 });
  assert.equal(far.mode, 'umbrella');
  assert.equal(far.umbrella, true);
  assert.deepEqual([far.x, far.z], [10, 0]);
});

test('shops close for the night', () => {
  assert.equal(isShopOpen(0.5), true);
  assert.equal(isShopOpen(0.05), false);
  assert.equal(isShopOpen(SHOP_HOURS.close + .02), false);
});

test('witnesses report to the closest sheriff post', () => {
  const post = nearestSheriffPost(160, 30);
  assert.equal(post.id, 'varnhal');
  assert.ok(post.distance < 20);
});

test('social memory remembers reported crimes with the outfit worn', () => {
  const state = { armor: 'plate', weapon: 'axe' };
  const memory = createSocialMemory(state, { day: () => 3 });
  const crime = memory.recordCrime('assault', { victim: 'varnhalguard', x: 4, z: 5, witnesses: 2 });
  assert.equal(crime.reported, false);
  assert.equal(memory.attireLine(), '');

  memory.markReported(crime.id);
  assert.equal(memory.memory.reported, 1);
  assert.equal(memory.memory.bounty, 25);

  const same = memory.attireLine();
  assert.match(same, /เกราะจาน/);
  assert.match(same, /ลงมือกับชาวบ้าน/);

  const changed = memory.attireLine({ armor: 'leather', weapon: 'sword' });
  assert.match(changed, /จำหน้าเจ้าได้/);

  assert.equal(memory.notoriety(), 1);
  memory.markIntimidated(crime.id);
  assert.equal(memory.notoriety(), 3);
});

test('unreported crimes are forgotten by villagers but kept in the record', () => {
  const state = {};
  const memory = createSocialMemory(state, { day: () => 0 });
  memory.recordCrime('theft', { witnesses: 0 });
  assert.equal(memory.memory.crimes.length, 1);
  assert.equal(memory.attireLine(), '');
});

test('sanitizeSocialMemory rejects junk and caps the log', () => {
  const clean = sanitizeSocialMemory({ crimes: [{ kind: 'nope' }, { kind: 'assault', day: 'x' }], bounty: -4 });
  assert.equal(clean.crimes.length, 1);
  assert.equal(clean.crimes[0].day, 0);
  assert.equal(clean.bounty, 0);
  assert.equal(sanitizeSocialMemory(null).crimes.length, 0);
});

test('the nearest villagers around a crime become witnesses, victim included', () => {
  const npcs = [
    { id: 'victim', position: { x: 0, z: 0 } },
    { id: 'near', position: { x: 3, z: 0 } },
    { id: 'far', position: { x: 60, z: 0 } },
    { id: 'mid', position: { x: 6, z: 0 } }
  ];
  const seen = pickWitnesses(npcs, 0, 0, 20, 3);
  assert.deepEqual(seen.map((entry) => entry.npc.id), ['victim', 'near', 'mid']);
  assert.equal(pickWitnesses(npcs, 0, 0, 20, 1).length, 1);
});

 test('only a fleeing witness inside reach can be intimidated', () => {
  const fleeing = { position: { x: 1, z: 1 }, userData: { witness: { state: 'fleeing' } } };
  const reported = { position: { x: 0, z: 0 }, userData: { witness: { state: 'reported' } } };
  const calm = { position: { x: 0, z: 0 }, userData: {} };
  const farAway = { position: { x: 30, z: 0 }, userData: { witness: { state: 'fleeing' } } };
  assert.equal(findWitnessToIntimidate([reported, calm, farAway, fleeing], 0, 0), fleeing);
  assert.equal(findWitnessToIntimidate([reported, calm, farAway], 0, 0), null);
});

test('corpses rot through their stages and eventually expire', () => {
  assert.equal(corpseStage(0).id, 'fresh');
  assert.equal(corpseStage(60).id, 'rotting');
  assert.equal(corpseStage(120).id, 'bones');
  assert.equal(corpseStage(400).expired, true);
});

test('wolf prey search ignores dead or distant animals', () => {
  const wolf = { x: 0, z: 0 };
  const deer = [{ x: 5, z: 0 }, { x: 60, z: 0 }, { x: 2, z: 0, alive: false }];
  assert.equal(nearestPrey(wolf, deer, 34).prey, deer[0]);
  assert.equal(nearestPrey(wolf, [deer[1]], 34), null);
  assert.equal(nearestPrey(wolf, deer, 1), null);
});
