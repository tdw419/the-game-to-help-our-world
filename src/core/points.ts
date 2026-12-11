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

// Known mission set, drawn from missions.md point values (3–30).
const KNOWN_MISSIONS: Readonly<Record<string, number>> = {
  'report-injured-wildlife': 3,
  'add-alt-text-social-images': 3,
  'share-mental-health-resources': 5,
  'check-in-on-someone-struggling': 8,
  'clean-up-nature-debris': 8,
  'learn-sign-language-phrases': 8,
  'document-failure-lessons': 10,
  'advocate-wheelchair-accessibility': 10,
  'volunteer-animal-shelter': 15,
  'create-wildlife-garden': 15,
  'learn-first-aid': 30,
  'create-tools-helping-others': 30,
};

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
