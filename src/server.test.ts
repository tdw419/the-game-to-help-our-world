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
    expect(json.total).toBe(11); // seeded ledger: 8 + 3
  });

  it('GET /api/missions returns the core catalog with id, title, points, verification, category', async () => {
    const res = await fetch(`${base}/api/missions`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/json');

    const json = (await res.json()) as {
      missions: { id: string; title: string; points: number; verification: string; category: string }[];
    };
    expect(json.missions).toHaveLength(48); // full canonical catalog
    for (const m of json.missions) {
      expect(typeof m.id).toBe('string');
      expect(m.title.length).toBeGreaterThan(0);
      expect(m.points).toBeGreaterThanOrEqual(3);
      expect(m.points).toBeLessThanOrEqual(30);
      expect(m.verification.length).toBeGreaterThan(0);
      expect(m.category.length).toBeGreaterThan(0);
    }
    expect(json.missions.map((m) => m.id)).toContain('clean-up-nature-debris');
  });

  it('POST /api/log adds a known mission at its canonical cap and returns the new state', async () => {
    const res = await fetch(`${base}/api/log`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ missionId: 'learn-sign-language-phrases' }), // cap 8
    });
    expect(res.status).toBe(200);
    const json = (await res.json()) as { total: number; missions: { id: string; earned: number; streak: number }[] };
    expect(json.total).toBe(19); // 11 seeded + 8 logged

    const logged = json.missions.find((m) => m.id === 'learn-sign-language-phrases');
    expect(logged).toBeDefined();
    expect(logged?.earned).toBe(8);
    expect(logged?.streak).toBe(1);

    // the write really went through the core ledger
    const total = await (await fetch(`${base}/api/total`)).json();
    expect(total.total).toBe(19);
  });

  it('POST /api/log rejects unknown missions and malformed bodies with 400', async () => {
    const unknown = await fetch(`${base}/api/log`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ missionId: 'become-a-millionaire' }),
    });
    expect(unknown.status).toBe(400);

    const malformed = await fetch(`${base}/api/log`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: 'not json at all',
    });
    expect(malformed.status).toBe(400);

    const missing = await fetch(`${base}/api/log`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ nope: true }),
    });
    expect(missing.status).toBe(400);

    // rejections must not have changed the ledger
    const total = await (await fetch(`${base}/api/total`)).json();
    expect(total.total).toBe(19);
  });

  it('GET /api/state returns total plus per-mission earned/streak joined with the catalog', async () => {
    const res = await fetch(`${base}/api/state`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/json');

    const json = (await res.json()) as {
      total: number;
      missions: { id: string; title: string; points: number; earned: number; streak: number }[];
    };
    expect(json.total).toBe(19);
    expect(json.missions).toHaveLength(48); // full canonical catalog

    const seeded = json.missions.find((m) => m.id === 'clean-up-nature-debris');
    expect(seeded?.earned).toBe(8);
    expect(seeded?.streak).toBe(1); // seeded on a single day
    expect(seeded?.title.length).toBeGreaterThan(0);
  });

  it('GET /api/nope returns 404', async () => {
    const res = await fetch(`${base}/api/nope`);
    expect(res.status).toBe(404);
  });
});
