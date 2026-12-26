// Thin adapter: Node built-in `http` only — zero npm runtime deps.
// The rung1 pure core stays framework-free and untouched.
//
// TWO-LEDGER LAW: this surface only reads and appends game points. Nothing
// here moves points anywhere or turns them into anything else.
import { readFile, stat } from 'node:fs/promises';
import * as http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  addPoints,
  createLedger,
  getMissionPoints,
  getMissions,
  getTotal,
} from './core/points.ts';

const DIST_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const STATIC_MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glyph': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

async function tryServeBuiltCmsAsset(
  reqUrl: string,
  method: string,
  res: http.ServerResponse,
): Promise<boolean> {
  if (method !== 'GET' && method !== 'HEAD') return false;
  const pathname = decodeURIComponent(reqUrl.split('?')[0] ?? '/');
  let rel = pathname.replace(/^\/+/, '');
  if (!rel || rel.endsWith('/')) rel += 'index.html';
  const targetPath = path.resolve(DIST_ROOT, rel);
  if (!targetPath.startsWith(DIST_ROOT + path.sep)) return false;

  try {
    const info = await stat(targetPath);
    const filePath = info.isDirectory() ? path.join(targetPath, 'index.html') : targetPath;
    const data = await readFile(filePath);
    const ext = path.extname(filePath);
    res.writeHead(200, { 'content-type': STATIC_MIME[ext] ?? 'application/octet-stream' });
    res.end(method === 'HEAD' ? undefined : data);
    return true;
  } catch {
    return false;
  }
}

// Starter ledger seeded with fixed-day entries so the phone page shows a
// non-zero total from day one. All writes still go through the rung1 core.
let ledger = (() => {
  let l = createLedger();
  l = addPoints(l, 'clean-up-nature-debris', 8, '2026-12-10');
  l = addPoints(l, 'check-in-on-someone-struggling', 3, '2026-12-11');
  return l;
})();

