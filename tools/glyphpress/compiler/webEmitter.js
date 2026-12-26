import { escapeHtml, renderMarkdown } from "../core/markdown.js";
const STRATUM_CSS = {
    cyan: '#22d3ee',
    purple: '#c084fc',
    green: '#34d399',
    amber: '#fbbf24',
    gray: '#94a3b8',
};
function findFieldByRole(schema, role) {
    for (const [name, def] of Object.entries(schema.fields)) {
        if (def.role === role)
            return name;
    }
    return undefined;
}
function buildStylesheet() {
    return `:root {
  color-scheme: dark;
  --bg-top: #1a1a2e;
  --bg-bottom: #050508;
  --panel: rgba(20, 24, 38, 0.78);
  --panel-border: rgba(148, 163, 184, 0.18);
  --text: #eef2ff;
  --muted: #94a3b8;
  --cyan: #22d3ee;
  --purple: #c084fc;
  --green: #34d399;
  --amber: #fbbf24;
  --gray: #94a3b8;
}
* { box-sizing: border-box; }
body {
  margin: 0;
  min-height: 100vh;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  color: var(--text);
  background: radial-gradient(circle at top, var(--bg-top) 0%, var(--bg-bottom) 75%);
  line-height: 1.6;
}
a { color: var(--cyan); text-decoration: none; }
a:hover { text-decoration: underline; }
.shell { max-width: 1120px; margin: 0 auto; padding: 1.5rem 1.25rem 4rem; }
header.topbar {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
  gap: 1rem; padding: 1rem 1.25rem; margin-bottom: 1.75rem;
  background: var(--panel); border: 1px solid var(--panel-border); border-radius: 1rem;
  backdrop-filter: blur(12px);
}
.brand { display: flex; flex-direction: column; }
.brand strong { font-size: 1.2rem; letter-spacing: 0.02em; }
.brand span { font-size: 0.85rem; color: var(--muted); }
nav.menu { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: center; }
nav.menu a {
  padding: 0.4rem 0.75rem; border-radius: 0.5rem; font-size: 0.9rem;
  background: rgba(255, 255, 255, 0.04); border: 1px solid transparent;
}
nav.menu a:hover { border-color: var(--cyan); text-decoration: none; }
nav.menu a.admin-link { color: var(--green); border-color: rgba(52, 211, 153, 0.35); }
.hero {
  padding: 2rem; border-radius: 1.25rem; margin-bottom: 1.5rem;
  background: linear-gradient(135deg, rgba(34, 211, 238, 0.12), rgba(192, 132, 252, 0.12));
  border: 1px solid var(--panel-border);
}
.hero h1 { margin: 0 0 0.5rem; font-size: 2rem; line-height: 1.2; }
.hero p { margin: 0; color: #cbd5e1; max-width: 65ch; }
.stats-grid {
  display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 0.9rem; margin-bottom: 1.75rem;
}
.stat-card {
  padding: 1rem; border-radius: 0.9rem;
  background: var(--panel); border: 1px solid var(--panel-border);
}
.stat-card .num { font-size: 1.75rem; font-weight: 700; color: var(--green); }
.stat-card .lbl { font-size: 0.8rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.06em; }
.dual-grid { display: grid; grid-template-columns: 1.4fr 0.9fr; gap: 1.25rem; align-items: start; }
@media (max-width: 860px) { .dual-grid { grid-template-columns: 1fr; } }
.panel {
  background: var(--panel); border: 1px solid var(--panel-border);
  border-radius: 1rem; padding: 1.25rem; margin-bottom: 1.25rem;
}
.panel h2 { margin: 0 0 0.9rem; font-size: 1.15rem; }
.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 0.9rem; }
.card {
  display: flex; flex-direction: column; gap: 0.4rem;
  padding: 1rem; border-radius: 0.85rem;
  background: rgba(15, 23, 42, 0.72); border: 1px solid var(--panel-border);
  border-left: 4px solid var(--stratum, var(--cyan));
}
.card h3 { margin: 0; font-size: 1rem; line-height: 1.3; }
.card p { margin: 0; font-size: 0.88rem; color: var(--muted); }
.meta-row { display: flex; flex-wrap: wrap; gap: 0.45rem; font-size: 0.78rem; color: var(--muted); margin-top: auto; padding-top: 0.4rem; }
.badge {
  display: inline-block; padding: 0.15rem 0.5rem; border-radius: 999px;
  background: rgba(255, 255, 255, 0.07); color: var(--text); font-weight: 600;
}
.filter-bar { display: flex; flex-wrap: wrap; gap: 0.6rem; margin-bottom: 1rem; }
.filter-bar input, .filter-bar select {
  background: rgba(15, 23, 42, 0.9); color: var(--text);
  border: 1px solid var(--panel-border); border-radius: 0.6rem; padding: 0.5rem 0.75rem;
  font-size: 0.9rem;
}
.filter-bar input { flex: 1; min-width: 200px; }
canvas.hilbert-map {
  width: 100%; max-width: 320px; aspect-ratio: 1; display: block; margin: 0.5rem auto;
  border-radius: 0.75rem; border: 1px solid var(--panel-border); background: #050508;
  image-rendering: pixelated;
}
.mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.8rem; color: var(--green); }
article.prose h1, article.prose h2, article.prose h3 { margin-top: 1.5rem; }
article.prose pre { background: #020617; padding: 1rem; border-radius: 0.75rem; overflow-x: auto; }
article.prose code { font-family: ui-monospace, monospace; background: rgba(255,255,255,0.08); padding: 0.1rem 0.35rem; border-radius: 0.3rem; }
article.prose pre code { background: none; padding: 0; }
article.prose blockquote { border-left: 3px solid var(--cyan); margin: 1rem 0; padding: 0.25rem 1rem; color: #cbd5e1; }
footer { margin-top: 2.5rem; padding-top: 1.25rem; border-top: 1px solid var(--panel-border); font-size: 0.85rem; color: var(--muted); display: flex; justify-content: space-between; flex-wrap: wrap; gap: 0.75rem; }
`;
}
function layoutHtml(opts) {
    const { project, title, depthPrefix, bodyHtml, extraScript } = opts;
    const mainMenu = project.menus.find((m) => m.id === 'main') ?? project.menus[0];
    const navLinks = (mainMenu?.items ?? [])
        .map((item) => {
        const href = item.external || /^https?:\/\//.test(item.href)
            ? item.href
            : `${depthPrefix}${item.href.replace(/^\//, '')}`;
        return `<a href="${escapeHtml(href)}">${escapeHtml(item.label)}</a>`;
    })
        .join('');
    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} — ${escapeHtml(project.site.title)}</title>
  <meta name="description" content="${escapeHtml(project.site.description)}">
  <link rel="stylesheet" href="${depthPrefix}assets/style.css">
