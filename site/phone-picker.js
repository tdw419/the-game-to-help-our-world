// Deterministic "one thing from my phone right now" single-card picker.
//
// Pure functions only: no DOM, no fetch, no LLM. Randomness comes exclusively
// from the seeded day-key PRNG, so identical (ledger, day) inputs always
// select the identical mission. Reshuffle cycles through the whole set
// without repeats before refilling; already-logged missions are deprioritized.
//
// The candidate set itself is NOT hardcoded here — it is emitted at build
// time by scripts/cms.mjs (renderPhonePickerConfig) from the canonical
// content/collections/missions.json using the device-doable rule below.

// Verification methods a person can complete from their phone, no third party.
export const DEVICE_DOABLE_VERIFICATIONS = new Set([
  'honor system',
  'screenshot',
  'link',
  'reflection',
  'documentation',
  'video demonstration',
]);

// Effort label from the canonical points idiom (3–8 = quick phone action,
// 10–15 = a bit more). >=20 is excluded from the picker entirely. Returns
// null for anything outside the picker's effort bands.
export function effortLabel(points) {
  const p = Number(points);
  if (p >= 3 && p <= 8) return '5 minutes, from your phone';
  if (p >= 10 && p <= 15) return '10\u201315 minutes';
  return null;
}

export function isDeviceDoable(mission) {
  return (
    DEVICE_DOABLE_VERIFICATIONS.has(String(mission.verification)) &&
    effortLabel(Number(mission.points)) !== null
  );
}

// Filter + label a mission list down to the device-doable picker set.
export function deviceDoableMissions(missions) {
  return missions
    .filter(isDeviceDoable)
    .map((m) => ({ ...m, effortLabel: effortLabel(Number(m.points)) }));
}

// FNV-1a 32-bit — deterministic string hash for the day-key seed.
export function hashString(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

// mulberry32 PRNG — tiny, deterministic, seedable.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle(items, rand) {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function deprioritizeLogged(shuffled, logged) {
  // Stable: unlogged missions keep their shuffled order in front; already-
  // logged missions move to the back (deprioritized, not excluded).
  return [
    ...shuffled.filter((m) => !logged.has(m.id)),
    ...shuffled.filter((m) => logged.has(m.id)),
  ];
}

export function createPicker({ missions, dayKey, loggedIds }) {
  const all = missions;
  if (!Array.isArray(all) || all.length === 0) {
    throw new Error('createPicker: missions must be a non-empty array');
  }
  const logged = new Set(loggedIds ?? []);
  const day = String(dayKey);

  const rand = mulberry32(hashString(day));
  const order = deprioritizeLogged(seededShuffle(all, rand), logged);
  let pos = 0;
  let cycle = 0;

  function refill() {
    cycle += 1;
    pos = 0;
    const r2 = mulberry32(hashString(day + '#' + String(cycle)));
    const reshuffled = deprioritizeLogged(seededShuffle(all, r2), logged);
    order.length = 0;
    for (const m of reshuffled) order.push(m);
  }

  function current() {
    return order[pos];
  }

  // Advance one card. Cycles without repeats until the set is exhausted,
  // then refills in a deterministically re-derived order.
  function next() {
    pos += 1;
    if (pos >= order.length) refill();
    return current();
  }

  return {
    current,
    next,
    size: all.length,
    get cycle() {
      return cycle;
    },
  };
}
