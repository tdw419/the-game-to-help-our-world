import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildGhowSite,
  REPO_ROOT,
  resolveMissionsFromProject,
  validateGhowContent,
} from '../scripts/cms.mjs';
import { getMissions } from './core/points.ts';

describe('GlyphPress CMS integration', () => {
  it('validates content/ cleanly and keeps mission catalog 100% synced with pure core', async () => {
    const { project, validation } = await validateGhowContent(REPO_ROOT);
    expect(validation.valid).toBe(true);
    expect(validation.errors).toEqual([]);

    const cmsMissions = resolveMissionsFromProject(project);
    expect(cmsMissions).toEqual(getMissions());
  });

  it('rejects Two-Ledger Law violations and out-of-range mission caps in content/', async () => {
    const tmp = await mkdtemp(path.join(tmpdir(), 'ghow-policy-'));
    try {
      await cp(path.join(REPO_ROOT, 'content'), path.join(tmp, 'content'), { recursive: true });
      const missionsPath = path.join(tmp, 'content/collections/missions.json');
      const missions = JSON.parse(await readFile(missionsPath, 'utf8')) as Record<string, unknown>[];
      missions.push({
        id: 'bad-fiat-mission',
        title: 'Earn cash payout for chores',
        points: 50,
        verification: 'honor system',
        category: 'animal-wildlife',
      });
      await writeFile(missionsPath, JSON.stringify(missions, null, 2));

      const { validation } = await validateGhowContent(tmp);
      expect(validation.valid).toBe(false);
      const codes = validation.errors.map((e) => e.code);
      expect(codes).toContain('POLICY_TWO_LEDGER_LAW');
      expect(codes).toContain('FIELD_MAX');
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });

  it('builds combined dist/ preserving tap-to-log game UI + pure-core points.js alongside CMS, /admin, API, and GeOS tiles', async () => {
    const outDir = await mkdtemp(path.join(tmpdir(), 'ghow-dist-'));
    try {
      const report = await buildGhowSite({
        repoRoot: REPO_ROOT,
        outDir,
        generatedAt: '2026-12-26T00:00:00.000Z',
      });

      expect(report.files).toContain('index.html');
      expect(report.files).toContain('points.js');
      expect(report.files).toContain('portal.html');
      expect(report.files).toContain('collections/missions.html');
      expect(report.files).toContain('articles/two-ledger-law.html');
      expect(report.files).toContain('articles/how-missions-work.html');
      expect(report.files).toContain('admin/index.html');
      expect(report.files).toContain('admin/admin.js');
      expect(report.files).toContain('api/v1/manifest.json');
      expect(report.files).toContain('api/v1/collections/missions.json');
      expect(report.files).toContain('geos/pixel_page_spec.json');
      expect(report.files).toContain('geos/site.glyph');
      expect(report.files).toContain('.nojekyll');

      // Root index.html must remain the tap-to-log game UI importing ./points.js
      const gameHtml = await readFile(path.join(outDir, 'index.html'), 'utf8');
      expect(gameHtml).toContain("from './points.js'");
      expect(gameHtml).toContain('ghow-ledger-v1');
      expect(gameHtml).toContain('href="./portal.html"');
      expect(gameHtml).toContain('href="./admin/index.html"');

      // Compiled points.js must expose the closed pure-core ledger API
      const pointsJs = await readFile(path.join(outDir, 'points.js'), 'utf8');
      expect(pointsJs).toContain('export function addPoints');
      expect(pointsJs).toContain('export function getMissions');

      // Portal & GeOS Hilbert spec
      const portalHtml = await readFile(path.join(outDir, 'portal.html'), 'utf8');
      expect(portalHtml).toContain('Geometry OS Spatial Map');
      expect(portalHtml).toContain('Play Game');

      const spec = JSON.parse(await readFile(path.join(outDir, 'geos/pixel_page_spec.json'), 'utf8'));
      expect(spec.format).toBe('geos-pixel-page-spec/v1');
      expect(spec.vcc.manifestSha256).toMatch(/^[a-f0-9]{64}$/);
      expect(spec.grid.usedTiles).toBeGreaterThanOrEqual(19);

      // Checksum manifest covers host-app files + GeOS spec
      const manifest = JSON.parse(await readFile(path.join(outDir, 'api/v1/manifest.json'), 'utf8'));
      expect(manifest.files['index.html'].sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(manifest.files['points.js'].sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(manifest.files['portal.html'].sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(manifest.files['geos/pixel_page_spec.json'].sha256).toMatch(/^[a-f0-9]{64}$/);
    } finally {
      await rm(outDir, { recursive: true, force: true });
    }
  });
});
