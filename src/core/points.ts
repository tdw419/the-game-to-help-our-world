// Pure-core points ledger — framework-free TypeScript, zero React/DOM/network deps.
//
// TWO-LEDGER LAW: game points are status only. There is NO exchange into
// real-world money, NO cross-platform portability, NO P2P movement, and NO rate between game
// points and anything of real-world value — none of that exists in this API
// surface, and tests enforce the closed export allowlist.
//
// Points idiom (missions.md): small numbers, 3–30, per-mission canonical caps.

export interface LedgerEntry {
  missionId: string;
  amount: number;
  day: string; // ISO date, YYYY-MM-DD
}

export interface LedgerState {
  entries: LedgerEntry[];
}

export interface MissionSummary {
  points: number;
  streak: number; // consecutive-day streak ending at this mission's latest day
}

export interface MissionInfo {
  id: string;
  title: string;
  points: number; // canonical cap from missions.md (3–30 idiom)
  verification: string;
  category: string;
}

// Mission catalog, drawn from missions.md & content/collections/missions.json —
// single source of truth; KNOWN_MISSIONS below is derived from this table.
// <glyphpress:missions:start>
const MISSION_CATALOG: readonly MissionInfo[] = [
  { id: 'report-injured-wildlife', title: 'Report injured wildlife to authorities', points: 3, verification: 'honor system', category: 'Animal & Wildlife Care' },
  { id: 'add-alt-text-social-images', title: 'Add alt-text to your social media images', points: 3, verification: 'screenshot', category: 'Accessibility & Inclusion' },
  { id: 'share-mental-health-resources', title: 'Share mental health resources appropriately', points: 5, verification: 'link', category: 'Mental Health & Emotional Support' },
  { id: 'check-in-on-someone-struggling', title: 'Check in on someone struggling', points: 8, verification: 'honor system', category: 'Mental Health & Emotional Support' },
  { id: 'clean-up-nature-debris', title: 'Clean up harmful debris from nature areas', points: 8, verification: 'photo', category: 'Animal & Wildlife Care' },
  { id: 'learn-sign-language-phrases', title: 'Learn basic sign language phrases', points: 8, verification: 'video demonstration', category: 'Accessibility & Inclusion' },
  { id: 'document-failure-lessons', title: 'Document and share failure lessons', points: 10, verification: 'reflection', category: 'Innovation & Problem-Solving' },
  { id: 'advocate-wheelchair-accessibility', title: 'Advocate for wheelchair accessibility', points: 10, verification: 'documentation', category: 'Accessibility & Inclusion' },
  { id: 'volunteer-animal-shelter', title: 'Volunteer at animal shelters', points: 15, verification: 'org confirmation', category: 'Animal & Wildlife Care' },
  { id: 'create-wildlife-garden', title: 'Create wildlife-friendly garden spaces', points: 15, verification: 'photo', category: 'Animal & Wildlife Care' },
  { id: 'learn-first-aid', title: 'Learn CPR or first aid', points: 30, verification: 'certificate', category: 'Emergency Preparedness & Response' },
  { id: 'create-tools-helping-others', title: 'Create tools that help others help others', points: 30, verification: 'usage proof', category: 'Innovation & Problem-Solving' },
];
// <glyphpress:missions:end>

// Known mission set, derived from the catalog above (missions.md point values,
// 3–30 idiom) — the catalog is the single source of truth.
const KNOWN_MISSIONS: Readonly<Record<string, number>> = Object.fromEntries(
  MISSION_CATALOG.map((m) => [m.id, m.points]),
);

const MIN_AMOUNT = 3;
const MAX_AMOUNT = 30;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function assertKnownMission(missionId: string): void {
  if (!Object.prototype.hasOwnProperty.call(KNOWN_MISSIONS, missionId)) {
    throw new Error(`unknown mission id: ${missionId}`);
  }
}

function assertValidAmount(amount: number, missionId: string): void {
  if (!Number.isInteger(amount)) {
    throw new Error(`amount must be an integer, got: ${amount}`);
  }
  if (amount <= 0) {
    throw new Error(`amount must be positive, got: ${amount}`);
  }
  if (amount < MIN_AMOUNT || amount > MAX_AMOUNT) {
    throw new Error(`amount out of range [${MIN_AMOUNT}, ${MAX_AMOUNT}]: ${amount}`);
  }
  const cap = KNOWN_MISSIONS[missionId] as number;
  if (amount > cap) {
    throw new Error(`amount ${amount} exceeds mission cap ${cap} for ${missionId}`);
  }
}

function assertValidDay(day: string): void {
  if (typeof day !== 'string' || !DAY_PATTERN.test(day)) {
    throw new Error(`day must be an ISO date (YYYY-MM-DD), got: ${day}`);
  }
}

// Consecutive-day streak counted over the distinct days this mission was
// added, ending at its latest day. Same-day re-adds change nothing.
function missionStreak(entries: readonly LedgerEntry[]): number {
  const days = [...new Set(entries.map((e) => e.day))].sort();
  if (days.length === 0) return 0;

  let streak = 1;
  for (let i = days.length - 1; i > 0; i--) {
    const current = new Date(days[i] as string);
    const previous = new Date(days[i - 1] as string);
    const diffDays = Math.round((current.getTime() - previous.getTime()) / 86400000);
    if (diffDays === 1) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}

export function createLedger(): LedgerState {
  return { entries: [] };
}

// Pure: returns a NEW ledger state; the input is never mutated.
export function addPoints(
  ledger: LedgerState,
  missionId: string,
  amount: number,
  day: string,
): LedgerState {
  assertKnownMission(missionId);
  assertValidAmount(amount, missionId);
  assertValidDay(day);
  return { entries: [...ledger.entries, { missionId, amount, day }] };
}

export function getTotal(ledger: LedgerState): number {
  return ledger.entries.reduce((sum, e) => sum + e.amount, 0);
}

export function getMissionPoints(ledger: LedgerState, missionId: string): MissionSummary {
  assertKnownMission(missionId);
  const entries = ledger.entries.filter((e) => e.missionId === missionId);
  return {
    points: entries.reduce((sum, e) => sum + e.amount, 0),
    streak: missionStreak(entries),
  };
}

// The full mission catalog: id, display title, canonical point cap,
// verification method, and category (missions.md idiom). Pure, JSON-ready.
export function getMissions(): MissionInfo[] {
  return [...MISSION_CATALOG];
}
