import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
  loadSettings,
  normalizeSettings,
  saveSettings
} from './game-settings.js';

function createStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value))
  };
}

test('returns the defaults when nothing is stored', () => {
  const settings = loadSettings(createStorage());
  assert.deepEqual(settings, { ...DEFAULT_SETTINGS });
});

test('applies caller defaults such as touch-specific post effects', () => {
  const settings = loadSettings(createStorage(), { postfx: false });
  assert.equal(settings.postfx, false);
  assert.equal(settings.quality, DEFAULT_SETTINGS.quality);
});

test('round-trips saved preferences', () => {
  const storage = createStorage();
  const saved = saveSettings({
    ...DEFAULT_SETTINGS,
    quality: 'low',
    sensitivity: 9,
    weather: false,
    music: false,
    fpsLimit: '30',
    mobileLayout: 'left',
    dayNightMode: 'night'
  }, storage);

  assert.equal(saved, true);
  const loaded = loadSettings(storage);
  assert.equal(loaded.quality, 'low');
  assert.equal(loaded.sensitivity, 9);
  assert.equal(loaded.weather, false);
  assert.equal(loaded.music, false);
  assert.equal(loaded.fpsLimit, '30');
  assert.equal(loaded.mobileLayout, 'left');
  assert.equal(loaded.dayNightMode, 'night');
});

test('ignores invalid values instead of breaking the options', () => {
  const settings = normalizeSettings({
    quality: 'ultra',
    sensitivity: 99,
    fpsLimit: '120',
    mobileLayout: 'middle',
    dayNightMode: 'dawn',
    sound: 'yes',
    perfMonitor: 1
  });

  assert.equal(settings.quality, DEFAULT_SETTINGS.quality);
  assert.equal(settings.sensitivity, 12);
  assert.equal(settings.fpsLimit, DEFAULT_SETTINGS.fpsLimit);
  assert.equal(settings.mobileLayout, DEFAULT_SETTINGS.mobileLayout);
  assert.equal(settings.dayNightMode, DEFAULT_SETTINGS.dayNightMode);
  assert.equal(settings.sound, DEFAULT_SETTINGS.sound);
  assert.equal(settings.perfMonitor, DEFAULT_SETTINGS.perfMonitor);
});

test('clamps sensitivity into the supported range', () => {
  assert.equal(normalizeSettings({ sensitivity: -4 }).sensitivity, 1);
  assert.equal(normalizeSettings({ sensitivity: 0 }).sensitivity, 1);
});

test('recovers from malformed stored JSON', () => {
  const storage = createStorage({ [SETTINGS_STORAGE_KEY]: '{broken json' });
  assert.deepEqual(loadSettings(storage), { ...DEFAULT_SETTINGS });
});

test('tolerates a missing or failing storage backend', () => {
  assert.deepEqual(loadSettings(null), { ...DEFAULT_SETTINGS });
  assert.equal(saveSettings({ ...DEFAULT_SETTINGS }, {
    getItem: () => null,
    setItem: () => { throw new Error('quota'); }
  }), false);
});
