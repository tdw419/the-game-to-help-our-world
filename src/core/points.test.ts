import { describe, it, expect } from 'vitest';
import * as points from './points';
import * as garden from './garden';
import SOURCE from './points.ts?raw';
import GARDEN_SOURCE from './garden.ts?raw';

// Canonical mission ids and their point values come from missions.md (3–30 idiom).
const MISSION_A = 'volunteer-animal-shelter'; // 15 pts
const MISSION_B = 'learn-first-aid'; // 30 pts
const DAY_1 = '2026-12-10';
const DAY_2 = '2026-12-11';
const DAY_3 = '2026-12-12';

describe('points ledger', () => {
  it('adds points for known missions and accumulates a correct total', () => {
    let ledger = points.createLedger();
    expect(points.getTotal(ledger)).toBe(0);

    ledger = points.addPoints(ledger, MISSION_A, 15, DAY_1);
    expect(points.getTotal(ledger)).toBe(15);

    ledger = points.addPoints(ledger, MISSION_A, 15, DAY_2);
    ledger = points.addPoints(ledger, MISSION_B, 30, DAY_2);
    expect(points.getTotal(ledger)).toBe(60);
    expect(points.getMissionPoints(ledger, MISSION_A).points).toBe(30);
    expect(points.getMissionPoints(ledger, MISSION_B).points).toBe(30);
  });

  it('rejects negative and non-positive amounts; totals never decrease via add', () => {
    let ledger = points.createLedger();
    ledger = points.addPoints(ledger, MISSION_A, 15, DAY_1);

    expect(() => points.addPoints(ledger, MISSION_A, -5, DAY_1)).toThrow();
    expect(() => points.addPoints(ledger, MISSION_A, 0, DAY_1)).toThrow();
    expect(() => points.addPoints(ledger, MISSION_A, -5, 'not-a-day')).toThrow();

    // failed adds must not mutate the ledger
    expect(points.getTotal(ledger)).toBe(15);
    expect(ledger.entries).toHaveLength(1);
  });

  it('rejects unknown mission ids', () => {
    let ledger = points.createLedger();
    expect(() => points.addPoints(ledger, 'become-a-millionaire', 10, DAY_1)).toThrow();
    expect(points.getTotal(ledger)).toBe(0);

    ledger = points.addPoints(ledger, MISSION_A, 15, DAY_1);
    expect(() => points.addPoints(ledger, 'free-lunch-voucher', 10, DAY_2)).toThrow();
    expect(points.getTotal(ledger)).toBe(15);
  });

  it('enforces the two-ledger law: closed export allowlist, no cash/usd/convert/transfer surface', () => {
    // Closed allowlist: exactly these exports, nothing else.
    expect(Object.keys(points).sort()).toEqual(
      ['addPoints', 'createLedger', 'getMissionPoints', 'getMissions', 'getTotal'].sort(),
    );

    // No fiat/cash/conversion/transfer vocabulary anywhere in the module source.
    const banned = /\b(usd|cash|convert|transfer|fiat|redeem|payout|withdraw)\w*\b/i;
    const match = SOURCE.match(new RegExp(banned.source, 'gi'));
    expect(match).toBeNull();

    // Pure-core discipline: no react / DOM / network surface in src/core.
    const bannedImports = /(from\s+['"](react|react-dom|node:http|node:https|node:net)['"]|fetch\(|XMLHttpRequest|document\.|window\.)/;
    expect(SOURCE.match(bannedImports)).toBeNull();
  });

  // rung005: the Glyph Garden core joins the two-ledger gate — closed export
  // allowlist (deliberate extension, same change), same banned cash vocabulary,
  // same pure-core no-DOM/no-network discipline.
  it('garden core obeys the two-ledger law: closed export allowlist, no cash vocabulary, no DOM/network/storage surface', () => {
    expect(Object.keys(garden).sort()).toEqual(['deriveGarden']);

    const banned = /\b(usd|cash|convert|transfer|fiat|redeem|payout|withdraw)\w*\b/i;
    expect(GARDEN_SOURCE.match(new RegExp(banned.source, 'gi'))).toBeNull();

    const bannedSurface =
      /(from\s+['"](react|react-dom|node:http|node:https|node:net)['"]|fetch\(|XMLHttpRequest|document\.|window\.|localStorage|WebSocket)/;
    expect(GARDEN_SOURCE.match(bannedSurface)).toBeNull();
  });

  it('streak helper: consecutive-day adds increase the streak, same-day re-add does not', () => {
    let ledger = points.createLedger();
    ledger = points.addPoints(ledger, MISSION_A, 15, DAY_1);
    expect(points.getMissionPoints(ledger, MISSION_A).streak).toBe(1);

    // distinct inputs must yield distinct streak values before asserting monotonic growth
    ledger = points.addPoints(ledger, MISSION_A, 15, DAY_2);
    expect(points.getMissionPoints(ledger, MISSION_A).streak).toBe(2);

    // same-day re-add: total grows, streak must not
    ledger = points.addPoints(ledger, MISSION_A, 15, DAY_2);
    expect(points.getTotal(ledger)).toBe(45);
    expect(points.getMissionPoints(ledger, MISSION_A).streak).toBe(2);

    // consecutive day 3 keeps growing
    ledger = points.addPoints(ledger, MISSION_A, 15, DAY_3);
    expect(points.getMissionPoints(ledger, MISSION_A).streak).toBe(3);

    // a different mission's streak is independent
    expect(points.getMissionPoints(ledger, MISSION_B).streak).toBe(0);
  });

  it('getMissions returns the missions.md catalog: ids accepted by addPoints, caps in 3–30, JSON-ready', () => {
    const missions = points.getMissions();
    expect(missions.length).toBe(48); // full canonical missions.md catalog (8 categories × 6)

    // every catalog id is accepted by the ledger, at exactly its canonical cap
    let ledger = points.createLedger();
    for (const m of missions) {
      expect(m.id.length).toBeGreaterThan(0);
      expect(m.title.length).toBeGreaterThan(0);
      expect(m.verification.length).toBeGreaterThan(0);
      expect(m.category.length).toBeGreaterThan(0);
      expect(m.points).toBeGreaterThanOrEqual(3);
      expect(m.points).toBeLessThanOrEqual(30);
      ledger = points.addPoints(ledger, m.id, m.points, DAY_1);
    }
    expect(points.getTotal(ledger)).toBe(missions.reduce((s, m) => s + m.points, 0));

    // plain-JSON round trip, stable order across calls
    expect(JSON.parse(JSON.stringify(missions))).toEqual(missions);
    expect(points.getMissions()).toEqual(missions);
  });

  it('ledger state is plain-JSON serializable and round-trips losslessly', () => {
    let ledger = points.createLedger();
    ledger = points.addPoints(ledger, MISSION_A, 15, DAY_1);
    ledger = points.addPoints(ledger, MISSION_B, 30, DAY_2);

    const json = JSON.stringify(ledger);
    const restored = JSON.parse(json) as typeof ledger;

    expect(restored).toEqual(ledger);
    expect(points.getTotal(restored)).toBe(points.getTotal(ledger));
    expect(points.getMissionPoints(restored, MISSION_A)).toEqual(
      points.getMissionPoints(ledger, MISSION_A),
    );

    // the restored state keeps working as a ledger
    const resumed = points.addPoints(restored, MISSION_A, 15, DAY_2);
    expect(points.getTotal(resumed)).toBe(60);
    expect(points.getMissionPoints(resumed, MISSION_A).streak).toBe(2);
  });
});
