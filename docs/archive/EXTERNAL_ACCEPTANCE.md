# External developer acceptance

## Live-service rerun with packed repository artifacts (2026-12-19)

Installed the locally packed 0.1.0-testnet.1 SDK and CLI archives in a clean temporary project with npm overrides, then reran acceptance.mjs through the hosted API and Stellar Testnet RPC. All seven checks passed: solver, independent verifier, tamper rejection, Frontier response, existing receipt and transaction reads, and online proof-bundle execution verification. This was read-only; no transaction was submitted. The archives came from the repository, not the npm registry, so this does not replace the registry run below.

Transcript: [2026-12-19 live-service acceptance](../../evidence/external-acceptance/2026-12-19-live-services-local-tarballs.txt).

## Registry run (2026-12-14) — packages installed from npm

A fresh directory outside the repository, no `.npmrc`, no workspace links, no overrides: `npm install @clearing-stellar/sdk@testnet @clearing-stellar/cli@testnet`, then `npm test` (`external-acceptance/acceptance.mjs`). Node 22, API release `795dc0b`.

Also checked from the registry-installed packages: CommonJS `require` of sdk, baselines and `optimizer/node`; bundled WASM sha256 prefix `6bdc4bc69683`; `clearing demo` (11 reference cases, all verified); `clearing verify-bundle` offline exits 3 (`MATHEMATICALLY_VERIFIED`); `npm audit signatures` reports verified attestations; license MIT.

```text

> test
> node acceptance.mjs


[1] load snapshot

[2] run the optimizer (bundled WASM)
  ok   status=OPTIMAL discharged=2100000000 cash=200000000 (7-decimal units: 210 / 20)

[3] independently verify the certificate
  ok   certificate verifies
  ok   tampered result is rejected

[4] alternative constraints: Clearing Frontier on the flagship snapshot
  ok   POST /v1/frontier -> 200 (party GAHA6OIP…)

[5] read an existing Testnet settlement receipt (first batch_settled event of the configured contract)
  ok   found a batch_settled event
  ok   GET /v1/receipts/1f1625276743…

[6] inspect the transaction evidence
  ok   GET /v1/transactions/485ab5575c95…

[7] CLI: verify the flagship proof bundle (its own evidence deployment) against Stellar Testnet RPC
  ok   EXECUTION_VERIFIED

ALL CHECKS PASSED
```

Not yet verified: browser use of the packages from the registry (the web app uses the same code in-repo), Windows, Node 20 and 24.

---

## Earlier tarball rehearsal (before publication)

### Rehearsal transcript

> **Not a registry verification.** The packages are not on npm yet. This run installed locally packed tarballs (`pnpm pack`) into a scratch project outside the repository, using npm `overrides` to resolve the `@clearing/*` dependencies. It proves the packaged artifacts (ESM/CJS, type declarations, bundled WASM, CLI binary) work in a clean project; it does **not** satisfy the requirement to install from the registry. Re-run `external-acceptance` after publishing.

Date: 2026-12-14 · Node 22 · API: https://clearing-web.vercel.app (release 795dc0b)

```text

> test
> node acceptance.mjs


[1] load snapshot

[2] run the optimizer (bundled WASM)
  ok   status=OPTIMAL discharged=2100000000 cash=200000000 (7-decimal units: 210 / 20)

[3] independently verify the certificate
  ok   certificate verifies
  ok   tampered result is rejected

[4] alternative constraints: Clearing Frontier on the flagship snapshot
  ok   POST /v1/frontier -> 200 (party GAHA6OIP…)

[5] read an existing Testnet settlement receipt (first batch_settled event of the configured contract)
  ok   found a batch_settled event
  ok   GET /v1/receipts/1f1625276743…

[6] inspect the transaction evidence
  ok   GET /v1/transactions/485ab5575c95…

[7] CLI: verify the flagship proof bundle (its own evidence deployment) against Stellar Testnet RPC
  ok   EXECUTION_VERIFIED

ALL CHECKS PASSED
```

## Findings from this rehearsal (fixed)

- The CLI's documented `verify-bundle --online` flag was rejected by the argument parser; fixed and verified (`EXECUTION_VERIFIED` against Testnet RPC).
- The `clearing` binary printed nothing when invoked through the npm `.bin` symlink (entry check compared a symlink path); fixed with `realpath`.
- The published CLI had a duplicate shebang; removed.

## Caveats

- The flagship proof bundle comes from its own evidence deployment, not the contract the hosted API reads (`/v1/config`). The receipt/transaction steps therefore read a different, genuine settled batch from the configured contract; the flagship bundle is verified through the CLI against Stellar RPC.
- Online verification works only while the transaction is inside Stellar RPC retention (about 7 days); afterwards the status is `EVIDENCE_UNAVAILABLE` unless an archived transaction is supplied.
