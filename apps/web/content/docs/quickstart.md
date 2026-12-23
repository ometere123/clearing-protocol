---
title: Quickstart
group: Getting started
order: 2
summary: Solve the flagship scenario, verify its certificate, and inspect the on-chain evidence.
---
## 1. Solve and verify without an account

The solver and verifier are public, stateless endpoints. Nothing is stored.

```bash
curl -s https://the-clearing-protocol.vercel.app/v1/solve \
  -H 'content-type: application/json' \
  --data @examples/flagship-snapshot.json | head -c 600
```

Download the snapshot from [Downloads](/developers/downloads) or run the ready-made script:

```bash
node examples/solve-and-verify.mjs
```

It posts the flagship snapshot to `/v1/solve`, posts the result to `/v1/verify`, and also verifies it locally with the TypeScript verifier. Expected outcome: **210** discharged, **20** cash, **30** outstanding, verification `ok: true`.

## 2. Explore the cash/discharge trade-off

```bash
node examples/frontier.mjs
```

The [Clearing Frontier](/docs/frontier) sweeps a cash cap and reports the best achievable discharge at each point. In the flagship snapshot caps of 0 and 1e8 are infeasible; 2e8 and 4e8 are optimal.

## 3. Verify a proof bundle offline

```bash
pnpm exec tsx packages/cli/src/main.ts verify-bundle evidence/testnet/bundle-flagship-clrusd.json
```

Exit code `0` means `EXECUTION_VERIFIED`, `3` means `MATHEMATICALLY_VERIFIED` only, `1` anything else. See [Independent proof verification](/docs/proof-verification).

## 4. Try the web app

To see it without a wallet, try [Standard](/demo) or a [private round](/private). The [Lab](/lab) runs a live Standard settlement on Testnet; the organization app (`/app`) requires a Stellar wallet. Everything signs on your device; the relayer never holds participant authority.
