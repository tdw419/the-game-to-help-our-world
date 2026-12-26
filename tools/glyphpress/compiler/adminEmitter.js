import { escapeHtml } from "../core/markdown.js";
/**
 * Emit the zero-server static browser CMS Admin panel (`admin/index.html` + `admin/admin.js`).
 * Runs 100% client-side on GitHub Pages with:
 * - Neural-Reality Dual-Pane layout (spatial substrate + validation on left, glassmorphic editor on right)
 * - Live client-side schema & policy (e.g. Two-Ledger Law) validation
 * - 3 zero-server save/publish paths: Local Draft/Export, GitHub API Branch+PR (Fine-grained PAT), and Zero-Token GitHub Web Edit Handoff
 */
export function emitAdminFiles(project) {
    const initialBootstrap = JSON.stringify({
        site: project.site,
        categories: project.categories,
        menus: project.menus,
        modules: project.modules,
        articles: project.articles,
        schemas: project.schemas,
        collections: project.collections,
    });
    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Admin CMS — ${escapeHtml(project.site.title)}</title>
  <style>
    :root {
      color-scheme: dark;
      --bg-top: #1a1a2e;
      --bg-bottom: #050508;
      --panel: rgba(15, 23, 42, 0.82);
      --border: rgba(148, 163, 184, 0.2);
      --text: #eef2ff;
      --muted: #94a3b8;
      --green: #34d399;
      --cyan: #22d3ee;
      --amber: #fbbf24;
      --red: #f87171;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0; min-height: 100vh; color: var(--text);
      font-family: system-ui, -apple-system, sans-serif;
      background: radial-gradient(circle at top, var(--bg-top) 0%, var(--bg-bottom) 80%);
    }
    header {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
      gap: 0.75rem; padding: 0.9rem 1.25rem;
      border-bottom: 1px solid var(--border); background: rgba(5, 5, 8, 0.85);
      position: sticky; top: 0; z-index: 20; backdrop-filter: blur(12px);
    }
    header .left { display: flex; align-items: center; gap: 0.85rem; }
    header strong { color: var(--green); letter-spacing: 0.03em; }
    header a { color: var(--cyan); text-decoration: none; font-size: 0.88rem; }
    .actions { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
    button {
      background: rgba(34, 211, 238, 0.14); color: var(--text);
      border: 1px solid rgba(34, 211, 238, 0.4); border-radius: 0.55rem;
      padding: 0.45rem 0.8rem; font-size: 0.85rem; cursor: pointer; font-weight: 600;
    }
    button:hover { background: rgba(34, 211, 238, 0.25); }
    button.primary { background: rgba(52, 211, 153, 0.18); border-color: var(--green); color: #d1fae5; }
    button.danger { background: rgba(248, 113, 113, 0.15); border-color: var(--red); color: #fecaca; }
    .workspace { display: grid; grid-template-columns: 40% 60%; min-height: calc(100vh - 58px); }
    @media (max-width: 960px) { .workspace { grid-template-columns: 1fr; } }
    .substrate-pane {
      background: rgba(2, 6, 12, 0.92); border-right: 1px solid var(--border);
      padding: 1rem; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      display: flex; flex-direction: column; gap: 0.9rem;
    }
    .substrate-pane h3 { margin: 0; font-size: 0.85rem; color: var(--green); text-transform: uppercase; letter-spacing: 0.08em; }
    .box {
      border: 1px solid rgba(52, 211, 153, 0.25); border-radius: 0.65rem;
      padding: 0.75rem; background: rgba(5, 15, 12, 0.7);
    }
    canvas#admin-hilbert {
      width: 100%; max-width: 240px; aspect-ratio: 1; display: block; margin: 0.4rem auto;
      background: #020408; border: 1px solid rgba(52, 211, 153, 0.35); border-radius: 0.4rem;
      image-rendering: pixelated;
    }
    #validation-log { font-size: 0.78rem; max-height: 180px; overflow: auto; white-space: pre-wrap; }
    .ok { color: var(--green); }
    .err { color: var(--red); }
    .warn { color: var(--amber); }
    textarea#raw-json {
      width: 100%; min-height: 220px; background: #02060c; color: #86efac;
      border: 1px solid rgba(52, 211, 153, 0.3); border-radius: 0.5rem;
      padding: 0.65rem; font-family: inherit; font-size: 0.78rem; resize: vertical;
    }
    .gui-pane { padding: 1.15rem; display: flex; flex-direction: column; gap: 1rem; }
    .tabs { display: flex; flex-wrap: wrap; gap: 0.45rem; }
    .tabs button.active { background: var(--cyan); color: #050508; border-color: var(--cyan); }
    .panel {
      background: var(--panel); border: 1px solid var(--border);
      border-radius: 0.9rem; padding: 1rem; backdrop-filter: blur(12px);
    }
    .record-card {
      border: 1px solid var(--border); border-radius: 0.75rem; padding: 0.85rem;
      margin-bottom: 0.75rem; background: rgba(10, 15, 30, 0.65);
    }
    .field-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 0.6rem; }
    label { display: flex; flex-direction: column; gap: 0.25rem; font-size: 0.78rem; color: var(--muted); }
    input, select, textarea {
      background: rgba(5, 10, 22, 0.9); color: var(--text);
      border: 1px solid var(--border); border-radius: 0.45rem;
      padding: 0.45rem 0.6rem; font-size: 0.86rem; font-family: inherit;
    }
    .publish-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 0.6rem; margin-top: 0.6rem; }
    #status-bar { font-size: 0.84rem; color: var(--cyan); min-height: 1.2rem; }
  </style>
</head>
<body>
  <header>
    <div class="left">
      <strong>GLYPHPRESS // ADMIN</strong>
      <a href="../index.html">&larr; View Site</a>
    </div>
    <div class="actions">
      <button id="btn-add-item">+ New Item</button>
      <button id="btn-export-json">Download Active JSON</button>
      <button id="btn-gh-web">Open in GitHub Web Editor</button>
      <button id="btn-reset-draft" class="danger">Reset Draft</button>
    </div>
  </header>

  <div class="workspace">
    <section class="substrate-pane">
      <div class="box">
        <h3>Hilbert Spatial Substrate Preview</h3>
        <canvas id="admin-hilbert" width="240" height="240"></canvas>
        <div id="hilbert-meta" style="font-size:0.75rem;color:#94a3b8;text-align:center"></div>
      </div>

      <div class="box">
        <h3>Policy &amp; Schema Gate</h3>
        <div id="validation-log"></div>
      </div>

      <div class="box" style="flex:1;display:flex;flex-direction:column;gap:0.45rem">
        <h3>Raw JSON Substrate (Active Tab)</h3>
        <textarea id="raw-json" spellcheck="false"></textarea>
        <button id="btn-apply-raw">Apply Raw JSON</button>
      </div>
    </section>

    <section class="gui-pane">
      <div class="tabs" id="tabs"></div>
      <div id="status-bar"></div>
      <div class="panel" id="editor-root"></div>

      <div class="panel">
        <h3 style="margin:0 0 0.4rem;font-size:0.95rem">Publish Directly to GitHub (Zero-Server PR)</h3>
        <p style="margin:0 0 0.65rem;font-size:0.8rem;color:var(--muted)">
          Uses <code>api.github.com</code> directly from your browser (CORS-safe, no OAuth proxy).
          Paste a fine-grained PAT scoped strictly to <strong>Contents + Pull Requests</strong> for this repo (kept in <code>sessionStorage</code> only).
        </p>
        <div class="publish-grid">
          <label>Owner<input id="gh-owner" placeholder="tdw419"></label>
          <label>Repo<input id="gh-repo" placeholder="my-site"></label>
          <label>Base Branch<input id="gh-branch" value="main"></label>
          <label>Content Dir<input id="gh-content-dir" value="content"></label>
          <label>Fine-grained PAT<input id="gh-pat" type="password" placeholder="github_pat_..."></label>
          <label>PR Title<input id="gh-pr-title" value="cms: update content via GlyphPress Admin"></label>
        </div>
        <div style="margin-top:0.75rem;display:flex;gap:0.6rem;flex-wrap:wrap;align-items:center">
          <button id="btn-publish-pr" class="primary">Commit Branch &amp; Open PR</button>
          <span id="pr-result" style="font-size:0.84rem"></span>
        </div>
      </div>
    </section>
  </div>

  <script id="glyphpress-bootstrap" type="application/json">${initialBootstrap.replaceAll('</', '<\\/')}</script>
  <script type="module" src="./admin.js"></script>
</body>
</html>`;
    const adminJs = `// GlyphPress Static Browser CMS Admin (zero external deps, CORS-clean GitHub API publish)
const DRAFT_KEY = 'glyphpress-draft-v1';
const PAT_KEY = 'glyphpress-gh-pat';

const STRATUM_RGB = {
  cyan: [34, 211, 238],
  purple: [192, 132, 252],
  green: [52, 211, 153],
  amber: [251, 191, 36],
  gray: [148, 163, 184],
};

function d2xy(order, d) {
  const n = 1 << order;
  let t = d, x = 0, y = 0;
  for (let s = 1; s < n; s <<= 1) {
    const rx = 1 & (t >> 1);
    const ry = 1 & (t ^ rx);
    if (ry === 0) {
      if (rx === 1) { x = s - 1 - x; y = s - 1 - y; }
      [x, y] = [y, x];
    }
    x += s * rx;
    y += s * ry;
    t >>= 2;
  }
  return { x, y };
}

function minOrder(count) {
  let o = 1;
  while ((1 << (o * 2)) < Math.max(1, count)) o++;
  return o;
}

function loadBootstrap() {
  const raw = document.getElementById('glyphpress-bootstrap').textContent;
  return JSON.parse(raw);
}

let state = (() => {
  try {
    const saved = localStorage.getItem(DRAFT_KEY);
    if (saved) return JSON.parse(saved);
  } catch {}
  return loadBootstrap();
})();

let activeTab = Object.keys(state.collections)[0] ? 'collection:' + Object.keys(state.collections)[0] : 'articles';

function saveDraft() {
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(state)); } catch {}
}