// Local-time ISO date (YYYY-MM-DD) — toISOString() would flip to UTC at night.
function todayIso(): string {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

// Ledger snapshot joined with the catalog: what the phone page renders.
function stateJson() {
  const missions = getMissions().map((m) => ({
    ...m,
    earned: getMissionPoints(ledger, m.id).points,
    streak: getMissionPoints(ledger, m.id).streak,
  }));
  return { total: getTotal(ledger), missions };
}

const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Game to Help Our World</title>
<style>
  :root { color-scheme: dark; }
  body { font-family: system-ui, sans-serif; margin: 0; background: #10241c; color: #f2f7f4; }
  main { max-width: 30rem; margin: 0 auto; padding: 1.25rem 1rem 3rem; display: grid; gap: 1rem; }
  nav.cms-nav { display: flex; flex-wrap: wrap; gap: 0.45rem; font-size: 0.82rem; }
  nav.cms-nav a { color: #b9d6c7; text-decoration: none; padding: 0.3rem 0.6rem;
                  border-radius: 0.5rem; background: #173327; border: 1px solid #28513e; }
  nav.cms-nav a:hover { border-color: #ffd479; color: #f2f7f4; }
  nav.cms-nav a.active { background: #2c5a44; color: #f2f7f4; border-color: #4f9473; font-weight: 600; }
  nav.cms-nav a.admin { color: #ffd479; }
  h1 { font-size: 1.5rem; line-height: 1.3; margin: 0; }
  .total { font-size: 3rem; font-weight: 700; text-align: center; padding: 1.25rem;
           background: #1c3a2d; border-radius: 1rem; }
  .total small { display: block; font-size: 1rem; font-weight: 400; margin-top: 0.4rem; }
  h2 { font-size: 1rem; text-transform: uppercase; letter-spacing: 0.08em;
       color: #9fc4b2; margin: 1rem 0 0; }
  .mission { width: 100%; text-align: left; border: 0; border-radius: 1rem;
             background: #2c5a44; color: inherit; padding: 1rem; margin-top: 0.6rem;
             display: grid; gap: 0.25rem; cursor: pointer; }
  .mission:active { background: #3d7a5e; }
  .mission .title { font-size: 1.05rem; font-weight: 600; line-height: 1.3; }
  .mission .meta { font-size: 0.85rem; color: #b9d6c7; display: flex; gap: 0.75rem; }
  .mission .streak { color: #ffd479; }
  .mission.flash { background: #ffd479; color: #10241c; }
  #toast { position: fixed; left: 50%; bottom: 1.25rem; transform: translateX(-50%);
           background: #ffd479; color: #10241c; padding: 0.6rem 1.2rem; border-radius: 2rem;
           font-weight: 600; opacity: 0; transition: opacity 0.3s; pointer-events: none; }
  #toast.show { opacity: 1; }
</style>
</head>
<body>
<main>
  <nav class="cms-nav" aria-label="Site navigation">
    <a class="active" href="/">Play</a>
    <a href="/portal.html">Hub</a>
    <a href="/collections/missions.html">Missions</a>
    <a href="/articles/two-ledger-law.html">Rules</a>
    <a class="admin" href="/admin/index.html">Admin</a>
    <a href="/geos/pixel_page_spec.json">GeOS</a>
  </nav>
  <h1>Game to Help Our World</h1>
  <div class="total" id="total">&hellip;<small>points earned</small></div>
  <div id="missions"></div>
</main>
<div id="toast"></div>
<script>
  let missions = [];

  function el(html) {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }

  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 1600);
  }

  function render(state) {
    document.getElementById('total').firstChild.textContent = String(state.total);

    const wrap = document.getElementById('missions');
    wrap.textContent = '';
    let category = null;
    for (const m of state.missions) {
      if (m.category !== category) {
        category = m.category;
        wrap.appendChild(el('<h2></h2>'));
        wrap.lastElementChild.textContent = category;
      }
      const btn = el(
        '<button class="mission">' +
          '<span class="title"></span>' +
          '<span class="meta"><span class="pts"></span><span class="ver"></span><span class="streak"></span></span>' +
        '</button>'
      );
      btn.querySelector('.title').textContent = m.title;
      btn.querySelector('.pts').textContent = m.points + ' pts';
      btn.querySelector('.ver').textContent = m.verification;
      btn.querySelector('.streak').textContent =
        m.streak > 0 ? '\\u{1F525} ' + m.streak + '-day streak' : '';
      btn.addEventListener('click', () => log(m, btn));
      wrap.appendChild(btn);
    }
  }

  async function refresh() {
    const res = await fetch('/api/state');
    render(await res.json());
  }

  async function log(m, btn) {
    try {
      const res = await fetch('/api/log', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ missionId: m.id }),
      });
      if (!res.ok) throw new Error('log failed');
      const state = await res.json();
      render(state);
      toast('+' + m.points + ' \\u2014 ' + m.title);
      btn.classList.add('flash');
      setTimeout(() => btn.classList.remove('flash'), 500);
    } catch {
      toast('Could not log \\u2014 try again');
    }
  }

  refresh().catch(() => {});
</script>
</body>
</html>
`;

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > 4096) {
        reject(new Error('body too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

export function startServer(port: number): http.Server {
  const server = http.createServer(async (req, res) => {
    const url = req.url ?? '/';
    const method = req.method ?? 'GET';

    if ((method === 'GET' || method === 'HEAD') && (url === '/' || url.startsWith('/?'))) {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(method === 'HEAD' ? undefined : PAGE);
      return;
    }
    if (method === 'GET' && url === '/api/total') {
      sendJson(res, 200, { total: getTotal(ledger) });
      return;
    }
    if (method === 'GET' && url === '/api/missions') {
      sendJson(res, 200, { missions: getMissions() });
      return;
    }
    if (method === 'GET' && url === '/api/state') {
      sendJson(res, 200, stateJson());
      return;
    }
    if (method === 'POST' && url === '/api/log') {
      let missionId: unknown;
      try {
        const parsed: unknown = JSON.parse(await readBody(req));
        if (
          typeof parsed !== 'object' ||
          parsed === null ||
          typeof (parsed as { missionId?: unknown }).missionId !== 'string'
        ) {
          sendJson(res, 400, { error: 'body must be {"missionId": string}' });
          return;
        }
        missionId = (parsed as { missionId: string }).missionId;
      } catch {
        sendJson(res, 400, { error: 'invalid JSON body' });
        return;
      }

      const mission = getMissions().find((m) => m.id === missionId);
      if (mission === undefined) {
        sendJson(res, 400, { error: `unknown mission id: ${String(missionId)}` });
        return;
      }

      // Honor-system v1: a logged mission earns its canonical cap, dated today.
      // All ledger rules (caps, positivity, date shape) are enforced by the core.
      try {
        ledger = addPoints(ledger, mission.id, mission.points, todayIso());
      } catch (err) {
        sendJson(res, 400, { error: err instanceof Error ? err.message : 'log rejected' });
        return;
      }
      sendJson(res, 200, stateJson());
      return;
    }
    if (await tryServeBuiltCmsAsset(url, method, res)) {
      return;
    }
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('not found');
  });
  server.listen(port, '0.0.0.0', () => {
    const addr = server.address();
    const bound = typeof addr === 'object' && addr ? addr.port : port;
    console.log(`listening on port ${bound}`);
  });
  return server;
}

// Auto-start only when run directly (`node src/server.ts`), not under vitest import.
const isMain =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  startServer(7777);
}
