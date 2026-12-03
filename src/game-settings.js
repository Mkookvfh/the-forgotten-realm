export const SETTINGS_STORAGE_KEY = 'forgotten-realm-settings-v1';

export const DEFAULT_SETTINGS = Object.freeze({
  quality: 'medium',
  sensitivity: 5,
  weather: true,
  sound: true,
  music: true,
  postfx: true,
  dayNightMode: 'auto',
  fpsLimit: 'auto',
  mobileLayout: 'right',
  perfMonitor: false
});

const QUALITIES = ['low', 'medium', 'high'];
const FPS_LIMITS = ['auto', '30', '45', '60'];
const LAYOUTS = ['left', 'right'];
const DAY_MODES = ['auto', 'day', 'night'];
const BOOLEAN_KEYS = ['weather', 'sound', 'music', 'postfx', 'perfMonitor'];

/**
 * Keeps only known keys with valid values, so a stale or hand-edited entry can
 * never break the game options. Unknown values fall back to the defaults.
 */
export function normalizeSettings(raw, base = DEFAULT_SETTINGS) {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const fallback = { ...DEFAULT_SETTINGS, ...(base || {}) };
  const result = { ...fallback };

  if (QUALITIES.includes(source.quality)) result.quality = source.quality;

  const fpsLimit = String(source.fpsLimit);
  if (FPS_LIMITS.includes(fpsLimit)) result.fpsLimit = fpsLimit;

  if (LAYOUTS.includes(source.mobileLayout)) {
    result.mobileLayout = source.mobileLayout;
  }
  if (DAY_MODES.includes(source.dayNightMode)) {
    result.dayNightMode = source.dayNightMode;
  }

  const sensitivity = Number(source.sensitivity);
  if (Number.isFinite(sensitivity)) {
    result.sensitivity = Math.min(12, Math.max(1, sensitivity));
  }

  for (const key of BOOLEAN_KEYS) {
    if (typeof source[key] === 'boolean') result[key] = source[key];
  }

  return result;
}

function resolveStorage(storage) {
  if (storage) return storage;
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

/** Reads the saved preferences, falling back to `defaults` on any problem. */
export function loadSettings(storage, defaults = {}) {
  const fallback = { ...DEFAULT_SETTINGS, ...(defaults || {}) };
  const store = resolveStorage(storage);
  if (!store) return fallback;

  try {
    const raw = store.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return fallback;
    return normalizeSettings(JSON.parse(raw), fallback);
  } catch {
    return fallback;
  }
}

/** Writes the preferences; returns false when storage is unavailable. */
export function saveSettings(settings, storage) {
  const store = resolveStorage(storage);
  if (!store) return false;

  try {
    store.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(normalizeSettings(settings)));
    return true;
  } catch {
    return false;
  }
}
