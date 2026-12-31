// rung005 RED gates: Glyph Garden — ledger-rendered tile garden
// (pure-core derivation + site renderer).
//
// Gates (ticket stage-1):
//   1. Determinism oracle: same (entries, day) -> deep-equal garden across
//      repeated calls; no Date.now()/Math.random()/new Date() in garden.ts.
//   2. G1 — derived only from ledger state: derivation takes (entries, day)
//      and nothing else; differing ledgers -> differing gardens; input is
//      never mutated (deep-frozen input).
//   3. G2 — visual-only synergies: getTotal unchanged by deriveGarden; no
//      point-value fields in the output; no banned cash-surface vocabulary
//      in the source (mirrors the points.test.ts regex run).
//   4. G3 — local-only: no fetch/XHR/WebSocket/user-id/account surface in
//      garden.ts or the site renderer; the renderer reads the existing
//      localStorage ledger key only and never writes it.
//   5. Category coverage: all 8 canonical categories -> 8 distinct motifs;
//      unknown categories fall back (never crash).
//   6. Edges: empty ledger -> empty garden; 1 entry -> 1 tile; blooms appear
//      only when >= 2 same-category tiles sit orthogonally adjacent.
//   7. Allowlist discipline: enforced in points.test.ts (same change).
//   8. Dist shipping: buildGhowSite ships garden.js + garden-core.js with a
//      deterministic manifestSha256; index.html wires the locked copy.
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { addPoints, createLedger, getMissions, getTotal } from './points';
import type { LedgerEntry, LedgerState } from './points';
import { deriveGarden } from './garden';
import type { GardenLayout } from './garden';
import GARDEN_SOURCE from './garden.ts?raw';
import GARDEN_JS_SOURCE from '../../site/garden.js?raw';
import GARDEN_CORE_SOURCE from '../../site/garden-core.js?raw';
import { buildGhowSite, REPO_ROOT } from '../../scripts/cms.mjs';

const DAY = '2026-12-31';
const INDEX_PATH = path.join(REPO_ROOT, 'site/index.html');

function ledgerWith(...specs: Array<[missionId: string, amount: number]>): LedgerState {
  let ledger = createLedger();
  for (const [missionId, amount] of specs) {
    ledger = addPoints(ledger, missionId, amount, DAY);
  }
  return ledger;
}

// ANIMAL_W: 'volunteer-animal-shelter' (15 pts); HEALTH: 'learn-first-aid' (30 pts).
const ANIMAL = 'volunteer-animal-shelter';
const HEALTH = 'learn-first-aid';

describe('rung005: determinism oracle', () => {
  it('same entries + same day -> deep-equal garden across repeated calls', () => {
    const ledger = ledgerWith([ANIMAL, 15], [HEALTH, 30], [ANIMAL, 15]);
    const a: GardenLayout = deriveGarden(ledger.entries, DAY);
    const b: GardenLayout = deriveGarden(ledger.entries, DAY);
    expect(a).toEqual(b);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));

    // DISTINCT-INPUT GATE: two ledgers differing ONLY by logged missions
    // produce different gardens (the derivation is not a constant).
    const other = ledgerWith([HEALTH, 30]);
    expect(deriveGarden(other.entries, DAY)).not.toEqual(a);
  });

  it('garden.ts source contains no wall-clock or randomness calls', () => {
    expect(GARDEN_SOURCE).not.toMatch(/Date\.now|Math\.random|new Date/);
  });
});

describe('rung005: G1 — derived only from ledger state', () => {
  it('deriveGarden never mutates a deep-frozen input ledger', () => {
    const ledger = ledgerWith([ANIMAL, 15], [HEALTH, 30]);
    const snapshot = JSON.stringify(ledger);
    const frozen: LedgerState = Object.freeze({
      entries: Object.freeze(ledger.entries.map((e) => Object.freeze({ ...e }))) as LedgerEntry[],
    });
    expect(() => deriveGarden(frozen.entries, DAY)).not.toThrow();
    expect(JSON.stringify(frozen)).toBe(snapshot);
  });

  it('garden shape depends only on the entries array and the day string', () => {
    const ledger = ledgerWith([ANIMAL, 15], [HEALTH, 30], [ANIMAL, 8]);
    const fromLedger = deriveGarden(ledger.entries, DAY);
    const handCopied: LedgerEntry[] = JSON.parse(JSON.stringify(ledger.entries)) as LedgerEntry[];
    expect(deriveGarden(handCopied, DAY)).toEqual(fromLedger);
  });
});

