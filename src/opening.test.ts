// rung004 RED gates: Honest Binary Opening Screen (deterministic JSON FSM) +
// "One thing from my phone right now" picker on site/index.html.
//
// Gates (ticket stage-1):
//   1. FSM validity of site/data/opening_flow.json (targets, 2 exits, acyclic,
//      terminating, no fetch/LLM/URL-loading fields)
//   2. Dignity gates on locked copy (no confirmshaming/guilt vocabulary on the
//      Not-right-now branch; buttons describe their actual destination)
//   3. One-time discipline (localStorage ghow-opening-v1, dismissed never
//      re-prompts, no nag logic in the runner)
//   4. Picker determinism (identical ledger+day -> identical mission; selection
//      from the build-time device-doable set; reshuffle cycles without repeats;
//      logged missions deprioritized)
//   5. buildGhowSite ships flow + picker config + ES modules into dist/ and
//      api/v1/manifest.json with deterministic manifestSha256
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildGhowSite,
  REPO_ROOT,
  renderPhonePickerConfig,
  resolveMissionsFromProject,
  validateGhowContent,
} from '../scripts/cms.mjs';
import {
  dismissOpening,
  renderOpeningState,
  shouldShowOpening,
  STORAGE_KEY,
} from '../site/opening.js';
import {
  createPicker,
  deviceDoableMissions,
  effortLabel,
  DEVICE_DOABLE_VERIFICATIONS,
} from '../site/phone-picker.js';
import type { PickerMission } from '../site/phone-picker.js';

const FLOW_PATH = path.join(REPO_ROOT, 'site/data/opening_flow.json');
const PICKER_CONFIG_PATH = path.join(REPO_ROOT, 'site/data/phone_picker.json');
const INDEX_PATH = path.join(REPO_ROOT, 'site/index.html');
const OPENING_JS_PATH = path.join(REPO_ROOT, 'site/opening.js');
const PHONE_PICKER_JS_PATH = path.join(REPO_ROOT, 'site/phone-picker.js');

// Banned confirmshaming / guilt vocabulary (ticket stage-1 item 2), case-insensitive.
const BANNED_VOCAB = /don['’]?t care|shame|guilt|selfish|disappoint/i;

type Json = Record<string, unknown>;

function collectStrings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(collectStrings);
  if (value !== null && typeof value === 'object') {
    return Object.values(value as Json).flatMap(collectStrings);
  }
  return [];
}

interface FlowButton {
  label: string;
  target?: string;
  action?: 'dismiss' | 'log_selected' | 'reshuffle';
  href?: string;
}

interface FlowState {
  heading?: string;
  subline?: string;
  proof?: string;
  showMissionCard?: boolean;
  buttons?: FlowButton[];
}

interface OpeningFlowJson {
  version: string;
  initialState: string;
  exitStates: string[];
  states: Record<string, FlowState>;
}

/** Outgoing state-graph edges: only buttons with an explicit `target`. */
function targetEdges(flow: OpeningFlowJson): Map<string, string[]> {
  const edges = new Map<string, string[]>();
  for (const [name, state] of Object.entries(flow.states)) {
    edges.set(
      name,
      (state.buttons ?? [])
        .filter((b) => typeof b.target === 'string')
        .map((b) => b.target as string),
    );
  }
  return edges;
}

/** All states reachable from `start` via target edges. */
function reachableStates(flow: OpeningFlowJson, start: string): Set<string> {
  const edges = targetEdges(flow);
  const seen = new Set<string>();
  const stack = [start];
  while (stack.length > 0) {
    const cur = stack.pop() as string;
    if (seen.has(cur)) continue;
    seen.add(cur);
    for (const next of edges.get(cur) ?? []) stack.push(next);
  }
  return seen;
}

/** States reachable from `branchRoot` through target edges, including itself. */
function branchStates(flow: OpeningFlowJson, branchRoot: string): Set<string> {
  return reachableStates(flow, branchRoot);
}

interface FakeStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function fakeStorage(): FakeStorage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key) => (map.has(key) ? (map.get(key) as string) : null),
    setItem: (key, value) => void map.set(key, String(value)),
  };
}

