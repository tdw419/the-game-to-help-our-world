#!/usr/bin/env node
// GlyphPress integration runner for The Game to Help Our World.
// Preserves the pure-core points ledger (src/core/points.ts) and tap-to-log game UI
// (site/index.html) while letting GlyphPress validate & compile content/, /admin,
// frozen /api/v1/* JSON endpoints, and Geometry OS Hilbert spatial tiles.
import { execFileSync } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { deviceDoableMissions, DEVICE_DOABLE_VERIFICATIONS } from '../site/phone-picker.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '..');

const START_MARKER = '// <glyphpress:missions:start>';
const END_MARKER = '// <glyphpress:missions:end>';

async function loadGlyphPress() {
  const custom = process.env.GLYPHPRESS_MODULE;
  const target = custom
    ? pathToFileURL(path.resolve(custom)).href
    : pathToFileURL(path.join(REPO_ROOT, 'tools/glyphpress/index.js')).href;
  return import(target);
}

async function loadGlyphPressCli() {
  const target = pathToFileURL(path.join(REPO_ROOT, 'tools/glyphpress/cli.js')).href;
  return import(target);
}

function quoteTs(value) {
  return `'${String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
}

/**
 * Resolve CMS mission records + category IDs into the pure-core MissionInfo shape.
 */
export function resolveMissionsFromProject(project) {
  const catTitles = new Map(project.categories.map((c) => [c.id, c.title]));
  const raw = project.collections.missions ?? [];
  return raw.map((m) => ({
    id: String(m.id),
    title: String(m.title),
    points: Number(m.points),
    verification: String(m.verification),
    category: catTitles.get(String(m.category)) ?? String(m.category),
  }));
}

/**
 * Render the MISSION_CATALOG TypeScript block inside src/core/points.ts.
 */
export function renderCatalogBlock(missions) {
  const rows = missions.map(
    (m) =>
      `  { id: ${quoteTs(m.id)}, title: ${quoteTs(m.title)}, points: ${m.points}, verification: ${quoteTs(m.verification)}, category: ${quoteTs(m.category)} },`,
  );
  return [
    START_MARKER,
    'const MISSION_CATALOG: readonly MissionInfo[] = [',
    ...rows,
    '];',
    END_MARKER,
  ].join('\n');
}

/**
 * Compile src/core/points.ts to browser-ready ESM JS using the local TypeScript compiler.
 */
export async function compilePointsJs(repoRoot = REPO_ROOT) {
  const tmpDir = await mkdtemp(path.join(tmpdir(), 'ghow-points-'));
  try {
    const tscBin = path.join(
      repoRoot,
      'node_modules/.bin',
      process.platform === 'win32' ? 'tsc.cmd' : 'tsc',
    );
    const pointsTs = path.join(repoRoot, 'src/core/points.ts');
    execFileSync(
      tscBin,
      ['--ignoreConfig', pointsTs, '--target', 'ES2022', '--module', 'ESNext', '--strict', '--outDir', tmpDir],
      { cwd: repoRoot, stdio: 'pipe' },
    );
    return await readFile(path.join(tmpDir, 'points.js'), 'utf8');
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
}

/**
 * Compile src/core/garden.ts to browser-ready ESM JS using the local TypeScript
 * compiler. garden.ts imports './points.ts' with an explicit TS extension, so
 * --rewriteRelativeImportExtensions rewrites it to './points.js' in the emit
 * (which resolves against the shipped points.js next to garden-core.js).
 */
export async function compileGardenJs(repoRoot = REPO_ROOT) {
  const tmpDir = await mkdtemp(path.join(tmpdir(), 'ghow-garden-'));
  try {
    const tscBin = path.join(
      repoRoot,
      'node_modules/.bin',
      process.platform === 'win32' ? 'tsc.cmd' : 'tsc',
    );
    const gardenTs = path.join(repoRoot, 'src/core/garden.ts');
    execFileSync(
      tscBin,
      ['--ignoreConfig', gardenTs, '--target', 'ES2022', '--module', 'ESNext', '--strict', '--rewriteRelativeImportExtensions', '--outDir', tmpDir],
      { cwd: repoRoot, stdio: 'pipe' },
    );
    return await readFile(path.join(tmpDir, 'garden.js'), 'utf8');
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
}

/**
 * Load and validate a GlyphPress project root (schema + category refs + Two-Ledger Law).
 */
export async function validateGhowContent(projectRoot = REPO_ROOT) {
  const { loadProject, validateProject } = await loadGlyphPress();
  const project = await loadProject(projectRoot);
  const validation = validateProject(project);
  return { project, validation };
}

/**
 * Sync content/collections/missions.json -> src/core/points.ts + site/points.js.
 */
export async function syncCatalog(repoRoot = REPO_ROOT) {
  const { project, validation } = await validateGhowContent(repoRoot);
  if (!validation.valid) {
    const details = validation.errors.map((e) => `  [${e.code}] ${e.path}: ${e.message}`).join('\n');
    throw new Error(`Refusing to sync invalid CMS content:\n${details}`);
  }

  const missions = resolveMissionsFromProject(project);
  const pointsPath = path.join(repoRoot, 'src/core/points.ts');
  const currentTs = await readFile(pointsPath, 'utf8');
  const startIdx = currentTs.indexOf(START_MARKER);
  const endIdx = currentTs.indexOf(END_MARKER);
  if (startIdx < 0 || endIdx < 0 || endIdx <= startIdx) {
    throw new Error(`Missing ${START_MARKER} / ${END_MARKER} markers in src/core/points.ts`);
  }

  const nextBlock = renderCatalogBlock(missions);
  const updatedTs =
    currentTs.slice(0, startIdx) + nextBlock + currentTs.slice(endIdx + END_MARKER.length);

  const tsChanged = updatedTs !== currentTs;
  if (tsChanged) {
    await writeFile(pointsPath, updatedTs, 'utf8');
  }

  const compiledJs = await compilePointsJs(repoRoot);
  const sitePointsPath = path.join(repoRoot, 'site/points.js');
  let prevJs = '';
  try {
    prevJs = await readFile(sitePointsPath, 'utf8');
  } catch {
    // site/points.js will be written fresh
  }
  const jsChanged = compiledJs !== prevJs;
  if (jsChanged) {
    await writeFile(sitePointsPath, compiledJs, 'utf8');
  }

  const compiledGardenJs = await compileGardenJs(repoRoot);
  const siteGardenCorePath = path.join(repoRoot, 'site/garden-core.js');
  let prevGardenJs = '';
  try {
    prevGardenJs = await readFile(siteGardenCorePath, 'utf8');
  } catch {
    // site/garden-core.js will be written fresh
  }
  const gardenJsChanged = compiledGardenJs !== prevGardenJs;
  if (gardenJsChanged) {
    await writeFile(siteGardenCorePath, compiledGardenJs, 'utf8');
  }

  return { missions, tsChanged, jsChanged, gardenJsChanged };
}

/**
 * Build-time "one thing from my phone" picker config, generated from the
 * canonical catalog (content/collections/missions.json via loadProject) —
 * never hardcoded, so mission-id drift is impossible. Rule (rung004):
 * verification ∈ {honor system, screenshot, link, reflection, documentation,
 * video demonstration}; points 3–8 → "5 minutes, from your phone",
 * 10–15 → "10–15 minutes"; ≥20 excluded.
 */
export function renderPhonePickerConfig(missions) {
  const picked = deviceDoableMissions(missions);
  return {
    version: 'ghow-phone-picker-v1',
    rule: {
      verifications: [...DEVICE_DOABLE_VERIFICATIONS].sort(),
      effortLabels: {
        'points 3-8': '5 minutes, from your phone',
        'points 10-15': '10\u201315 minutes',
      },
      excluded: 'points >= 20, or verification outside the device-doable set',
    },
    missions: picked,
  };
}

/**
 * Walk site/vendor/glyphbot/ and return the vendored zero-dependency glyphbot
 * ESM runtime as buildSite extraFiles (deterministic order: sorted by path).
 */
async function collectGlyphbotVendorFiles(repoRoot) {
  const vendorRoot = path.join(repoRoot, 'site', 'vendor', 'glyphbot');
  const out = [];
  async function walk(relDir) {
    const absDir = relDir ? path.join(vendorRoot, relDir) : vendorRoot;
    const entries = await readdir(absDir, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const e of entries) {
      const relPath = relDir ? `${relDir}/${e.name}` : e.name;
      if (e.isDirectory()) {
        await walk(relPath);
      } else if (e.isFile()) {
        out.push({
          relativePath: `vendor/glyphbot/${relPath}`,
          content: await readFile(path.join(absDir, e.name), 'utf8'),
        });
      }
    }
  }
  await walk('');
  return out;
}

/**
 * Build the combined dual-target site into outDir:
 * - index.html + points.js: Tap-to-log game UI backed by the pure-core ledger
 * - portal.html, articles/*, categories/*, collections/missions.html: GlyphPress CMS pages
 * - admin/index.html + admin/admin.js: Zero-server Browser Admin CMS
 * - api/v1/*.json + manifest.json: Frozen headless JSON API + SHA-256 checksums
 * - geos/pixel_page_spec.json + geos/site.glyph: Geometry OS Hilbert spatial tiles
 */
export async function buildGhowSite(options = {}) {
  const repoRoot = path.resolve(options.repoRoot ?? REPO_ROOT);
  const outDir = path.resolve(options.outDir ?? path.join(repoRoot, 'dist'));
  const { buildSite } = await loadGlyphPress();

  const [gameIndexHtml, pointsJs, chatHtml, chatJs, chatIndexJson, vendorFiles, content] =
    await Promise.all([
      readFile(path.join(repoRoot, 'site/index.html'), 'utf8'),
      compilePointsJs(repoRoot),
      readFile(path.join(repoRoot, 'site/chat.html'), 'utf8'),
      readFile(path.join(repoRoot, 'site/chat.js'), 'utf8'),
      readFile(path.join(repoRoot, 'site/data/chat_index.json'), 'utf8'),
      collectGlyphbotVendorFiles(repoRoot),
      validateGhowContent(repoRoot),
    ]);

  // Build-time phone-picker config, generated from the canonical catalog so
  // the shipped picker set can never drift from content/collections/missions.json.
  const pickerConfig = renderPhonePickerConfig(resolveMissionsFromProject(content.project));
  const pickerConfigJson = JSON.stringify(pickerConfig, null, 2) + '\n';
  const openingFlowJson = await readFile(path.join(repoRoot, 'site/data/opening_flow.json'), 'utf8');
  const openingJs = await readFile(path.join(repoRoot, 'site/opening.js'), 'utf8');
  const phonePickerJs = await readFile(path.join(repoRoot, 'site/phone-picker.js'), 'utf8');
  const gardenJs = await readFile(path.join(repoRoot, 'site/garden.js'), 'utf8');
  const gardenCoreJs = await compileGardenJs(repoRoot);

  return buildSite({
    projectRoot: repoRoot,
    outDir,
    clean: options.clean ?? true,
    generatedAt: options.generatedAt,
    portalFileName: 'portal.html',
    extraFiles: [
      { relativePath: 'index.html', content: gameIndexHtml },
      { relativePath: 'points.js', content: pointsJs },
      { relativePath: 'chat.html', content: chatHtml },
      { relativePath: 'chat.js', content: chatJs },
      { relativePath: 'data/chat_index.json', content: chatIndexJson },
      { relativePath: 'data/opening_flow.json', content: openingFlowJson },
      { relativePath: 'data/phone_picker.json', content: pickerConfigJson },
      { relativePath: 'opening.js', content: openingJs },
      { relativePath: 'phone-picker.js', content: phonePickerJs },
      { relativePath: 'garden.js', content: gardenJs },
      { relativePath: 'garden-core.js', content: gardenCoreJs },
      ...vendorFiles,
    ],
  });
}

async function main(argv) {
  const [cmd = 'help', ...rest] = argv;

  if (cmd === 'validate') {
    const { project, validation } = await validateGhowContent(REPO_ROOT);
    for (const w of validation.warnings) {
      console.warn(`WARN [${w.code}] ${w.path}: ${w.message}`);
    }
    if (!validation.valid) {
      for (const e of validation.errors) {
        console.error(`ERR  [${e.code}] ${e.path}: ${e.message}`);
      }
      process.exit(1);
    }

    // Also verify src/core/points.ts matches content/collections/missions.json unless --skip-sync-check
    if (!rest.includes('--skip-sync-check')) {
      const missions = resolveMissionsFromProject(project);
      const expectedBlock = renderCatalogBlock(missions);
      const currentTs = await readFile(path.join(REPO_ROOT, 'src/core/points.ts'), 'utf8');
      if (!currentTs.includes(expectedBlock)) {
        console.error(
          'ERR  [CATALOG_DRIFT] src/core/points.ts is out of sync with content/collections/missions.json. Run: npm run cms:sync',
        );
        process.exit(1);
      }
    }

    console.log(
      `GlyphPress validation PASSED (${project.categories.length} categories, ${project.articles.length} articles, ${(project.collections.missions ?? []).length} missions).`,
    );
    return;
  }

  if (cmd === 'sync') {
    const { missions, tsChanged, jsChanged, gardenJsChanged } = await syncCatalog(REPO_ROOT);
    console.log(
      `Synced ${missions.length} missions (points.ts: ${tsChanged ? 'updated' : 'up-to-date'}, site/points.js: ${jsChanged ? 'updated' : 'up-to-date'}, site/garden-core.js: ${gardenJsChanged ? 'updated' : 'up-to-date'}).`,
    );
    return;
  }

  if (cmd === 'build') {
    const outIdx = rest.indexOf('--out');
    const outDir = outIdx >= 0 && rest[outIdx + 1] ? rest[outIdx + 1] : path.join(REPO_ROOT, 'dist');
    const tsIdx = rest.indexOf('--generated-at');
    const envEpoch = process.env.SOURCE_DATE_EPOCH;
    const generatedAt =
      tsIdx >= 0 && rest[tsIdx + 1]
        ? rest[tsIdx + 1]
        : envEpoch && /^\d+$/.test(envEpoch)
          ? new Date(Number(envEpoch) * 1000).toISOString()
          : undefined;
    const report = await buildGhowSite({ repoRoot: REPO_ROOT, outDir, generatedAt });
    console.log(`Built ${report.fileCount} files -> ${report.outDir}`);
    console.log(`  Game UI:      index.html + points.js + garden.js + chat.html (pure-core ledger + tile garden + Tier 1 RAG + vendored glyphbot)`);
    console.log(`  CMS Hub:      portal.html + admin/index.html`);
    console.log(
      `  Hilbert grid: ${report.pixelSpec.grid.side}x${report.pixelSpec.grid.side} (order ${report.pixelSpec.grid.hilbertOrder}, ${report.pixelSpec.grid.usedTiles} tiles)`,
    );
    console.log(`  VCC SHA-256:  ${report.manifestSha256}`);
    return;
  }

  if (cmd === 'preview') {
    const { runCli } = await loadGlyphPressCli();
    const portIdx = rest.indexOf('--port');
    const port = portIdx >= 0 && rest[portIdx + 1] ? rest[portIdx + 1] : '4173';
    await runCli(['preview', path.join(REPO_ROOT, 'dist'), '--port', port]);
    return;
  }

  console.log(`GHOW GlyphPress CMS Runner

Usage:
  node scripts/cms.mjs validate [--skip-sync-check]
  node scripts/cms.mjs sync
  node scripts/cms.mjs build [--out <dir>]
  node scripts/cms.mjs preview [--port 4173]
`);
}

const isMain =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  main(process.argv.slice(2)).catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