describe('rung005: G2 — visual-only synergies (two-ledger law)', () => {
  it('adjacency blooms change nothing numeric: getTotal identical before and after', () => {
    const ledger = ledgerWith([ANIMAL, 15], [ANIMAL, 15], [HEALTH, 30]);
    const before = getTotal(ledger);
    const garden = deriveGarden(ledger.entries, DAY);
    expect(getTotal(ledger)).toBe(before);
    expect(ledger.entries).toHaveLength(3);
    // The garden itself carries blooms (visual markers), and the ledger is untouched.
    expect(garden.tiles.length).toBe(3);
    expect(JSON.parse(JSON.stringify(ledger))).toEqual(ledger);
  });

  it('the garden output has no point-value fields beyond structural display fields', () => {
    const ledger = ledgerWith([ANIMAL, 15], [HEALTH, 30]);
    const garden = deriveGarden(ledger.entries, DAY);
    expect(garden.tiles.length).toBeGreaterThan(0);
    const tileKeys = Object.keys(garden.tiles[0] as object).sort();
    expect(tileKeys).toEqual(
      ['bloomed', 'category', 'col', 'hue', 'intensity', 'missionId', 'motif', 'row', 'size', 'variant'].sort(),
    );
    const layoutKeys = Object.keys(garden).sort();
    expect(layoutKeys).toEqual(['bloomCount', 'tiles']);
  });

  it('garden.ts source contains none of the banned cash-surface vocabulary', () => {
    const banned = /\b(usd|cash|convert|transfer|fiat|redeem|payout|withdraw)\w*\b/i;
    expect(GARDEN_SOURCE.match(new RegExp(banned.source, 'gi'))).toBeNull();
  });
});

