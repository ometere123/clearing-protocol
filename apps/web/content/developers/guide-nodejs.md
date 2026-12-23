---
title: Node.js integration guide
group: Guides
order: 21
summary: Install the SDK, solve and verify locally, call the API, and run the CLI. Node 20, 22 and 24 are the targeted runtimes.
---
## Install

```bash
npm install @clearing-stellar/sdk@0.1.0-testnet.1
```

The seven published packages are `schema`, `verifier`, `optimizer`, `soroban`, `sdk`, `cli` and `baselines`, all under `@clearing-stellar`, version `0.1.0-testnet.1` (dist-tag `testnet`; install with `@testnet` or the explicit version, because `latest` still points at `0.1.0-testnet.0`). Testnet only; not audited.

## Solve and verify without an account

```js
import { readFileSync } from "node:fs";
import { ClearingClient, parseSnapshot, verifyResult } from "@clearing-stellar/sdk";

const client = new ClearingClient({ baseUrl: "https://clearing-api.delealufejoel.workers.dev" });
const snapshot = parseSnapshot(JSON.parse(readFileSync("flagship-snapshot.json", "utf8")));
const { result, verdict } = await client.solve(snapshot);
console.log(verdict.verified, result.D, result.W);
```

`verifyResult` is the independent TypeScript verifier and can re-check the result locally; it shares no code with the Rust solver.

## Verify a proof bundle

```bash
npx @clearing-stellar/cli@0.1.0-testnet.2 verify-bundle bundle.json
```

Exit code 0 is `EXECUTION_VERIFIED`, 3 is `MATHEMATICALLY_VERIFIED` only, anything else is a failure.

## Authenticated calls from a server

Sign the SEP-53 challenge with a throwaway Testnet key (see [wallet-login.mjs](https://github.com/ometere123/clearing-protocol/blob/8c2a17827a650aaa351636e4d7b0ffcf5ecfd1d5/examples/wallet-login.mjs)), keep the `set-cookie` value, and construct the client with the cookie and CSRF token:

```js
const authed = new ClearingClient({ baseUrl, cookie, csrfToken });
```

Mutating SDK methods take an idempotency key. Create a new one per logical operation and reuse it only when retrying. Server-side calls must send the cookie; the Origin check applies to browsers, not to your server.

## Runtime support

Verified by the manual `runtimes` workflow against the published `0.1.0-testnet.1` packages: a clean registry install, the external acceptance script, `npx clearing demo` and a CommonJS `require` check passed on Node 20, 22 and 24 on both Ubuntu and Windows (6 of 6 jobs). The packages were published with npm provenance. Other runtimes are untested. The packages ship ESM and CommonJS entry points with type declarations, and the optimizer ships its WASM.
