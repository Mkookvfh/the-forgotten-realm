/* Decides which save slot the game resumes and auto-saves into. */
import { parseSaveWithBackup } from './single-player-save.js';

export const SLOT_IDS = [1, 2, 3];
export const LAST_SLOT_KEY = 'forgotten-realm-last-slot';
const LEGACY_KEY = 'forgotten-realm-save-v1';

export const getSaveKey = (slot) => `forgotten-realm-save-v1-slot-${slot}`;

export function readSlotRaw(storage, slot) {
  const primary = storage.getItem(getSaveKey(slot)) ||
    (slot === 1 ? storage.getItem(LEGACY_KEY) : null);
  const backup = storage.getItem(`${getSaveKey(slot)}-backup`);
  return { primary, backup };
}

/** The last played slot; for saves made before it was recorded, the newest one. */
export function pickResumeSlot(storage) {
  const last = Number(storage.getItem(LAST_SLOT_KEY));
  if (SLOT_IDS.includes(last)) return last;

  let best = 1;
  let bestTime = -1;
  for (const slot of SLOT_IDS) {
    const { primary, backup } = readSlotRaw(storage, slot);
    if (!primary && !backup) continue;
    let time = 0;
    try {
      time = Date.parse(parseSaveWithBackup(primary, backup).data.savedAt) || 0;
    } catch {
      // Unreadable saves still count, so they are never silently replaced.
    }
    if (time > bestTime) {
      best = slot;
      bestTime = time;
    }
  }
  return best;
}

export function clearSlot(storage, slot) {
  storage.removeItem(getSaveKey(slot));
  storage.removeItem(`${getSaveKey(slot)}-backup`);
  if (slot === 1) storage.removeItem(LEGACY_KEY);
}