describe('rung004: opening flow FSM (site/data/opening_flow.json)', () => {
  it('is a valid deterministic FSM: declared targets, exactly 2 entry exits, acyclic, terminating, zero LLM/network fields', async () => {
    const raw = await readFile(FLOW_PATH, 'utf8');

    // No fetch / XHR / LLM / ollama / remote URL fields anywhere in the JSON.
    expect(raw).not.toMatch(/xmlhttprequest/i);
    expect(raw).not.toMatch(/\bllm\b/i);
    expect(raw).not.toMatch(/ollama/i);
    expect(raw).not.toMatch(/\bfetch\b/i);
    expect(raw).not.toMatch(/https?:\/\//i);

    const flow = JSON.parse(raw) as OpeningFlowJson;
    expect(flow.version).toBe('ghow-opening-flow-v1');
    expect(typeof flow.initialState).toBe('string');
    expect(Array.isArray(flow.exitStates)).toBe(true);
    expect(flow.states[flow.initialState]).toBeDefined();

    // Every transition target is a declared state.
    for (const [name, state] of Object.entries(flow.states)) {
      for (const b of state.buttons ?? []) {
        if (typeof b.target === 'string') {
          expect(flow.states[b.target], `target of a button in "${name}"`).toBeDefined();
        }
      }
    }

    // Binary opening: entry_prompt has exactly 2 exits (the honest fork).
    const entryButtons = (flow.states['entry_prompt']?.buttons ?? []).filter(
      (b) => typeof b.target === 'string',
    );
    expect(entryButtons.length).toBe(2);

    // Acyclic: DFS from initialState must never revisit a state on the current path.
    const edges = targetEdges(flow);
    const color = new Map<string, 'open' | 'done'>();
    const dfs = (name: string): void => {
      color.set(name, 'open');
      for (const next of edges.get(name) ?? []) {
        const c = color.get(next);
        if (c === 'open') throw new Error(`cycle detected: ${name} -> ${next}`);
        if (c === undefined) dfs(next);
      }
      color.set(name, 'done');
    };
    dfs(flow.initialState);

    // Terminating: every reachable non-exit state still has an outgoing edge,
    // so every walk ends in a declared exit state (no dead ends).
    const exits = new Set(flow.exitStates);
    const reached = reachableStates(flow, flow.initialState);
    for (const name of reached) {
      if (exits.has(name)) continue;
      const out = edges.get(name) ?? [];
      expect(out.length, `state "${name}" must not be a dead end`).toBeGreaterThan(0);
    }
    const terminals = [...reached].filter((n) => (edges.get(n) ?? []).length === 0);
    expect(terminals.length).toBeGreaterThan(0);
    for (const t of terminals) expect(exits.has(t), `terminal "${t}" is an exit`).toBe(true);
  });

  it('renders each declared state through the pure runner (entry fork, mission card, explainer)', async () => {
    const flow = JSON.parse(await readFile(FLOW_PATH, 'utf8')) as OpeningFlowJson;
    for (const name of Object.keys(flow.states)) {
      if (flow.exitStates.includes(name)) continue;
      const view = renderOpeningState(flow, name);
      expect(view.name).toBe(name);
      expect(view.buttons.length).toBeGreaterThan(0);
    }
    const entry = renderOpeningState(flow, 'entry_prompt');
    expect(entry.heading).toBe('One small thing today?');
    expect(entry.subline).toBe(
      'A 5-minute, real-world action you can do right now. No account, no cost.',
    );
    expect(entry.buttons.map((b) => b.label)).toEqual([
      'Yes — show me how',
      'Not right now — just tell me what this is',
    ]);
  });
});

describe('rung004: dignity gates (Anti-Coercion Covenant)', () => {
  it('the Not-right-now branch and all descendants contain no confirmshaming or guilt vocabulary', async () => {
    const flow = JSON.parse(await readFile(FLOW_PATH, 'utf8')) as OpeningFlowJson;
    const branch = branchStates(flow, 'soft_hook_explainer');
    expect(branch.has('soft_hook_explainer')).toBe(true);
    for (const name of branch) {
      const copy = collectStrings(flow.states[name]).join(' | ');
      expect(copy, `dignity check on "${name}"`).not.toMatch(BANNED_VOCAB);
    }
    // The whole flow copy is clean too (locked copy, receipts-not-claims).
    const allCopy = collectStrings(flow.states).join(' | ');
    expect(allCopy).not.toMatch(BANNED_VOCAB);
  });

  it('mission_preview CTA routes to the existing tap-to-log behavior and reshuffles in place', async () => {
    const flow = JSON.parse(await readFile(FLOW_PATH, 'utf8')) as OpeningFlowJson;
    const buttons = flow.states['mission_preview']?.buttons ?? [];
    const logIt = buttons.find((b) => b.label === 'Log it — done');
    expect(logIt).toBeDefined();
    expect(logIt?.action).toBe('log_selected');

    // The runner wires log_selected into the host-provided tap-to-log callback.
    const openingSrc = await readFile(OPENING_JS_PATH, 'utf8');
    expect(openingSrc).toContain("'log_selected'");
    expect(openingSrc).toContain('ctx.onLog(');

    // index.html actually passes the existing addPoints ledger path as onLog.
    const indexHtml = await readFile(INDEX_PATH, 'utf8');
    expect(indexHtml).toContain('mountOpening(');
    expect(indexHtml).toContain('addPoints(ledger');

    const another = buttons.find((b) => b.label === 'Show me another');
    expect(another?.action).toBe('reshuffle');
    expect(another?.target).toBeUndefined();
  });

  it('the explainer links only to shipped surfaces: the how-missions-work article and dismissal', async () => {
    const flow = JSON.parse(await readFile(FLOW_PATH, 'utf8')) as OpeningFlowJson;
    const buttons = flow.states['soft_hook_explainer']?.buttons ?? [];
    const seeHow = buttons.find((b) => b.label === 'See how missions work');
    const leave = buttons.find((b) => b.label === 'Leave quietly');
    expect(seeHow).toBeDefined();
    expect(leave).toBeDefined();
    expect(seeHow?.href).toBe('./articles/how-missions-work.html');
    expect(leave?.action).toBe('dismiss');

    // Exactly one href in the whole flow, and it points at a shipped dist page.
    const hrefs = Object.values(flow.states)
      .flatMap((s) => s.buttons ?? [])
      .map((b) => b.href)
      .filter((h): h is string => typeof h === 'string');
    expect(hrefs).toEqual(['./articles/how-missions-work.html']);

    const outDir = await mkdtemp(path.join(tmpdir(), 'ghow-opening-'));
    try {
      const report = await buildGhowSite({ repoRoot: REPO_ROOT, outDir });
      expect(report.files).toContain('articles/how-missions-work.html');
    } finally {
      await rm(outDir, { recursive: true, force: true });
    }
  });
});

describe('rung004: one-time discipline (never nag)', () => {
  it('persists dismissal under ghow-opening-v1 and a dismissed flow never re-prompts', () => {
    expect(STORAGE_KEY).toBe('ghow-opening-v1');
    const storage = fakeStorage();
    expect(shouldShowOpening(storage)).toBe(true);

    dismissOpening(storage);
    const persisted = JSON.parse(storage.map.get(STORAGE_KEY) as string) as Json;
    expect(persisted['dismissed']).toBe(true);
    expect(shouldShowOpening(storage)).toBe(false);
  });

  it('the runner contains no re-ask, nag, or re-prompt scheduling logic', async () => {
    const openingSrc = await readFile(OPENING_JS_PATH, 'utf8');
    expect(openingSrc).not.toMatch(/setInterval/);
    // Call-shaped re-ask/nag identifiers only — prose negations like a comment
    // saying "never re-prompts" must not trip this gate.
    expect(openingSrc).not.toMatch(/\b(nag|reAsk|reprompt|askAgain)\s*\(/i);
    // Every localStorage write goes through the single dismissal key.
    const setKeyLiterals = [...openingSrc.matchAll(/setItem\(\s*([A-Za-z_$][\w$]*)/g)].map(
      (m) => m[1] as string,
    );
    expect(setKeyLiterals.length).toBeGreaterThan(0);
    for (const k of setKeyLiterals) expect(k).toBe('STORAGE_KEY');
    // mountOpening fails closed on a dismissed flow.
    expect(openingSrc).toContain('shouldShowOpening(');
  });
});

describe('rung004: phone picker determinism', () => {
  it('config is generated from the canonical catalog (no hardcoded mission-id drift)', async () => {
    const { project } = await validateGhowContent(REPO_ROOT);
    const missions = resolveMissionsFromProject(project);
    const expected = renderPhonePickerConfig(missions);
    const committed = JSON.parse(await readFile(PICKER_CONFIG_PATH, 'utf8'));
    expect(committed).toEqual(expected);

    // Rule enforcement: exactly the device-doable, phone-sized missions.
    for (const m of missions) {
      const allowed =
        DEVICE_DOABLE_VERIFICATIONS.has(m.verification) && effortLabel(m.points) !== null;
      expect(deviceDoableMissions(missions).some((x) => x.id === m.id)).toBe(allowed);
    }
    const picked = expected.missions as Array<{ points: number; effortLabel: string }>;
    expect(picked.length).toBeGreaterThan(0);
    for (const m of picked) {
      expect(m.points).toBeLessThan(20);
      expect(m.effortLabel).toBe(effortLabel(m.points));
    }
  });

  it('identical ledger + day inputs select the identical mission; distinct days select distinct missions', () => {
    const configMissions = [
      { id: 'alpha', title: 'Alpha', points: 5, verification: 'honor system', category: 'C', effortLabel: '5 minutes, from your phone' },
      { id: 'bravo', title: 'Bravo', points: 8, verification: 'link', category: 'C', effortLabel: '5 minutes, from your phone' },
      { id: 'charlie', title: 'Charlie', points: 10, verification: 'reflection', category: 'C', effortLabel: '10–15 minutes' },
      { id: 'delta', title: 'Delta', points: 12, verification: 'documentation', category: 'C', effortLabel: '10–15 minutes' },
      { id: 'echo', title: 'Echo', points: 15, verification: 'screenshot', category: 'C', effortLabel: '10–15 minutes' },
      { id: 'foxtrot', title: 'Foxtrot', points: 3, verification: 'video demonstration', category: 'C', effortLabel: '5 minutes, from your phone' },
    ];
    const a = createPicker({ missions: configMissions, dayKey: '2026-12-27', loggedIds: [] });
    const b = createPicker({ missions: configMissions, dayKey: '2026-12-27', loggedIds: [] });
    expect(a.current()).toEqual(b.current());

    // DISTINCT-INPUT GATE: different day keys must not all collapse to one pick.
    const days = [
      '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24',
      '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29',
      '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03',
      '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08',
      '2027-01-09', '2027-01-10', '2027-01-11', '2027-01-12',
    ];
    const picks = days.map((d) =>
      createPicker({ missions: configMissions, dayKey: d, loggedIds: [] }).current().id,
    );
    expect(new Set(picks).size).toBeGreaterThanOrEqual(3);
  });

  it('reshuffle cycles without repeats until the set is exhausted, then refills', () => {
    const configMissions = [
      { id: 'm1', title: 'M1', points: 3, verification: 'honor system', category: 'C', effortLabel: '5 minutes, from your phone' },
      { id: 'm2', title: 'M2', points: 5, verification: 'link', category: 'C', effortLabel: '5 minutes, from your phone' },
      { id: 'm3', title: 'M3', points: 8, verification: 'reflection', category: 'C', effortLabel: '5 minutes, from your phone' },
      { id: 'm4', title: 'M4', points: 10, verification: 'documentation', category: 'C', effortLabel: '10–15 minutes' },
      { id: 'm5', title: 'M5', points: 12, verification: 'screenshot', category: 'C', effortLabel: '10–15 minutes' },
    ];
    const picker = createPicker({ missions: configMissions, dayKey: '2026-12-27', loggedIds: [] });
    const cycle1: string[] = [picker.current().id];
    for (let i = 1; i < picker.size; i++) cycle1.push(picker.next().id);
    expect(new Set(cycle1).size).toBe(picker.size);

    const cycle2: string[] = [];
    for (let i = 0; i < picker.size; i++) cycle2.push(picker.next().id);
    expect(new Set(cycle2).size).toBe(picker.size);
    expect([...cycle2].sort()).toEqual([...cycle1].sort());
  });

  it('already-logged missions are deprioritized (never picked while unlogged options remain)', () => {
    const configMissions = [
      { id: 'm1', title: 'M1', points: 3, verification: 'honor system', category: 'C', effortLabel: '5 minutes, from your phone' },
      { id: 'm2', title: 'M2', points: 5, verification: 'link', category: 'C', effortLabel: '5 minutes, from your phone' },
      { id: 'm3', title: 'M3', points: 8, verification: 'reflection', category: 'C', effortLabel: '5 minutes, from your phone' },
      { id: 'm4', title: 'M4', points: 10, verification: 'documentation', category: 'C', effortLabel: '10–15 minutes' },
      { id: 'm5', title: 'M5', points: 12, verification: 'screenshot', category: 'C', effortLabel: '10–15 minutes' },
    ];
    const base = createPicker({ missions: configMissions, dayKey: '2026-12-27', loggedIds: [] }).current().id;
    const picker = createPicker({ missions: configMissions, dayKey: '2026-12-27', loggedIds: [base] });
    expect(picker.current().id).not.toBe(base);
    // The logged mission only resurfaces once every unlogged one has been shown.
    const order: string[] = [picker.current().id];
    for (let i = 1; i < picker.size; i++) order.push(picker.next().id);
    expect(order[order.length - 1]).toBe(base);
    expect(new Set(order.slice(0, -1)).has(base)).toBe(false);
  });

  it('the shipped picker config feeds a picker whose every pick stays inside the device-doable set', async () => {
    const committed = JSON.parse(await readFile(PICKER_CONFIG_PATH, 'utf8')) as {
      missions: PickerMission[];
    };
    const days = ['2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30'];
    const known = new Set(committed.missions.map((m) => m.id));
    for (const d of days) {
      const picker = createPicker({ missions: committed.missions, dayKey: d, loggedIds: [] });
      expect(known.has(picker.current().id)).toBe(true);
    }
  });
});

describe('rung004: build ships opening flow + picker into dist/ and the manifest', () => {
  it('buildGhowSite ships data/opening_flow.json, data/phone_picker.json, opening.js, phone-picker.js with a deterministic manifestSha256', async () => {
    const out1 = await mkdtemp(path.join(tmpdir(), 'ghow-open1-'));
    const out2 = await mkdtemp(path.join(tmpdir(), 'ghow-open2-'));
    try {
      const generatedAt = '2026-12-27T00:00:00.000Z';
      const r1 = await buildGhowSite({ repoRoot: REPO_ROOT, outDir: out1, generatedAt });
      const r2 = await buildGhowSite({ repoRoot: REPO_ROOT, outDir: out2, generatedAt });

      for (const f of ['data/opening_flow.json', 'data/phone_picker.json', 'opening.js', 'phone-picker.js']) {
        expect(r1.files).toContain(f);
      }
      for (const f of ['data/opening_flow.json', 'data/phone_picker.json', 'opening.js', 'phone-picker.js']) {
        expect(r1.manifestSha256).toMatch(/^[a-f0-9]{64}$/);
        expect(r2.manifestSha256).toBe(r1.manifestSha256);
        break;
      }

      // Manifest checksums cover the new artifacts and match file bytes.
      const { createHash } = await import('node:crypto');
      for (const f of ['data/opening_flow.json', 'data/phone_picker.json', 'opening.js', 'phone-picker.js']) {
        const manifest = JSON.parse(
          await readFile(path.join(out1, 'api/v1/manifest.json'), 'utf8'),
        ) as { files: Record<string, { sha256: string }> };
        expect(manifest.files[f]?.sha256, `manifest entry for ${f}`).toMatch(/^[a-f0-9]{64}$/);
        const bytes = await readFile(path.join(out1, f));
        const sha = createHash('sha256').update(bytes).digest('hex');
        const manifest2 = JSON.parse(
          await readFile(path.join(out1, 'api/v1/manifest.json'), 'utf8'),
        ) as { files: Record<string, { sha256: string }> };
        expect(manifest2.files[f]?.sha256).toBe(sha);
      }

      // Shipped flow and shipped picker config are byte-identical to source-of-truth.
      const srcFlow = await readFile(FLOW_PATH, 'utf8');
      const distFlow = await readFile(path.join(out1, 'data/opening_flow.json'), 'utf8');
      expect(distFlow).toBe(srcFlow);
      const { project } = await validateGhowContent(REPO_ROOT);
      const expectedConfig = renderPhonePickerConfig(resolveMissionsFromProject(project));
      const distConfig = JSON.parse(await readFile(path.join(out1, 'data/phone_picker.json'), 'utf8'));
      expect(distConfig).toEqual(expectedConfig);
    } finally {
      await rm(out1, { recursive: true, force: true });
      await rm(out2, { recursive: true, force: true });
    }
  });

  it('index.html wires the opening flow above the mission list, first visit only, with the picker card above the list', async () => {
    const indexHtml = await readFile(INDEX_PATH, 'utf8');
    expect(indexHtml).toContain("from './opening.js'");
    expect(indexHtml).toContain("from './phone-picker.js'");
    expect(indexHtml).toContain("from './data/opening_flow.json'");
    expect(indexHtml).toContain("from './data/phone_picker.json'");

    const openingIdx = indexHtml.indexOf('id="opening"');
    const pickerIdx = indexHtml.indexOf('id="picker"');
    const missionsIdx = indexHtml.indexOf('id="missions"');
    expect(openingIdx).toBeGreaterThan(-1);
    expect(pickerIdx).toBeGreaterThan(-1);
    expect(openingIdx).toBeLessThan(missionsIdx);
    expect(pickerIdx).toBeLessThan(missionsIdx);

    // One-time discipline at the call site: the host consults dismissal state.
    expect(indexHtml).toContain('localStorage');
    // The picker card exposes the deterministic reshuffle.
    expect(indexHtml).toContain('picker.next()');
    // No audio promises, no "see who else is doing it" CTA.
    expect(indexHtml).not.toMatch(/listen to a 60|60-sec|who else is doing it/i);
  });
});
