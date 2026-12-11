// Thin adapter: Node built-in `http` only — zero npm runtime deps.
// The rung1 pure core stays framework-free and untouched.
//
// TWO-LEDGER LAW: this surface only READS the ledger total. Nothing here
// converts, transfers, or cashes out points.
import * as http from 'node:http';
import { pathToFileURL } from 'node:url';
import { addPoints, createLedger, getTotal } from './core/points.ts';

// Starter ledger seeded with fixed-day entries so the phone page shows a
// non-zero total from day one. All writes still go through the rung1 core.
const ledger = (() => {
  let l = createLedger();
  l = addPoints(l, 'clean-up-nature-debris', 8, '2026-12-10');
  l = addPoints(l, 'check-in-on-someone-struggling', 3, '2026-12-11');
  return l;
})();

const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Game to Help Our World</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 0; background: #10241c; color: #f2f7f4; }
  main { max-width: 30rem; margin: 0 auto; padding: 2rem 1rem; display: grid; gap: 1rem; }
  h1 { font-size: 1.5rem; line-height: 1.3; }
  .total { font-size: 3.5rem; font-weight: 700; text-align: center; padding: 1.5rem;
           background: #1c3a2d; border-radius: 1rem; }
  .total small { display: block; font-size: 1rem; font-weight: 400; margin-top: 0.5rem; }
  button { min-height: 4rem; font-size: 1.2rem; border: 0; border-radius: 1rem;
           background: #2c5a44; color: inherit; }
  button:active { background: #3d7a5e; }
</style>
</head>
<body>
<main>
  <h1>Game to Help Our World</h1>
  <div class="total" id="total">&hellip;<small>points earned</small></div>
  <button>Report injured wildlife</button>
  <button>Check in on someone</button>
  <button>Clean up nature debris</button>
</main>
<script>
  fetch('/api/total').then(r => r.json())
    .then(j => { document.getElementById('total').firstChild.textContent = String(j.total); })
    .catch(() => {});
</script>
</body>
</html>
`;

export function startServer(port: number): http.Server {
  const server = http.createServer((req, res) => {
    const url = req.url ?? '/';
    if (url === '/' || url.startsWith('/?')) {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(PAGE);
      return;
    }
    if (url === '/api/total') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ total: getTotal(ledger) }));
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
