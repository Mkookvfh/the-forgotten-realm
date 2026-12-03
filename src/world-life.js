// Living-world rules: daily routines, weather behaviour, social memory,
// witness reporting and ecosystem timing. Kept free of three.js so the rules
// can be unit tested without a renderer.

export const DAY_PHASES = [
  { id: 'sleep', from: 0, to: .22, label: 'นอนหลับ', activity: 'sleep' },
  { id: 'breakfast', from: .22, to: .33, label: 'กินข้าวเช้า', activity: 'eat' },
  { id: 'work', from: .33, to: .62, label: 'ทำงาน', activity: 'work' },
  { id: 'social', from: .62, to: .78, label: 'ไปบาร์', activity: 'social' },
  { id: 'home', from: .78, to: 1, label: 'กลับบ้าน', activity: 'return' }
];

export const NPC_WALK_SPEED = .85;
export const NPC_RUN_SPEED = 3.1;
export const NPC_RAIN_SPEED = 1.9;
// Villagers close enough to cover run for it; the rest keep working under an
// umbrella instead of sprinting across the whole region.
export const UMBRELLA_RANGE = 10;

export const SHOP_HOURS = { open: .18, close: .84 };

/* Guards, captains and wardens a witness can run to. */
export const SHERIFF_POSTS = [
  { id: 'ravenhold', name: 'ด่านราเวนโฮลด์', x: -45, z: -45 },
  { id: 'varnhal', name: 'ด่านวาร์นฮัล', x: 166, z: 34 },
  { id: 'thornwick', name: 'ด่านธอร์นวิก', x: -150, z: -40 },
  { id: 'mirefall', name: 'ด่านมิเรฟอลล์', x: -50, z: 205 },
  { id: 'wolfden', name: 'ด่านวูล์ฟเดน', x: 50, z: -200 },
  { id: 'ashford', name: 'ด่านแอชฟอร์ด', x: 45, z: -50 }
];

export const CRIME_TYPES = {
  assault: { label: 'ทำร้ายชาวบ้าน', bounty: 25, reputation: -8, memory: 'ลงมือกับชาวบ้าน' },
  poaching: { label: 'ล่าสัตว์ในเขตหวงห้าม', bounty: 15, reputation: -5, memory: 'ล่าสัตว์ในเขตหวงห้าม' },
  theft: { label: 'ขโมยของ', bounty: 20, reputation: -6, memory: 'ขโมยของในเมือง' }
};

export const CORPSE_STAGES = [
  { id: 'fresh', label: 'ซากสด', until: 45 },
  { id: 'rotting', label: 'ซากเน่า', until: 110 },
  { id: 'bones', label: 'โครงกระดูก', until: 170 }
];

const ARMOR_LABELS = {
  leather: 'เกราะหนัง', plate: 'เกราะจาน', dragonplate: 'เกราะมังกร',
  runerobe: 'ชุดจอมเวท', shadow: 'ชุดเงามืด', ranger: 'ชุดพราน'
};
const WEAPON_LABELS = {
  sword: 'ดาบ', axe: 'ขวาน', bow: 'ธนู', staff: 'ไม้เท้า',
  froststaff: 'ไม้เท้าน้ำแข็ง', voidblade: 'ดาบสุญญากาศ', starforged: 'ดาบดารา'
};

export function armorLabel(id) {
  return ARMOR_LABELS[id] || 'ชุดธรรมดา';
}

export function weaponLabel(id) {
  return WEAPON_LABELS[id] || 'ดาบ';
}

export function normalizeTime(dayTime) {
  const value = Number(dayTime);
  if (!Number.isFinite(value)) return 0;
  return ((value % 1) + 1) % 1;
}

export function phaseAt(dayTime) {
  const t = normalizeTime(dayTime);
  return DAY_PHASES.find((phase) => t >= phase.from && t < phase.to) ||
    DAY_PHASES[DAY_PHASES.length - 1];
}

export function scheduleStopAt(schedule, dayTime) {
  if (!Array.isArray(schedule) || !schedule.length) return null;
  const t = normalizeTime(dayTime);
  const stop = schedule.find((entry) =>
    Array.isArray(entry.position) &&
    Number.isFinite(entry.from) && Number.isFinite(entry.to) &&
    t >= entry.from && t < entry.to
  );
  return stop || schedule[0];
}

export function isShopOpen(dayTime) {
  const t = normalizeTime(dayTime);
  return t >= SHOP_HOURS.open && t < SHOP_HOURS.close;
}

/* Where a villager should stand right now, how fast they move, and whether
   they hold an umbrella. Raining villagers either run for cover (close by)
   or keep to their routine under an umbrella. */