function setStatus(msg) {
  document.getElementById('status-bar').textContent = msg;
}

function validateClientState() {
  const errors = [];
  const catIds = new Set(state.categories.map((c) => c.id));

  // Policy banned vocabulary scan
  const rules = (state.site.policies?.bannedVocabulary || []).map((r) => ({
    ...r,
    re: new RegExp(r.pattern, r.flags || 'i'),
  }));
  function scan(val, p) {
    if (typeof val === 'string') {
      for (const r of rules) {
        r.re.lastIndex = 0;
        const m = r.re.exec(val);
        if (m) errors.push(\`POLICY \${r.id} at \${p}: matched "\${m[0]}" (\${r.description})\`);
      }
    } else if (Array.isArray(val)) {
      val.forEach((v, i) => scan(v, \`\${p}[\${i}]\`));
    } else if (val && typeof val === 'object') {
      for (const [k, v] of Object.entries(val)) scan(v, \`\${p}.\${k}\`);
    }
  }
  scan({ categories: state.categories, articles: state.articles, collections: state.collections }, 'content');

  // Collection schema checks
  for (const [colName, records] of Object.entries(state.collections)) {
    const schema = state.schemas[colName];
    if (!schema) continue;
    const seen = new Set();
    records.forEach((rec, i) => {
      const id = rec[schema.idField];
      if (!id) errors.push(\`\${colName}[\${i}]: missing \${schema.idField}\`);
      else if (seen.has(id)) errors.push(\`\${colName}[\${i}]: duplicate id "\${id}"\`);
      else seen.add(id);

      for (const [fname, f] of Object.entries(schema.fields)) {
        const v = rec[fname];
        if (f.required && (v === undefined || v === null || v === '')) {
          errors.push(\`\${colName}[\${i}].\${fname}: required\`);
          continue;
        }
        if (v !== undefined && v !== null && v !== '') {
          if ((f.type === 'integer' || f.type === 'number') && typeof v === 'number') {
            if (f.min !== undefined && v < f.min) errors.push(\`\${colName}[\${i}].\${fname}: \${v} < min \${f.min}\`);
            if (f.max !== undefined && v > f.max) errors.push(\`\${colName}[\${i}].\${fname}: \${v} > max \${f.max}\`);
          }
          if (f.role === 'category' && !catIds.has(v)) {
            errors.push(\`\${colName}[\${i}].\${fname}: unknown category "\${v}"\`);
          }
        }
      }
    });
  }

  return errors;
}

function renderHilbertPreview() {
  const catMap = Object.fromEntries(state.categories.map((c) => [c.id, c]));
  const items = [];
  for (const c of state.categories) items.push({ stratum: c.stratum, w: 1 });
  for (const a of state.articles) {
    if (a.status === 'published') items.push({ stratum: catMap[a.category]?.stratum || 'gray', w: 0.75 });
  }
  for (const [colName, records] of Object.entries(state.collections)) {
    const schema = state.schemas[colName];
    const catField = schema && Object.entries(schema.fields).find(([, f]) => f.role === 'category')?.[0];
    const weightField = schema && Object.entries(schema.fields).find(([, f]) => f.role === 'weight')?.[0];
    const maxW = (weightField && schema.fields[weightField]?.max) || 30;
    for (const r of records) {
      const c = catField ? catMap[r[catField]] : null;
      const w = weightField && typeof r[weightField] === 'number' ? r[weightField] / maxW : 0.7;
      items.push({ stratum: c?.stratum || 'cyan', w });
    }
  }

  const order = minOrder(items.length);
  const side = 1 << order;
  const canvas = document.getElementById('admin-hilbert');
  const ctx = canvas.getContext('2d');
  const cell = canvas.width / side;
  ctx.fillStyle = '#020408';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  items.forEach((it, idx) => {
    const { x, y } = d2xy(order, idx);
    const rgb = STRATUM_RGB[it.stratum] || STRATUM_RGB.gray;
    const scale = 0.45 + 0.55 * Math.max(0, Math.min(1, it.w));
    ctx.fillStyle = \`rgb(\${Math.round(rgb[0]*scale)},\${Math.round(rgb[1]*scale)},\${Math.round(rgb[2]*scale)})\`;
    ctx.fillRect(x * cell + 1, y * cell + 1, Math.max(2, cell - 2), Math.max(2, cell - 2));
  });

  document.getElementById('hilbert-meta').textContent =
    \`order=\${order} | grid=\${side}x\${side} | tiles=\${items.length}/\${side * side}\`;
}

function getActiveFileInfo() {
  if (activeTab === 'site') return { path: 'site.json', data: state.site };
  if (activeTab === 'categories') return { path: 'categories.json', data: state.categories };
  if (activeTab === 'menus') return { path: 'menus.json', data: state.menus };
  if (activeTab === 'modules') return { path: 'modules.json', data: state.modules };
  if (activeTab === 'articles') return { path: 'articles.json', data: state.articles };
  if (activeTab.startsWith('collection:')) {
    const name = activeTab.slice('collection:'.length);
    return { path: \`collections/\${name}.json\`, data: state.collections[name] || [] };
  }
  return { path: 'site.json', data: state.site };
}

function renderValidationAndRaw() {
  const errors = validateClientState();
  const log = document.getElementById('validation-log');
  if (errors.length === 0) {
    log.innerHTML = '<span class="ok">PASS: 0 schema or policy violations. Ready to publish.</span>';
  } else {
    log.innerHTML = errors.map((e) => \`<div class="err">ERR: \${e}</div>\`).join('');
  }
  document.getElementById('raw-json').value = JSON.stringify(getActiveFileInfo().data, null, 2);
  renderHilbertPreview();
}

function renderTabs() {
  const tabs = [
    ...Object.keys(state.collections).map((c) => ({ id: 'collection:' + c, label: state.schemas[c]?.title || c })),
    { id: 'articles', label: 'Articles' },
    { id: 'categories', label: 'Categories' },
    { id: 'menus', label: 'Menus' },
    { id: 'modules', label: 'Modules' },
    { id: 'site', label: 'Site & Policies' },
  ];
  const wrap = document.getElementById('tabs');
  wrap.textContent = '';
  for (const t of tabs) {
    const btn = document.createElement('button');
    btn.textContent = t.label;
    if (t.id === activeTab) btn.classList.add('active');
    btn.addEventListener('click', () => { activeTab = t.id; renderAll(); });
    wrap.appendChild(btn);
  }
}

function makeFieldInput(label, val, type, onChange, options) {
  const wrap = document.createElement('label');
  wrap.textContent = label;
  let el;
  if (options) {
    el = document.createElement('select');
    for (const opt of options) {
      const o = document.createElement('option');
      o.value = opt.value;
      o.textContent = opt.label;
      if (opt.value === String(val ?? '')) o.selected = true;
      el.appendChild(o);
    }
    el.addEventListener('change', () => onChange(el.value));
  } else if (type === 'textarea') {
    el = document.createElement('textarea');
    el.rows = 4;
    el.value = String(val ?? '');
    el.addEventListener('input', () => onChange(el.value));
  } else if (type === 'number' || type === 'integer') {
    el = document.createElement('input');
    el.type = 'number';
    el.value = val ?? '';
    el.addEventListener('input', () => onChange(el.value === '' ? '' : Number(el.value)));
  } else {
    el = document.createElement('input');
    el.type = 'text';
    el.value = String(val ?? '');
    el.addEventListener('input', () => onChange(el.value));
  }
  wrap.appendChild(el);
  return wrap;
}

function renderEditor() {
  const root = document.getElementById('editor-root');
  root.textContent = '';

  if (activeTab === 'site') {
    const grid = document.createElement('div');
    grid.className = 'field-grid';
    grid.appendChild(makeFieldInput('Title', state.site.title, 'text', (v) => { state.site.title = v; onMutate(); }));
    grid.appendChild(makeFieldInput('Tagline', state.site.tagline, 'text', (v) => { state.site.tagline = v; onMutate(); }));
    grid.appendChild(makeFieldInput('Description', state.site.description, 'textarea', (v) => { state.site.description = v; onMutate(); }));
    root.appendChild(grid);
    return;
  }

  if (activeTab === 'categories') {
    state.categories.forEach((cat, idx) => {
      const card = document.createElement('div');
      card.className = 'record-card';
      const grid = document.createElement('div');
      grid.className = 'field-grid';
      grid.appendChild(makeFieldInput('ID', cat.id, 'text', (v) => { cat.id = v; onMutate(); }));
      grid.appendChild(makeFieldInput('Title', cat.title, 'text', (v) => { cat.title = v; onMutate(); }));
      grid.appendChild(makeFieldInput('Icon', cat.icon || '', 'text', (v) => { cat.icon = v; onMutate(); }));
      grid.appendChild(makeFieldInput('Stratum', cat.stratum, 'select', (v) => { cat.stratum = v; onMutate(); },
        ['cyan', 'purple', 'green', 'amber', 'gray'].map((s) => ({ value: s, label: s }))));
      card.appendChild(grid);
      const del = document.createElement('button');
      del.className = 'danger';
      del.style.marginTop = '0.5rem';
      del.textContent = 'Delete Category';
      del.addEventListener('click', () => { state.categories.splice(idx, 1); renderAll(); saveDraft(); });
      card.appendChild(del);
      root.appendChild(card);
    });
    return;
  }

  if (activeTab === 'articles') {
    state.articles.forEach((art, idx) => {
      const card = document.createElement('div');
      card.className = 'record-card';
      const grid = document.createElement('div');
      grid.className = 'field-grid';
      grid.appendChild(makeFieldInput('ID', art.id, 'text', (v) => { art.id = v; onMutate(); }));
      grid.appendChild(makeFieldInput('Slug', art.slug, 'text', (v) => { art.slug = v; onMutate(); }));
      grid.appendChild(makeFieldInput('Title', art.title, 'text', (v) => { art.title = v; onMutate(); }));
      grid.appendChild(makeFieldInput('Category', art.category, 'select', (v) => { art.category = v; onMutate(); },
        state.categories.map((c) => ({ value: c.id, label: c.title }))));
      grid.appendChild(makeFieldInput('Status', art.status, 'select', (v) => { art.status = v; onMutate(); },
        [{ value: 'published', label: 'published' }, { value: 'draft', label: 'draft' }]));
      grid.appendChild(makeFieldInput('Updated', art.updatedAt, 'text', (v) => { art.updatedAt = v; onMutate(); }));
      card.appendChild(grid);
      card.appendChild(makeFieldInput('Summary', art.summary, 'text', (v) => { art.summary = v; onMutate(); }));
      card.appendChild(makeFieldInput('Body (Markdown)', art.body, 'textarea', (v) => { art.body = v; onMutate(); }));
      const del = document.createElement('button');
      del.className = 'danger';
      del.style.marginTop = '0.5rem';
      del.textContent = 'Delete Article';
      del.addEventListener('click', () => { state.articles.splice(idx, 1); renderAll(); saveDraft(); });
      card.appendChild(del);
      root.appendChild(card);
    });
    return;
  }

  if (activeTab.startsWith('collection:')) {
    const colName = activeTab.slice('collection:'.length);
    const schema = state.schemas[colName];
    const records = state.collections[colName] || [];
    records.forEach((rec, idx) => {
      const card = document.createElement('div');
      card.className = 'record-card';
      const grid = document.createElement('div');
      grid.className = 'field-grid';
      for (const [fname, f] of Object.entries(schema.fields)) {
        let options = null;
        if (f.role === 'category') {
          options = state.categories.map((c) => ({ value: c.id, label: c.title }));
        } else if (f.type === 'enum' && f.values) {
          options = f.values.map((v) => ({ value: v, label: v }));
        }
        grid.appendChild(
          makeFieldInput(f.label || fname, rec[fname], f.type, (v) => { rec[fname] = v; onMutate(); }, options),
        );
      }
      card.appendChild(grid);
      const del = document.createElement('button');
      del.className = 'danger';
      del.style.marginTop = '0.5rem';
      del.textContent = 'Delete Record';
      del.addEventListener('click', () => { records.splice(idx, 1); renderAll(); saveDraft(); });
      card.appendChild(del);
      root.appendChild(card);
    });
    return;
  }

  root.innerHTML = '<p style="color:var(--muted)">Edit this tab directly in the Raw JSON Substrate pane on the left and click <strong>Apply Raw JSON</strong>.</p>';
}

function onMutate() {
  saveDraft();
  renderValidationAndRaw();
}

function renderAll() {
  renderTabs();
  renderEditor();
  renderValidationAndRaw();
}

// Wire top actions
document.getElementById('btn-add-item').addEventListener('click', () => {
  const stamp = Date.now().toString(36);
  if (activeTab === 'categories') {
    state.categories.push({ id: 'cat-' + stamp, title: 'New Category', stratum: 'cyan', icon: '' });
  } else if (activeTab === 'articles') {
    state.articles.unshift({
      id: 'article-' + stamp, slug: 'article-' + stamp, title: 'New Article',
      category: state.categories[0]?.id || '', summary: 'Short summary',
      body: '## Heading\\n\\nWrite markdown content here.', status: 'published',
      updatedAt: new Date().toISOString().slice(0, 10),
    });
  } else if (activeTab.startsWith('collection:')) {
    const colName = activeTab.slice('collection:'.length);
    const schema = state.schemas[colName];
    const rec = {};
    for (const [fname, f] of Object.entries(schema.fields)) {
      if (fname === schema.idField) rec[fname] = colName + '-' + stamp;
      else if (f.role === 'category') rec[fname] = state.categories[0]?.id || '';
      else if (f.type === 'integer' || f.type === 'number') rec[fname] = f.min ?? 1;
      else if (f.type === 'enum' && f.values?.length) rec[fname] = f.values[0];
      else rec[fname] = 'New ' + (f.label || fname);
    }
    state.collections[colName].unshift(rec);
  }
  saveDraft();
  renderAll();
  setStatus('Added new item to draft.');
});

document.getElementById('btn-apply-raw').addEventListener('click', () => {
  try {
    const parsed = JSON.parse(document.getElementById('raw-json').value);
    if (activeTab === 'site') state.site = parsed;
    else if (activeTab === 'categories') state.categories = parsed;
    else if (activeTab === 'menus') state.menus = parsed;
    else if (activeTab === 'modules') state.modules = parsed;
    else if (activeTab === 'articles') state.articles = parsed;
    else if (activeTab.startsWith('collection:')) {
      state.collections[activeTab.slice('collection:'.length)] = parsed;
    }
    saveDraft();
    renderAll();
    setStatus('Applied raw JSON to draft.');
  } catch (err) {
    setStatus('JSON parse error: ' + err.message);
  }
});

document.getElementById('btn-export-json').addEventListener('click', () => {
  const { path, data } = getActiveFileInfo();
  const blob = new Blob([JSON.stringify(data, null, 2) + '\\n'], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = path.replaceAll('/', '-');
  a.click();
  setStatus('Downloaded ' + path);
});

document.getElementById('btn-gh-web').addEventListener('click', async () => {
  const owner = document.getElementById('gh-owner').value.trim();
  const repo = document.getElementById('gh-repo').value.trim();
  const branch = document.getElementById('gh-branch').value.trim() || 'main';
  const dir = document.getElementById('gh-content-dir').value.trim() || 'content';
  const { path, data } = getActiveFileInfo();
  try { await navigator.clipboard.writeText(JSON.stringify(data, null, 2) + '\\n'); } catch {}
  if (!owner || !repo) {
    setStatus('Copied JSON to clipboard. Fill Owner & Repo below to open GitHub Web Editor directly.');
    return;
  }
  const url = \`https://github.com/\${owner}/\${repo}/edit/\${branch}/\${dir}/\${path}\`;
  window.open(url, '_blank', 'noopener');
  setStatus('Copied JSON to clipboard and opened GitHub Web Editor.');
});

document.getElementById('btn-reset-draft').addEventListener('click', () => {
  localStorage.removeItem(DRAFT_KEY);
  state = loadBootstrap();
  renderAll();
  setStatus('Reset local draft to published site content.');
});

// Pre-fill GitHub fields from site.repo
if (state.site.repo) {
  document.getElementById('gh-owner').value = state.site.repo.owner || '';
  document.getElementById('gh-repo').value = state.site.repo.name || '';
  document.getElementById('gh-branch').value = state.site.repo.branch || 'main';
  document.getElementById('gh-content-dir').value = state.site.repo.contentDir || 'content';
}
try {
  const savedPat = sessionStorage.getItem(PAT_KEY);
  if (savedPat) document.getElementById('gh-pat').value = savedPat;
} catch {}

async function ghApi(url, token, method = 'GET', body) {
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: 'Bearer ' + token,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.message || 'GitHub API HTTP ' + res.status);
  return json;
}

function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

document.getElementById('btn-publish-pr').addEventListener('click', async () => {
  const errors = validateClientState();
  const out = document.getElementById('pr-result');
  if (errors.length > 0) {
    out.innerHTML = '<span class="err">Fix validation errors before publishing.</span>';
    return;
  }
  const owner = document.getElementById('gh-owner').value.trim();
  const repo = document.getElementById('gh-repo').value.trim();
  const baseBranch = document.getElementById('gh-branch').value.trim() || 'main';
  const contentDir = document.getElementById('gh-content-dir').value.trim() || 'content';
  const token = document.getElementById('gh-pat').value.trim();
  const prTitle = document.getElementById('gh-pr-title').value.trim() || 'cms: update content';

  if (!owner || !repo || !token) {
    out.innerHTML = '<span class="err">Owner, Repo, and Fine-grained PAT are required.</span>';
    return;
  }
  try { sessionStorage.setItem(PAT_KEY, token); } catch {}

  out.textContent = 'Creating branch & committing files...';
  try {
    const apiBase = \`https://api.github.com/repos/\${owner}/\${repo}\`;
    const ref = await ghApi(\`\${apiBase}/git/ref/heads/\${baseBranch}\`, token);
    const newBranch = 'cms/edit-' + new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    await ghApi(\`\${apiBase}/git/refs\`, token, 'POST', {
      ref: 'refs/heads/' + newBranch,
      sha: ref.object.sha,
    });

    const filesToWrite = [
      { rel: 'site.json', data: state.site },
      { rel: 'categories.json', data: state.categories },
      { rel: 'menus.json', data: state.menus },
      { rel: 'modules.json', data: state.modules },
      { rel: 'articles.json', data: state.articles },
      ...Object.entries(state.collections).map(([k, v]) => ({ rel: \`collections/\${k}.json\`, data: v })),
    ];

    for (const f of filesToWrite) {
      const fullPath = \`\${contentDir}/\${f.rel}\`;
      let existingSha;
      try {
        const cur = await ghApi(\`\${apiBase}/contents/\${fullPath}?ref=\${newBranch}\`, token);
        existingSha = cur.sha;
      } catch {}
      await ghApi(\`\${apiBase}/contents/\${fullPath}\`, token, 'PUT', {
        message: \`cms: update \${f.rel}\`,
        content: toBase64Utf8(JSON.stringify(f.data, null, 2) + '\\n'),
        branch: newBranch,
        ...(existingSha ? { sha: existingSha } : {}),
      });
    }

    const pr = await ghApi(\`\${apiBase}/pulls\`, token, 'POST', {
      title: prTitle,
      head: newBranch,
      base: baseBranch,
      body: 'Published via GlyphPress Static Admin CMS.',
    });
    out.innerHTML = \`<span class="ok">PR created: <a href="\${pr.html_url}" target="_blank" rel="noopener">#\${pr.number}</a></span>\`;
  } catch (err) {
    out.innerHTML = \`<span class="err">Publish failed: \${err.message}</span>\`;
  }
});

renderAll();
`;
    return [
        { relativePath: 'admin/index.html', content: html },
        { relativePath: 'admin/admin.js', content: adminJs },
    ];
}
