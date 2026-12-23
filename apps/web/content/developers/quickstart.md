---
title: Quickstart
group: Introduction
order: 2
summary: Solve, verify and explore the frontier in five minutes.
---
## Install (Node.js 20+)

```bash
npm install @clearing-stellar/sdk@testnet @clearing-stellar/cli@testnet
npx clearing demo
```

> **Testnet:** These are experimental `0.1.0-testnet.1` releases for Stellar Testnet. They are not audited. `@clearing-stellar/sdk` re-exports the solver loader and verifier; the other packages (`schema`, `verifier`, `optimizer`, `soroban`, `baselines`) can be installed individually.

```javascript
import { readFileSync } from "node:fs";
import { loadBundledSolver, verifyResult } from "@clearing-stellar/sdk";
const snapshot = JSON.parse(readFileSync("flagship-snapshot.json", "utf8")); // see Downloads
const result = loadBundledSolver()(snapshot);        // 210 discharged, 20 cash (7-decimal units)
console.log(verifyResult(snapshot, result).verified); // true
```

## Public calls (no auth)

```bash
curl -s https://the-clearing-protocol.vercel.app/v1/health
curl -s https://the-clearing-protocol.vercel.app/v1/config
curl -s -X POST https://the-clearing-protocol.vercel.app/v1/solve \
  -H 'content-type: application/json' --data @flagship-snapshot.json
```

Pipe the result into `POST /v1/verify` with body `{ "snapshot": ..., "result": ... }`; see [`/v1/verify`](/developers/api/mathematics). Runnable scripts live in [Downloads](/developers/downloads):

```bash
node solve-and-verify.mjs   # solve + remote verify + local verify
node frontier.mjs           # cash/discharge frontier
python3 verify_certificate.py flagship-result.json
node wallet-login.mjs       # needs @stellar/stellar-sdk and a Testnet secret key
```

> **Security:** `wallet-login.mjs` reads a secret key you supply locally and signs only the login challenge. Use a throwaway Testnet key; never a real wallet.

## Authenticated calls

See [Authentication](/developers/authentication). After login you hold a cookie jar and a CSRF token; every mutation also needs an `Idempotency-Key`.
