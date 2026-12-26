#!/usr/bin/env node
import { createServer } from 'node:http';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { buildSite } from "./compiler/build.js";
import { loadProject } from "./compiler/loader.js";
import { validateProject } from "./core/validator.js";
const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.glyph': 'text/plain; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
};
const WORKFLOW_TEMPLATE = `name: GlyphPress Validate & Deploy Pages
on:
  push:
    branches: [main]
  pull_request:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  validate-and-build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - name: Validate CMS content & policies
        run: npx glyphpress validate .
      - name: Compile dual-target site (GH Pages + GeOS)
        run: npx glyphpress build . --out dist
      - uses: actions/configure-pages@v5
        if: github.event_name != 'pull_request'
      - uses: actions/upload-pages-artifact@v3
        if: github.event_name != 'pull_request'
        with:
          path: dist

  deploy:
    needs: validate-and-build
    if: github.event_name != 'pull_request'
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: \${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
`;
async function scaffoldStarter(targetDir, template) {
    const root = path.resolve(targetDir);
    await mkdir(path.join(root, 'content/schemas'), { recursive: true });
    await mkdir(path.join(root, 'content/collections'), { recursive: true });
    await mkdir(path.join(root, '.github/workflows'), { recursive: true });
    const isGhow = template === 'ghow';
    const site = isGhow
        ? {
            title: 'The Game to Help Our World',
            tagline: 'Real-world positive actions compiled for Web & Geometry OS',
            description: 'A progressive gamified civic platform incentivizing real-world positive actions.',
            repo: { owner: 'tdw419', name: 'the-game-to-help-our-world', branch: 'main', contentDir: 'content' },
            policies: {
                requireValidCategoryRefs: true,
                bannedVocabulary: [
                    {
                        id: 'two_ledger_law',
                        description: 'Points are status only — no fiat, cash, payout, or transfer vocabulary',
                        pattern: '\\b(usd|cash|convert|transfer|fiat|redeem|payout|withdraw)\\w*\\b',
                        flags: 'i',
                    },
                ],
            },
        }
        : {
            title: 'My GlyphPress Site',
            tagline: 'Zero-server CMS for GitHub Pages + Geometry OS',
            description: 'Authored in Git, compiled into static HTML, JSON API, and Hilbert spatial tiles.',
            repo: { owner: 'your-user', name: 'your-repo', branch: 'main', contentDir: 'content' },
            policies: { requireValidCategoryRefs: true, bannedVocabulary: [] },
        };
    const categories = isGhow
        ? [
            { id: 'animal-wildlife', title: 'Animal & Wildlife Care', stratum: 'green', icon: '🐾', order: 1 },
            { id: 'mental-health', title: 'Mental Health & Support', stratum: 'purple', icon: '🧠', order: 2 },
            { id: 'accessibility', title: 'Accessibility & Inclusion', stratum: 'cyan', icon: '♿', order: 3 },
            { id: 'emergency', title: 'Emergency Preparedness', stratum: 'amber', icon: '🚨', order: 4 },
        ]
        : [
            { id: 'guides', title: 'Guides', stratum: 'cyan', icon: '📘', order: 1 },
            { id: 'notes', title: 'Field Notes', stratum: 'green', icon: '🌿', order: 2 },
        ];
    const menus = [
        {
            id: 'main',
            title: 'Main Navigation',
            items: isGhow
                ? [
                    { label: 'Home', href: 'index.html' },
                    { label: 'Missions', href: 'collections/missions.html' },
                ]
                : [{ label: 'Home', href: 'index.html' }],
        },
    ];
    const modules = [
        {
            id: 'hero-main',
            title: 'Hero Banner',
            type: 'hero',
            position: 'top',
            enabled: true,
            config: { heading: site.title, subheading: site.description },
        },
    ];
    const articles = [
        {
            id: 'welcome',
            slug: 'welcome',
            title: `Welcome to ${site.title}`,
            category: categories[0].id,
            summary: 'Your zero-server GlyphPress site is ready to publish.',
            body: '## Getting Started\n\nEdit content in `content/` or open `/admin/index.html` in your browser.\n\n- Push to `main` to build static HTML + `/api/v1/*` + `geos/pixel_page_spec.json`.',
            status: 'published',
            tags: ['intro'],
            updatedAt: new Date().toISOString().slice(0, 10),
        },
    ];
    await writeFile(path.join(root, 'content/site.json'), JSON.stringify(site, null, 2) + '\n');
    await writeFile(path.join(root, 'content/categories.json'), JSON.stringify(categories, null, 2) + '\n');
    await writeFile(path.join(root, 'content/menus.json'), JSON.stringify(menus, null, 2) + '\n');
    await writeFile(path.join(root, 'content/modules.json'), JSON.stringify(modules, null, 2) + '\n');
    await writeFile(path.join(root, 'content/articles.json'), JSON.stringify(articles, null, 2) + '\n');
    await writeFile(path.join(root, '.github/workflows/deploy-glyphpress.yml'), WORKFLOW_TEMPLATE);
    if (isGhow) {
        const schema = {
            name: 'missions',
            title: 'Missions Catalog',
            description: 'Positive real-world actions (canonical 3–30 point caps).',
            idField: 'id',
            fields: {
                id: { type: 'string', label: 'Mission ID', required: true, pattern: '^[a-z0-9-]+$' },
                title: { type: 'string', label: 'Title', required: true, role: 'title', minLength: 4 },
                points: { type: 'integer', label: 'Points', required: true, role: 'weight', min: 3, max: 30 },
                verification: {
                    type: 'enum',
                    label: 'Verification',
                    required: true,
                    role: 'badge',
                    values: ['honor system', 'photo', 'screenshot', 'link', 'reflection', 'documentation', 'video demonstration', 'org confirmation', 'certificate', 'usage proof'],
                },
                category: { type: 'string', label: 'Category', required: true, role: 'category' },
            },
        };
        const missions = [
            { id: 'report-injured-wildlife', title: 'Report injured wildlife to authorities', points: 3, verification: 'honor system', category: 'animal-wildlife' },
            { id: 'learn-first-aid', title: 'Learn CPR or first aid', points: 30, verification: 'certificate', category: 'emergency' },
        ];
        await writeFile(path.join(root, 'content/schemas/missions.schema.json'), JSON.stringify(schema, null, 2) + '\n');
        await writeFile(path.join(root, 'content/collections/missions.json'), JSON.stringify(missions, null, 2) + '\n');
    }
}
function startPreviewServer(dir, port) {
    const root = path.resolve(dir);
    const server = createServer(async (req, res) => {
        const reqUrl = new URL(req.url ?? '/', `http://localhost:${port}`);
        let relPath = decodeURIComponent(reqUrl.pathname).replace(/^\/+/, '');
        if (!relPath || relPath.endsWith('/'))
            relPath += 'index.html';
        const filePath = path.resolve(root, relPath);
        if (!filePath.startsWith(root)) {
            res.writeHead(403);
            res.end('Forbidden');
            return;
        }
        try {
            const info = await stat(filePath);
            const target = info.isDirectory() ? path.join(filePath, 'index.html') : filePath;
            const data = await readFile(target);
            const ext = path.extname(target);
            res.writeHead(200, { 'Content-Type': MIME[ext] ?? 'application/octet-stream' });
            res.end(data);
        }
        catch {
            res.writeHead(404);
            res.end('Not found');
        }
    });
    server.listen(port, '127.0.0.1', () => {
        console.log(`GlyphPress preview listening at http://127.0.0.1:${port}/`);
        console.log(`  Admin CMS:   http://127.0.0.1:${port}/admin/`);
        console.log(`  Static API:  http://127.0.0.1:${port}/api/v1/manifest.json`);
        console.log(`  GeOS Spec:   http://127.0.0.1:${port}/geos/pixel_page_spec.json`);
    });
}
function usage() {
    console.log(`GlyphPress v0.1.0 — Zero-Server Dual-Target CMS (GH Pages + Geometry OS)

Usage:
  glyphpress init <dir> [--template starter|ghow]
  glyphpress validate [dir]
  glyphpress build [dir] [--out <dir>] [--portal <filename>]
  glyphpress preview [distDir] [--port 4173]
`);
}
export async function runCli(argv) {
    const [cmd, ...rest] = argv;
    if (!cmd || cmd === '--help' || cmd === '-h') {
        usage();
        return 0;
    }
    if (cmd === 'init') {
        const targetDir = rest[0] && !rest[0].startsWith('--') ? rest[0] : '.';
        const tmplIdx = rest.indexOf('--template');
        const template = (tmplIdx >= 0 ? rest[tmplIdx + 1] : 'starter');
        await scaffoldStarter(targetDir, template === 'ghow' ? 'ghow' : 'starter');
        console.log(`Initialized GlyphPress (${template}) in ${path.resolve(targetDir)}`);
        return 0;
    }
    if (cmd === 'validate') {
        const projectDir = rest[0] && !rest[0].startsWith('--') ? rest[0] : '.';
        const project = await loadProject(path.resolve(projectDir));
        const result = validateProject(project);
        for (const w of result.warnings) {
            console.warn(`WARN [${w.code}] ${w.path}: ${w.message}`);
        }
        if (!result.valid) {
            for (const e of result.errors) {
                console.error(`ERR  [${e.code}] ${e.path}: ${e.message}`);
            }
            console.error(`Validation FAILED (${result.errors.length} error(s)).`);
            return 1;
        }
        console.log(`Validation PASSED (${project.categories.length} categories, ${project.articles.length} articles, ${Object.keys(project.collections).length} custom collections).`);
        return 0;
    }
    if (cmd === 'build') {
        const projectDir = rest[0] && !rest[0].startsWith('--') ? rest[0] : '.';
        const outIdx = rest.indexOf('--out');
        const outDir = outIdx >= 0 && rest[outIdx + 1] ? rest[outIdx + 1] : path.join(projectDir, 'dist');
        const portalIdx = rest.indexOf('--portal');
        const portalFileName = portalIdx >= 0 && rest[portalIdx + 1] ? rest[portalIdx + 1] : undefined;
        const report = await buildSite({
            projectRoot: path.resolve(projectDir),
            outDir: path.resolve(outDir),
            ...(portalFileName ? { portalFileName } : {}),
        });
        console.log(`Built ${report.fileCount} files -> ${report.outDir}`);
        console.log(`  Hilbert grid: ${report.pixelSpec.grid.side}x${report.pixelSpec.grid.side} (order ${report.pixelSpec.grid.hilbertOrder}, ${report.pixelSpec.grid.usedTiles} tiles)`);
        console.log(`  VCC SHA-256:  ${report.manifestSha256}`);
        return 0;
    }
    if (cmd === 'preview') {
        const distDir = rest[0] && !rest[0].startsWith('--') ? rest[0] : 'dist';
        const portIdx = rest.indexOf('--port');
        const port = portIdx >= 0 ? Number(rest[portIdx + 1]) || 4173 : 4173;
        startPreviewServer(distDir, port);
        return 0;
    }
    console.error(`Unknown command: ${cmd}`);
    usage();
    return 1;
}
if (import.meta.url === `file://${process.argv[1]}`) {
    runCli(process.argv.slice(2))
        .then((code) => {
        if (code !== 0)
            process.exit(code);
    })
        .catch((err) => {
        console.error(err.message);
        process.exit(1);
    });
}
