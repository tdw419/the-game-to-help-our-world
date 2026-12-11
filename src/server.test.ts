import { afterAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { startServer } from './server';

// Start on an ephemeral port so tests never collide with a live instance.
const server = startServer(0);
await new Promise<void>((resolve) => server.once('listening', resolve));
const { address, port } = server.address() as AddressInfo;
const base = `http://127.0.0.1:${port}`;

afterAll(() => {
  server.close();
});

describe('web shell server', () => {
  it('binds 0.0.0.0 and serves the phone shell page at /', async () => {
    // Non-tautology: assert the binding BEFORE asserting page content.
    expect(address).toBe('0.0.0.0');

    const res = await fetch(`${base}/`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');
    const body = await res.text();
    expect(body).toContain('Game to Help Our World');
  });

  it('GET /api/total returns JSON with a numeric total from the core', async () => {
    const res = await fetch(`${base}/api/total`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/json');

    const json = (await res.json()) as { total: unknown };
    expect(typeof json.total).toBe('number');
    expect(Number.isFinite(json.total)).toBe(true);
  });

  it('GET /api/nope returns 404', async () => {
    const res = await fetch(`${base}/api/nope`);
    expect(res.status).toBe(404);
  });
});
