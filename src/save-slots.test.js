import test from 'node:test';
import assert from 'node:assert/strict';
import { LAST_SLOT_KEY, clearSlot, getSaveKey, pickResumeSlot, readSlotRaw } from './save-slots.js';

const storage = (entries = {}) => {
  const map = new Map(Object.entries(entries));
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key)
  };
};
const save = (savedAt) => JSON.stringify({ version: 12, savedAt, player: [0, 0, 0], state: {} });

test('resumes the last played slot, even when it is empty', () => {
  const s = storage({ [LAST_SLOT_KEY]: '3', [getSaveKey(1)]: save('2026-01-01') });
  assert.equal(pickResumeSlot(s), 3);
});

test('without a recorded slot, resumes the newest save', () => {
  const s = storage({ [getSaveKey(1)]: save('2026-01-01'), [getSaveKey(2)]: save('2026-02-01') });
  assert.equal(pickResumeSlot(s), 2);
});

test('finds legacy and backup-only saves', () => {
  assert.ok(readSlotRaw(storage({ 'forgotten-realm-save-v1': save() }), 1).primary);
  assert.equal(pickResumeSlot(storage({ [`${getSaveKey(2)}-backup`]: save() })), 2);
});

test('clearing a slot removes every copy and nothing else', () => {
  const s = storage({
    [getSaveKey(1)]: 'a', [`${getSaveKey(1)}-backup`]: 'b',
    'forgotten-realm-save-v1': 'c', [getSaveKey(2)]: 'd'
  });
  clearSlot(s, 1);
  assert.deepEqual(readSlotRaw(s, 1), { primary: null, backup: null });
  assert.equal(s.getItem(getSaveKey(2)), 'd');
});