export function routineGoal({
  schedule = null,
  dayTime = 0,
  raining = false,
  shelter = null,
  position = null,
  shelterDistance = null
} = {}) {
  const phase = phaseAt(dayTime);
  const stop = scheduleStopAt(schedule, dayTime);
  const routine = stop
    ? { x: stop.position[0], z: stop.position[2] }
    : (position ? { x: position[0], z: position[2] } : { x: 0, z: 0 });
  const home = shelter || (position ? { x: position[0], z: position[2] } : routine);

  if (!raining) {
    return { x: routine.x, z: routine.z, mode: 'routine', phase: phase.id, speed: NPC_WALK_SPEED, umbrella: false };
  }
  if (Number.isFinite(shelterDistance) && shelterDistance > UMBRELLA_RANGE) {
    return { x: routine.x, z: routine.z, mode: 'umbrella', phase: phase.id, speed: NPC_RAIN_SPEED, umbrella: true };
  }
  return { x: home.x, z: home.z, mode: 'shelter', phase: phase.id, speed: NPC_RUN_SPEED, umbrella: false };
}

/* Villagers around the scene of a crime, nearest first. The victim counts as
   a witness (distance 0), which is what makes intimidating them possible. */
export function pickWitnesses(npcPositions = [], x = 0, z = 0, radius = 20, limit = 3) {
  return npcPositions
    .filter((npc) => npc && Number.isFinite(npc.position?.x) && Number.isFinite(npc.position?.z))
    .map((npc) => ({ npc, distance: Math.hypot(npc.position.x - x, npc.position.z - z) }))
    .filter((entry) => entry.distance <= radius)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit);
}

/* Which fleeing witness the player can silence right now. */
export function findWitnessToIntimidate(npcs = [], playerX = 0, playerZ = 0, radius = 3.6) {
  let best = null;
  let bestDistance = radius;
  for (const npc of npcs) {
    const report = npc?.userData?.witness;
    if (!report || report.state !== 'fleeing') continue;
    const distance = Math.hypot(npc.position.x - playerX, npc.position.z - playerZ);
    if (distance < bestDistance) {
      best = npc;
      bestDistance = distance;
    }
  }
  return best;
}

export function nearestSheriffPost(x, z) {
  let best = SHERIFF_POSTS[0];
  let bestDistance = Infinity;
  for (const post of SHERIFF_POSTS) {
    const distance = Math.hypot(post.x - x, post.z - z);
    if (distance < bestDistance) {
      best = post;
      bestDistance = distance;
    }
  }
  return { ...best, distance: bestDistance };
}

/* ---------- Persistent social memory ---------- */

export function sanitizeSocialMemory(raw) {
  const memory = {
    crimes: [],
    intimidated: 0,
    reported: 0,
    lastReportDay: -1,
    bounty: 0
  };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return memory;

  const crimes = Array.isArray(raw.crimes) ? raw.crimes : [];
  memory.crimes = crimes
    .filter((crime) => crime && typeof crime === 'object' && CRIME_TYPES[crime.kind])
    .slice(-20)
    .map((crime) => ({
      id: String(crime.id || `crime-${Math.random().toString(36).slice(2, 8)}`),
      kind: crime.kind,
      day: Math.max(0, Math.floor(Number(crime.day) || 0)),
      x: Number(crime.x) || 0,
      z: Number(crime.z) || 0,
      witnesses: Math.max(0, Math.floor(Number(crime.witnesses) || 0)),
      reported: Boolean(crime.reported),
      reportedDay: crime.reportedDay === null || crime.reportedDay === undefined
        ? null
        : (Number.isFinite(Number(crime.reportedDay)) ? Math.floor(Number(crime.reportedDay)) : null),
      intimidated: Boolean(crime.intimidated),
      armor: typeof crime.armor === 'string' ? crime.armor : '',
      weapon: typeof crime.weapon === 'string' ? crime.weapon : ''
    }));

  memory.intimidated = Math.max(0, Math.floor(Number(raw.intimidated) || 0));
  memory.reported = Math.max(0, Math.floor(Number(raw.reported) || 0));
  memory.lastReportDay = Number.isFinite(Number(raw.lastReportDay)) ? Math.floor(Number(raw.lastReportDay)) : -1;
  memory.bounty = Math.max(0, Math.round(Number(raw.bounty) || 0));
  return memory;
}