describe('rung005: G3 — local-only surfaces', () => {
  it('garden.ts has no DOM, storage, or network surface', () => {
    expect(GARDEN_SOURCE).not.toMatch(/document\.|window\.|localStorage|fetch\(|XMLHttpRequest|WebSocket/);
  });

  it('the site renderer has no network/account surface and reads the ledger key only', () => {
    expect(GARDEN_JS_SOURCE).not.toMatch(/fetch\(|XMLHttpRequest|WebSocket|user-?id|account/i);
    // Exactly one ghow- storage key: the existing ledger key, never written.
    expect(GARDEN_JS_SOURCE.match(/ghow-[a-z0-9-]+/g)).toEqual(['ghow-ledger-v1']);
    expect(GARDEN_JS_SOURCE).not.toContain('setItem');
  });

  it('the compiled garden core shipped to the site has no network/account surface', () => {
    expect(GARDEN_CORE_SOURCE).not.toMatch(/fetch\(|XMLHttpRequest|WebSocket|user-?id|account/i);
    expect(GARDEN_CORE_SOURCE).toContain('deriveGarden');
  });
});

describe('rung005: category coverage', () => {
  it('every canonical category maps to a distinct tile motif', () => {
    const missions = getMissions();
    const categories = [...new Set(missions.map((m) => m.category))];
    expect(categories).toHaveLength(8);

    const motifs = categories.map((category) => {
      const mission = missions.find((m) => m.category === category) as {
        id: string;
        points: number;
      };
      const ledger = ledgerWith([mission.id, mission.points]);
      const garden = deriveGarden(ledger.entries, DAY);
      expect(garden.tiles).toHaveLength(1);
      expect(garden.tiles[0]?.category).toBe(category);
      return garden.tiles[0]?.motif;
    });
    expect(new Set(motifs).size).toBe(8);
  });

  it('unknown/missing categories fall back to a default motif without crashing', () => {
    const missions = getMissions();
    const canonicalMotifs = new Set(
      missions.map((m) => deriveGarden(ledgerWith([m.id, m.points]).entries, DAY).tiles[0]?.motif),
    );
    // Hand-crafted entry (bypasses addPoints validation on purpose).
    const odd = deriveGarden([{ missionId: 'not-in-catalog', amount: 5, day: DAY }], DAY);
    expect(odd.tiles).toHaveLength(1);
    expect(canonicalMotifs.has(odd.tiles[0]?.motif as string)).toBe(false);
  });
});

describe('rung005: edges', () => {
  it('empty ledger -> empty garden without crashing', () => {
    const empty = deriveGarden([], DAY);
    expect(empty.tiles).toHaveLength(0);
    expect(empty.bloomCount).toBe(0);
  });

  it('one entry -> exactly one unbloomed tile', () => {
    const one = deriveGarden(ledgerWith([HEALTH, 30]).entries, DAY);
    expect(one.tiles).toHaveLength(1);
    expect(one.tiles[0]?.bloomed).toBe(false);
    expect(one.bloomCount).toBe(0);
  });

  it('blooms appear only when >= 2 same-category tiles sit orthogonally adjacent', () => {
    // Two same-category tiles: spiral places them adjacent -> both bloom.
    const pair = deriveGarden(ledgerWith([ANIMAL, 15], [ANIMAL, 8]).entries, DAY);
    expect(pair.tiles).toHaveLength(2);
    expect(pair.tiles.every((t) => t.bloomed)).toBe(true);
    expect(pair.bloomCount).toBe(2);

    // Same category twice but separated by a different-category tile:
    // spiral tiles 0 and 2 are diagonal, never orthogonal -> no bloom.
    const separated = deriveGarden(
      ledgerWith([ANIMAL, 15], [HEALTH, 30], [ANIMAL, 8]).entries,
      DAY,
    );
    expect(separated.tiles).toHaveLength(3);
    expect(separated.bloomCount).toBe(0);
    expect(separated.tiles.every((t) => !t.bloomed)).toBe(true);
  });
});

describe('rung005: dist shipping', () => {
  it('buildGhowSite ships garden.js + garden-core.js with a deterministic manifestSha256', async () => {
    const out1 = await mkdtemp(path.join(tmpdir(), 'ghow-garden1-'));
    const out2 = await mkdtemp(path.join(tmpdir(), 'ghow-garden2-'));
    try {
      const generatedAt = '2026-12-31T00:00:00.000Z';
      const r1 = await buildGhowSite({ repoRoot: REPO_ROOT, outDir: out1, generatedAt });
      const r2 = await buildGhowSite({ repoRoot: REPO_ROOT, outDir: out2, generatedAt });

      for (const f of ['garden.js', 'garden-core.js', 'index.html']) {
        expect(r1.files).toContain(f);
      }
      expect(r1.manifestSha256).toMatch(/^[a-f0-9]{64}$/);
      expect(r2.manifestSha256).toBe(r1.manifestSha256);

      // The manifest checksums cover the garden artifacts and match file bytes.
      const { createHash } = await import('node:crypto');
      const manifest = JSON.parse(
        await readFile(path.join(out1, 'api/v1/manifest.json'), 'utf8'),
      ) as { files: Record<string, { sha256: string }> };
      for (const f of ['garden.js', 'garden-core.js']) {
        const bytes = await readFile(path.join(out1, f));
        const sha = createHash('sha256').update(bytes).digest('hex');
        expect(manifest.files[f]?.sha256, `manifest entry for ${f}`).toBe(sha);
      }

      // garden-core.js is the compiled pure-core derivation importing ./points.js.
      const coreJs = await readFile(path.join(out1, 'garden-core.js'), 'utf8');
      expect(coreJs).toContain('deriveGarden');
      expect(coreJs).toContain("from './points.js'");
    } finally {
      await rm(out1, { recursive: true, force: true });
      await rm(out2, { recursive: true, force: true });
    }
  });

  it('index.html wires the garden section with locked copy above the mission list', async () => {
    const html = await readFile(INDEX_PATH, 'utf8');
    expect(html).toContain('Your garden');
    expect(html).toContain('Each tile is a mission you logged.');
    expect(html).toContain("from './garden.js'");

    const gardenIdx = html.indexOf('id="garden"');
    const missionsIdx = html.indexOf('id="missions"');
    expect(gardenIdx).toBeGreaterThan(-1);
    expect(missionsIdx).toBeGreaterThan(gardenIdx);

    // Locked-copy discipline: tiles EARNED (distance covered), no gap framing,
    // no purchase surface, no community-mosaic or share CTA (deferred rungs).
    expect(html).not.toMatch(/to next level|remaining|unlock|buy|purchase|gift|community mosaic|share your garden/i);
  });
});