</head>
<body>
  <div class="shell">
    <header class="topbar">
      <div class="brand">
        <strong><a href="${depthPrefix}index.html" style="color:inherit">${escapeHtml(project.site.title)}</a></strong>
        <span>${escapeHtml(project.site.tagline)}</span>
      </div>
      <nav class="menu">
        ${navLinks}
        <a href="${depthPrefix}api/v1/manifest.json">API</a>
        <a href="${depthPrefix}geos/pixel_page_spec.json">GeOS Spec</a>
        <a class="admin-link" href="${depthPrefix}admin/index.html">Admin CMS</a>
      </nav>
    </header>
    ${bodyHtml}
    <footer>
      <span>Compiled by <strong>GlyphPress</strong> (Zero-Server Dual-Target CMS)</span>
      <span><a href="${depthPrefix}api/v1/manifest.json">Static JSON API</a> &middot; <a href="${depthPrefix}geos/pixel_page_spec.json">pixel_page_spec.json</a> &middot; <a href="${depthPrefix}geos/site.glyph">site.glyph</a></span>
    </footer>
  </div>
  ${extraScript ?? ''}
</body>
</html>`;
}
function renderCollectionCard(rec, schema, catMap) {
    const id = String(rec[schema.idField] ?? '');
    const titleField = findFieldByRole(schema, 'title') ?? schema.idField;
    const catField = findFieldByRole(schema, 'category');
    const weightField = findFieldByRole(schema, 'weight');
    const badgeField = findFieldByRole(schema, 'badge');
    const bodyField = findFieldByRole(schema, 'body');
    const title = String(rec[titleField] ?? id);
    const catId = catField ? String(rec[catField] ?? '') : '';
    const cat = catMap.get(catId);
    const stratumColor = STRATUM_CSS[cat?.stratum ?? 'cyan'];
    const badges = [];
    if (weightField && rec[weightField] !== undefined) {
        badges.push(`<span class="badge">${escapeHtml(String(rec[weightField]))} ${escapeHtml(weightField)}</span>`);
    }
    if (badgeField && rec[badgeField] !== undefined) {
        badges.push(`<span class="badge">${escapeHtml(String(rec[badgeField]))}</span>`);
    }
    if (cat) {
        badges.push(`<span>${escapeHtml(cat.icon ? `${cat.icon} ` : '')}${escapeHtml(cat.title)}</span>`);
    }
    return `<div class="card" id="${escapeHtml(id)}" data-cat="${escapeHtml(catId)}" data-search="${escapeHtml(title.toLowerCase())}" style="--stratum:${stratumColor}">
    <h3>${escapeHtml(title)}</h3>
    ${bodyField && rec[bodyField] ? `<p>${escapeHtml(String(rec[bodyField]))}</p>` : ''}
    <div class="meta-row">${badges.join('')}</div>
  </div>`;
}
/**
 * Emit all static HTML pages, CSS assets, and frozen Joomla-style /api/v1/*.json endpoints.
 */
export function emitWebFiles(project, spec, options) {
    const portalFile = options?.portalFileName?.replace(/^\/+/, '') || 'index.html';
    const backLabel = portalFile === 'index.html' ? '&larr; Back home' : '&larr; Back to hub';
    const files = [];
    const catMap = new Map();
    for (const c of project.categories)
        catMap.set(c.id, c);
    const publishedArticles = project.articles.filter((a) => a.status === 'published');
    const totalCollectionItems = Object.values(project.collections).reduce((n, arr) => n + arr.length, 0);
    files.push({ relativePath: 'assets/style.css', content: buildStylesheet() });
    // 1. Index Page
    const heroMod = project.modules.find((m) => m.enabled && m.type === 'hero');
    const heroTitle = typeof heroMod?.config.heading === 'string' ? heroMod.config.heading : project.site.title;
    const heroBody = typeof heroMod?.config.subheading === 'string' ? heroMod.config.subheading : project.site.description;
    const collectionSections = Object.keys(project.collections)
        .sort()
        .map((colName) => {
        const schema = project.schemas[colName];
        const records = project.collections[colName] ?? [];
        if (!schema)
            return '';
        const preview = records.slice(0, 6).map((r) => renderCollectionCard(r, schema, catMap)).join('\n');
        return `<section class="panel">
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:1rem">
          <h2>${escapeHtml(schema.title)} (${records.length})</h2>
          <a href="collections/${escapeHtml(colName)}.html">Browse all &rarr;</a>
        </div>
        <div class="cards">${preview}</div>
      </section>`;
    })
        .join('\n');
    const articleCards = publishedArticles
        .map((art) => {
        const cat = catMap.get(art.category);
        const color = STRATUM_CSS[cat?.stratum ?? 'gray'];
        return `<div class="card" style="--stratum:${color}">
        <h3><a href="articles/${escapeHtml(art.slug)}.html" style="color:inherit">${escapeHtml(art.title)}</a></h3>
        <p>${escapeHtml(art.summary)}</p>
        <div class="meta-row">
          ${cat ? `<span class="badge">${escapeHtml(cat.title)}</span>` : ''}
          <span>${escapeHtml(art.updatedAt)}</span>
        </div>
      </div>`;
    })
        .join('\n');
    const categoryLinks = project.categories
        .map((c) => {
        const color = STRATUM_CSS[c.stratum];
        return `<a class="badge" href="categories/${escapeHtml(c.id)}.html" style="border-left:3px solid ${color};padding:0.35rem 0.65rem">${escapeHtml(c.icon ? `${c.icon} ` : '')}${escapeHtml(c.title)}</a>`;
    })
        .join(' ');
    const hilbertPreviewScript = `<script>
  (function(){
    const spec = ${JSON.stringify({ side: spec.grid.side, tiles: spec.tiles.map((t) => ({ x: t.x, y: t.y, rgba: t.rgba, title: t.title, kind: t.kind })) })};
    const canvas = document.getElementById('geos-hilbert-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const s = spec.side;
    const cell = canvas.width / s;
    ctx.fillStyle = '#050508';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (const t of spec.tiles) {
      ctx.fillStyle = 'rgba(' + t.rgba[0] + ',' + t.rgba[1] + ',' + t.rgba[2] + ',1)';
      ctx.fillRect(t.x * cell + 1, t.y * cell + 1, Math.max(2, cell - 2), Math.max(2, cell - 2));
    }
  })();
  </script>`;
    const indexBody = `
    <section class="hero">
      <h1>${escapeHtml(heroTitle)}</h1>
      <p>${escapeHtml(heroBody)}</p>
    </section>
    <section class="stats-grid">
      <div class="stat-card"><div class="num">${project.categories.length}</div><div class="lbl">Categories</div></div>
      <div class="stat-card"><div class="num">${publishedArticles.length}</div><div class="lbl">Articles</div></div>
      <div class="stat-card"><div class="num">${totalCollectionItems}</div><div class="lbl">Collection Items</div></div>
      <div class="stat-card"><div class="num">${spec.grid.side}&times;${spec.grid.side}</div><div class="lbl">Hilbert Grid</div></div>
    </section>
    <div class="dual-grid">
      <div>
        ${collectionSections}
        <section class="panel">
          <h2>Articles</h2>
          <div class="cards">${articleCards || '<p class="muted">No published articles yet.</p>'}</div>
        </section>
      </div>
      <aside>
        <section class="panel">
          <h2>Geometry OS Spatial Map</h2>
          <canvas id="geos-hilbert-canvas" class="hilbert-map" width="256" height="256"></canvas>
          <p class="mono">order=${spec.grid.hilbertOrder} &middot; tiles=${spec.grid.usedTiles}/${spec.grid.capacity}</p>
          <p class="mono" style="word-break:break-all">vcc=${spec.vcc.manifestSha256.slice(0, 24)}&hellip;</p>
        </section>
        <section class="panel">
          <h2>Categories</h2>
          <div style="display:flex;flex-wrap:wrap;gap:0.5rem">${categoryLinks}</div>
        </section>
      </aside>
    </div>`;
    files.push({
        relativePath: portalFile,
        content: layoutHtml({
            project,
            title: portalFile === 'index.html' ? 'Home' : 'Hub',
            depthPrefix: './',
            bodyHtml: indexBody,
            extraScript: hilbertPreviewScript,
        }),
    });
    // 2. Article Pages
    for (const art of publishedArticles) {
        const cat = catMap.get(art.category);
        const body = `<article class="panel prose">
      <p><a href="../${escapeHtml(portalFile)}">${backLabel}</a>${cat ? ` &middot; <a href="../categories/${escapeHtml(cat.id)}.html">${escapeHtml(cat.title)}</a>` : ''}</p>
      <h1>${escapeHtml(art.title)}</h1>
      <p style="color:var(--muted)">${escapeHtml(art.summary)} &middot; Updated ${escapeHtml(art.updatedAt)}</p>
      <hr>
      ${renderMarkdown(art.body)}
    </article>`;
        files.push({
            relativePath: `articles/${art.slug}.html`,
            content: layoutHtml({
                project,
                title: art.title,
                depthPrefix: '../',
                bodyHtml: body,
            }),
        });
    }
    // 3. Category Pages
    for (const cat of project.categories) {
        const catArticles = publishedArticles.filter((a) => a.category === cat.id);
        const catCollectionHtml = Object.keys(project.collections)
            .sort()
            .map((colName) => {
            const schema = project.schemas[colName];
            if (!schema)
                return '';
            const catField = findFieldByRole(schema, 'category');
            if (!catField)
                return '';
            const items = (project.collections[colName] ?? []).filter((r) => String(r[catField] ?? '') === cat.id);
            if (items.length === 0)
                return '';
            return `<h2>${escapeHtml(schema.title)}</h2><div class="cards">${items
                .map((r) => renderCollectionCard(r, schema, catMap))
                .join('\n')}</div>`;
        })
            .join('\n');
        const artHtml = catArticles.length
            ? `<h2>Articles</h2><div class="cards">${catArticles
                .map((a) => `<div class="card" style="--stratum:${STRATUM_CSS[cat.stratum]}">
              <h3><a href="../articles/${escapeHtml(a.slug)}.html" style="color:inherit">${escapeHtml(a.title)}</a></h3>
              <p>${escapeHtml(a.summary)}</p>
            </div>`)
                .join('\n')}</div>`
            : '';
        const body = `<section class="panel">
      <p><a href="../${escapeHtml(portalFile)}">${backLabel}</a></p>
      <h1>${escapeHtml(cat.icon ? `${cat.icon} ` : '')}${escapeHtml(cat.title)}</h1>
      ${cat.description ? `<p style="color:var(--muted)">${escapeHtml(cat.description)}</p>` : ''}
      ${catCollectionHtml}
      ${artHtml}
    </section>`;
        files.push({
            relativePath: `categories/${cat.id}.html`,
            content: layoutHtml({
                project,
                title: cat.title,
                depthPrefix: '../',
                bodyHtml: body,
            }),
        });
    }
    // 4. Custom Collection Catalog Pages (with client-side search + category filter)
    for (const colName of Object.keys(project.collections).sort()) {
        const schema = project.schemas[colName];
        const records = project.collections[colName] ?? [];
        if (!schema)
            continue;
        const catOptions = project.categories
            .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.title)}</option>`)
            .join('');
        const cards = records.map((r) => renderCollectionCard(r, schema, catMap)).join('\n');
        const filterScript = `<script>
    (function(){
      const q = document.getElementById('col-search');
      const sel = document.getElementById('col-cat');
      const cards = Array.from(document.querySelectorAll('#col-cards .card'));
      function apply(){
        const term = (q.value || '').trim().toLowerCase();
        const cat = sel.value;
        for (const c of cards) {
          const okTerm = !term || (c.dataset.search || '').includes(term);
          const okCat = !cat || c.dataset.cat === cat;
          c.style.display = okTerm && okCat ? '' : 'none';
        }
      }
      q.addEventListener('input', apply);
      sel.addEventListener('change', apply);
    })();
    </script>`;
        const body = `<section class="panel">
      <p><a href="../${escapeHtml(portalFile)}">${backLabel}</a></p>
      <h1>${escapeHtml(schema.title)}</h1>
      ${schema.description ? `<p style="color:var(--muted)">${escapeHtml(schema.description)}</p>` : ''}
      <div class="filter-bar">
        <input id="col-search" type="search" placeholder="Filter ${escapeHtml(schema.title.toLowerCase())}&hellip;">
        <select id="col-cat"><option value="">All categories</option>${catOptions}</select>
      </div>
      <div id="col-cards" class="cards">${cards}</div>
    </section>`;
        files.push({
            relativePath: `collections/${colName}.html`,
            content: layoutHtml({
                project,
                title: schema.title,
                depthPrefix: '../',
                bodyHtml: body,
                extraScript: filterScript,
            }),
        });
    }
    // 5. Frozen Headless JSON API (/api/v1/*)
    files.push({ relativePath: 'api/v1/site.json', content: JSON.stringify(project.site, null, 2) + '\n' });
    files.push({ relativePath: 'api/v1/categories.json', content: JSON.stringify(project.categories, null, 2) + '\n' });
    files.push({ relativePath: 'api/v1/menus.json', content: JSON.stringify(project.menus, null, 2) + '\n' });
    files.push({ relativePath: 'api/v1/modules.json', content: JSON.stringify(project.modules, null, 2) + '\n' });
    files.push({ relativePath: 'api/v1/articles.json', content: JSON.stringify(publishedArticles, null, 2) + '\n' });
    files.push({ relativePath: 'api/v1/schemas.json', content: JSON.stringify(project.schemas, null, 2) + '\n' });
    for (const colName of Object.keys(project.collections).sort()) {
        files.push({
            relativePath: `api/v1/collections/${colName}.json`,
            content: JSON.stringify(project.collections[colName] ?? [], null, 2) + '\n',
        });
    }
    return files;
}