/* Records what the player did, what they were wearing, and who saw it. */
export function createSocialMemory(state, options = {}) {
  if (!state || typeof state !== 'object') throw new TypeError('gameState is required');
  const dayOf = typeof options.day === 'function' ? options.day : () => 0;

  function ensure() {
    state.socialMemory = sanitizeSocialMemory(state.socialMemory);
    return state.socialMemory;
  }

  function recordCrime(kind, { victim = '', x = 0, z = 0, witnesses = 0, armor = state.armor, weapon = state.weapon } = {}) {
    if (!CRIME_TYPES[kind]) throw new Error(`Unknown crime: ${kind}`);
    const memory = ensure();
    const crime = {
      id: `crime-${dayOf()}-${memory.crimes.length}-${Math.random().toString(36).slice(2, 6)}`,
      kind,
      day: Math.floor(dayOf()),
      x, z,
      victim,
      witnesses: Math.max(0, Math.floor(witnesses)),
      reported: false,
      reportedDay: null,
      intimidated: false,
      armor: String(armor || ''),
      weapon: String(weapon || '')
    };
    memory.crimes.push(crime);
    if (memory.crimes.length > 20) memory.crimes.shift();
    return crime;
  }

  function findCrime(id) {
    const memory = ensure();
    return memory.crimes.find((crime) => crime.id === id) || null;
  }

  function markReported(id) {
    // Mutate the canonical stored record: ensure() rebuilds the log, so a
    // crime fetched from a throwaway copy would lose the flag again.
    const memory = ensure();
    const crime = memory.crimes.find((entry) => entry.id === id) || null;
    if (!crime) return null;
    crime.reported = true;
    crime.reportedDay = Math.floor(dayOf());
    memory.reported += 1;
    memory.lastReportDay = crime.reportedDay;
    memory.bounty += CRIME_TYPES[crime.kind].bounty;
    return crime;
  }

  function markIntimidated(id) {
    const memory = ensure();
    const crime = memory.crimes.find((entry) => entry.id === id) || null;
    if (!crime) return null;
    crime.intimidated = true;
    memory.intimidated += 1;
    return crime;
  }

  /* Villagers describe the player from the last crime they actually heard
     about, and notice when the outfit has changed. */
  function attireLine(attire = { armor: state.armor, weapon: state.weapon }) {
    const memory = ensure();
    const remembered = [...memory.crimes].reverse().find((crime) => crime.reported);
    if (!remembered) return '';
    const what = CRIME_TYPES[remembered.kind];
    const sameArmor = remembered.armor && remembered.armor === attire.armor;
    const sameWeapon = remembered.weapon && remembered.weapon === attire.weapon;
    const outfit = `ใส่${armorLabel(remembered.armor)} ถือ${weaponLabel(remembered.weapon)}`;
    if (sameArmor && sameWeapon) {
      return `ข้าจำเจ้าได้... เจ้าคือคนที่${what.memory}เมื่อ ${remembered.reportedDay} วันก่อน ตอนนี้ก็ยัง${outfit}เหมือนเดิม`;
    }
    if (sameArmor) {
      return `ข้าจำเสื้อเกราะนี้ได้ เจ้าคือคนที่${what.memory}เมื่อ ${remembered.reportedDay} วันก่อน`;
    }
    return `ข้าจำหน้าเจ้าได้ ถึงจะเปลี่ยนชุด แต่เจ้าก็คือคนที่${what.memory}เมื่อ ${remembered.reportedDay} วันก่อน`;
  }

  function notoriety() {
    const memory = ensure();
    return memory.crimes.filter((crime) => crime.reported).length + memory.intimidated * 2;
  }

  return {
    ensure,
    recordCrime,
    findCrime,
    markReported,
    markIntimidated,
    attireLine,
    notoriety,
    get memory() { return ensure(); }
  };
}

/* ---------- Ecosystem helpers ---------- */

export function corpseStage(age) {
  const seconds = Math.max(0, Number(age) || 0);
  const stage = CORPSE_STAGES.find((entry) => seconds < entry.until) ||
    CORPSE_STAGES[CORPSE_STAGES.length - 1];
  return { ...stage, index: CORPSE_STAGES.indexOf(stage), expired: seconds >= CORPSE_STAGES[CORPSE_STAGES.length - 1].until };
}

/* Wolves pick the closest living deer; accepts plain objects or three.js
   Object3D-style records with {x,z} or {position:{x,z}}. */
export function nearestPrey(origin, candidates = [], range = 34) {
  if (!origin) return null;
  let best = null;
  let bestDistance = range;
  for (const candidate of candidates) {
    if (!candidate) continue;
    const record = candidate.prey || candidate;
    const alive = candidate.alive !== undefined ? candidate.alive : record.alive;
    if (alive === false) continue;
    const x = record.x !== undefined ? record.x : record.position?.x;
    const z = record.z !== undefined ? record.z : record.position?.z;
    if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
    const distance = Math.hypot(x - origin.x, z - origin.z);
    if (distance < bestDistance) {
      best = record;
      bestDistance = distance;
    }
  }
  return best ? { prey: best, distance: bestDistance } : null;
}
