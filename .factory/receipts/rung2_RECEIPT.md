# RECEIPT — rung2: Phone-Reachable Web Shell

- Landed commit: 2dc4f41 (GREEN work); RED+claim leg: e3a10ad
- Gate: `npm test` → exit 0, 9 tests (6 rung1 core + 3 new server tests); `npx tsc -p tsconfig.json` → exit 0
- All commands below run verbatim from the repository root (no fence executed outside it).

## What PASS proves

The three vitest server tests fail without `src/server.ts` (RED, shown before GREEN was
trusted) and pass with it: `startServer(0)` binds `0.0.0.0`, `GET /` returns 200
`text/html` containing "Game to Help Our World", `GET /api/total` returns 200 JSON with a
finite numeric `total`, and `GET /api/nope` returns 404. A separate live check (outside
vitest, `node src/server.ts`) proved the real runtime path: exact start log line
`listening on port 7777`, `{"total":11}` served on both 127.0.0.1:7777 and the hotspot
address 10.42.0.1:7777, 404 on an unknown route, and the shell page title in the HTML.
The core module (`src/core/points.ts`) is untouched by this rung; the server reads the
total only (two-ledger law) and imports only node builtins at runtime.

## Commands and outputs (paired in the same fence)

stage-1 RED (server.ts absent):
```bash
npm test
# ...
#  FAIL  src/server.test.ts > web shell server
# Failed to resolve import "./server" from "src/server.test.ts". Does the file exist?
#       3| import { startServer } from './server';
#        | ^
#  Test Files  1 failed | 1 passed (2)
#       Tests  6 passed (6)
# (gate exit 1 — RED confirmed)
```

stage-2 GREEN (after src/server.ts):
```bash
npm test
#  Test Files  2 passed (2)
#       Tests  9 passed (9)
# TEST_EXIT=0
npx tsc -p tsconfig.json
# (no output)
# TSC_EXIT=0
```

Manual live check (script under the Hermes scratch dir, cwd = repo root):
```bash
bash /home/jericho/.hermes/cache/scratch/rung2_livecheck.sh
# --- start log:
# listening on port 7777
# --- 127.0.0.1:
# {"total":11}
# --- 10.42.0.1:
# {"total":11}
# --- 404 leg:
# 404
# --- shell page title:
# <title>Game to Help Our World</title>
# server stopped
```

## What this does NOT prove (proof-limiting section — required)

- No phone was actually used. 10.42.0.1:7777 was curled from the laptop itself; the
  hotspot firewall/NAT behavior toward a real handset is unmeasured until a phone opens
  the URL. The `ip -4 addr show` grep for 10.42.0.1 printed nothing in this session —
  the hotspot interface may have been down when the live check ran; the address
  nonetheless answered on that IP, so re-measure at phone-check time.
- The ledger is seeded in-memory with two fixed entries (total 11); it does not persist,
  and nothing on the page writes points yet — the tap buttons are inert.
- No load, concurrency, or security testing: any device on the subnet can read the total.
- `npm test` proves the vitest environment; it does not prove Node's native TS stripping
  handles every future syntax pattern (it needed an explicit `.ts` import extension —
  vitest resolves extensionless, node does not; see ASK note in queue_state).
- Package install: additive devDependency `@types/node@^26.6.12` was installed under
  rule [6] (measured wall: TS 7.0.2 errors "Cannot find name 'node:http'" / "'process'"
  without it). No existing pin was changed. tsc is a dev-time gate only; runtime deps
  remain zero.
