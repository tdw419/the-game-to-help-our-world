// Glyph Garden — pure derivation of a tile garden from the points ledger.
//
// Framework-free TypeScript, zero DOM/storage/network deps: this module takes
// (entries, day) and returns a plain JSON-ready GardenLayout. Same ledger
// bytes + same day string -> byte-for-byte identical garden, forever.
//
// TWO-LEDGER LAW: the garden is presentation data derived FROM the ledger.
// It never writes to the ledger, never affects point totals, and carries no
// point-value fields beyond structural display fields (size/intensity are
// effort buckets, not point values). The closed export allowlist and the
// banned-vocabulary grep in src/core/points.test.ts gate this module too.
//
// Determinism: FNV-1a content hash of (entries JSON, day) seeds a mulberry32
// PRNG; placement is a fixed spiral; no wall-clock or randomness calls.
import { getMissions } from './points.ts';
import type { LedgerEntry } from './points.ts';

export interface GardenTile {
  missionId: string;
  category: string;
  motif: string;
  row: number;
  col: number;
  // Effort bucket from the entry amount (3–8 -> 1, 9–15 -> 2, 16–30 -> 3),
  // mirroring the phone-picker effort idiom. A display bucket, NOT points.
  size: 1 | 2 | 3;
  // 0..1 visual shade derived from the entry amount. Display only.
  intensity: number;
  hue: number;
  // PRNG-derived glyph variant (0..3). Presentation jitter only.
  variant: number;
  // True when an orthogonal neighbor tile shares this tile's category.
  bloomed: boolean;
}

export interface GardenLayout {
  tiles: GardenTile[];
  // Number of bloomed tiles (tiles with at least one same-category
  // orthogonal neighbor). Zero for scattered gardens.
  bloomCount: number;
}

// Tile motif per canonical mission category (content/collections/missions.json
// via getMissions). Eight plant motifs, one per category; anything outside the
// canonical set falls back to DEFAULT_MOTIF and never crashes.
const CATEGORY_MOTIFS: Readonly<Record<string, string>> = {
  'Animal & Wildlife Care': 'wildflower',
  'Mental Health & Emotional Support': 'lavender',
  'Accessibility & Inclusion': 'marigold',
  'Emergency Preparedness & Response': 'sunflower',
  'Transportation & Mobility Support': 'clover',
  'Innovation & Problem-Solving': 'tulip',
  'Health & Wellness Support': 'fern',
  'Digital Equity & Literacy': 'bluebell',
};

const DEFAULT_MOTIF = 'seedling';

// FNV-1a 32-bit content hash. Pure integer math — engine-stable.
function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

// mulberry32 PRNG seeded from the FNV-1a hash. Pure integer math.
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fixed spiral placement: cell i lands on a deterministic spiral position.
// Ring r walks south edge -> east edge -> north edge -> west edge, so tile i
// and tile i+1 are always orthogonally adjacent, while tiles 0 and 2 are
// diagonal (row/col distance 2 apart orthogonally — never neighbors).
function spiralPosition(i: number): { row: number; col: number } {
  if (i === 0) return { row: 0, col: 0 };
  let ring = 1;
  let remaining = i - 1;
  for (;;) {
    const side = 2 * ring;
    if (remaining < side) {
      return { row: ring, col: -(ring - 1) + remaining }; // south edge, eastward
    }
    remaining -= side;
    if (remaining < side) {
      return { row: ring - 1 - remaining, col: ring }; // east edge, northward
    }
    remaining -= side;
    if (remaining < side) {
      return { row: -ring, col: ring - 1 - remaining }; // north edge, westward
    }
    remaining -= side;
    if (remaining < side) {
      return { row: -(ring - 1) + remaining, col: -ring }; // west edge, southward
    }
    remaining -= side;
    ring += 1;
  }
}

function sizeBucket(amount: number): 1 | 2 | 3 {
  if (amount >= 20) return 3;
  if (amount >= 9) return 2;
  return 1;
}

// Pure: deriveGarden takes (entries, day) and nothing else, reads no global
// state, and never mutates its input. The output is plain-JSON serializable.
export function deriveGarden(
  entries: readonly LedgerEntry[],
  day: string,
): GardenLayout {
  const seed = fnv1a(JSON.stringify(entries) + '|' + day);
  const nextRandom = mulberry32(seed);

  const categoryByMission = new Map<string, string>();
  for (const mission of getMissions()) {
    categoryByMission.set(mission.id, mission.category);
  }

  const tiles: GardenTile[] = entries.map((entry, index) => {
    const category = categoryByMission.get(entry.missionId) ?? 'Garden Guest';
    const position = spiralPosition(index);
    const amount = typeof entry.amount === 'number' ? entry.amount : 0;
    return {
      missionId: entry.missionId,
      category,
      motif: CATEGORY_MOTIFS[category] ?? DEFAULT_MOTIF,
      row: position.row,
      col: position.col,
      size: sizeBucket(amount),
      intensity: Math.round(Math.min(Math.max((amount - 3) / 27, 0), 1) * 1000) / 1000,
      hue: fnv1a(category) % 360,
      variant: Math.floor(nextRandom() * 4),
      bloomed: false,
    };
  });

  // Visual-only synergy: same-category orthogonal neighbors bloom together.
  // Presentation data only — nothing here touches any point total.
  for (let i = 0; i < tiles.length; i++) {
    for (let j = i + 1; j < tiles.length; j++) {
      const a = tiles[i] as GardenTile;
      const b = tiles[j] as GardenTile;
      if (a.category === b.category && Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1) {
        a.bloomed = true;
        b.bloomed = true;
      }
    }
  }

  const bloomCount = tiles.filter((t) => t.bloomed).length;
  return { tiles, bloomCount };
}
