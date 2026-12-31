// Glyph Garden renderer — thin ES module over the compiled pure-core
// derivation (./garden-core.js). Zero framework, zero bundler.
//
// Local-only: reads ONLY the existing localStorage ledger key, never writes
// storage, and performs no network activity of any kind.
// TWO-LEDGER LAW: the garden is presentation data derived from the ledger —
// it can never change what the ledger says.
import { deriveGarden } from './garden-core.js';

export const LEDGER_KEY = 'ghow-ledger-v1';

export function loadLedgerEntries(storage) {
  try {
    const raw = storage.getItem(LEDGER_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.entries)) return parsed.entries;
    }
  } catch {
    // Corrupt or unavailable storage: render an empty garden, never crash.
  }
  return [];
}

// One plant glyph per motif (8 canonical categories + the fallback motif).
const MOTIF_GLYPHS = {
  wildflower: '\u{273F}',
  lavender: '\u{2741}',
  marigold: '\u{2740}',
  sunflower: '\u{2743}',
  clover: '\u{2618}',
  tulip: '\u{2742}',
  fern: '\u{2766}',
  bluebell: '\u{273D}',
  seedling: '\u{273B}',
};

// Render the derived layout as plain SVG: one rounded tile per logged
// mission, tile size/intensity from the effort bucket, a bloom dot on tiles
// whose orthogonal neighbors share their category. Pure DOM output — the
// ledger and the derivation are never written to.
export function renderGardenTiles(tilesRoot, layout, unit = 30) {
  tilesRoot.textContent = '';
  if (!layout || layout.tiles.length === 0) return;

  const rows = layout.tiles.map((t) => t.row);
  const cols = layout.tiles.map((t) => t.col);
  const minRow = Math.min(...rows);
  const maxRow = Math.max(...rows);
  const minCol = Math.min(...cols);
  const maxCol = Math.max(...cols);
  const pad = 1; // one empty cell of breathing room around the garden
  const width = (maxCol - minCol + 1 + 2 * pad) * unit;
  const height = (maxRow - minRow + 1 + 2 * pad) * unit;
  const ns = 'http://www.w3.org/2000/svg';

  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
  svg.setAttribute('width', '100%');
  svg.setAttribute('role', 'img');
  svg.setAttribute(
    'aria-label',
    'Garden with ' + layout.tiles.length + ' tiles and ' + layout.bloomCount + ' bloomed',
  );

  for (const t of layout.tiles) {
    const x = (t.col - minCol + pad) * unit;
    const y = (t.row - minRow + pad) * unit;
    const tile = Math.round(unit * (0.62 + 0.12 * t.size));
    const g = document.createElementNS(ns, 'g');

    const rect = document.createElementNS(ns, 'rect');
    rect.setAttribute('x', String(x + (unit - tile) / 2));
    rect.setAttribute('y', String(y + (unit - tile) / 2));
    rect.setAttribute('width', String(tile));
    rect.setAttribute('height', String(tile));
    rect.setAttribute('rx', String(Math.round(tile / 4)));
    const lightness = 18 + Math.round(t.intensity * 14);
    rect.setAttribute('fill', 'hsl(' + t.hue + ', 45%, ' + lightness + '%)');
    rect.setAttribute('stroke', t.bloomed ? '#ffd479' : '#28513e');
    g.appendChild(rect);

    const glyph = document.createElementNS(ns, 'text');
    glyph.setAttribute('x', String(x + unit / 2));
    glyph.setAttribute('y', String(y + unit / 2 + unit * 0.18));
    glyph.setAttribute('text-anchor', 'middle');
    glyph.setAttribute('font-size', String(Math.round(unit * 0.55)));
    glyph.textContent = MOTIF_GLYPHS[t.motif] ?? MOTIF_GLYPHS.seedling;
    if (t.variant % 2 === 1) {
      glyph.setAttribute('transform', 'rotate(90 ' + (x + unit / 2) + ' ' + (y + unit / 2) + ')');
    }
    g.appendChild(glyph);

    if (t.bloomed) {
      const bloom = document.createElementNS(ns, 'circle');
      bloom.setAttribute('cx', String(x + unit / 2));
      bloom.setAttribute('cy', String(y + unit * 0.22));
      bloom.setAttribute('r', String(Math.round(unit * 0.09)));
      bloom.setAttribute('fill', '#ffd479');
      g.appendChild(bloom);
    }

    svg.appendChild(g);
  }

  tilesRoot.appendChild(svg);
}

// Wire the garden to the existing ledger storage. Returns a refresh() handle
// so the shared tap-to-log path can re-derive after each logged mission.
// Same ledger bytes + same day -> identical garden (determinism lives in the
// pure core; this module only reads and renders).
export function mountGarden({ section, tiles, storage, dayKey }) {
  function refresh() {
    const entries = loadLedgerEntries(storage);
    const layout = deriveGarden(entries, typeof dayKey === 'function' ? dayKey() : '');
    section.hidden = layout.tiles.length === 0;
    renderGardenTiles(tiles, layout);
  }
  refresh();
  return { refresh };
}
