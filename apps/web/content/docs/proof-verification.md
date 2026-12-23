---
title: Independent proof verification
group: Verification
order: 40
summary: Proof bundles, statuses, and what each proves.
---
A **proof bundle** (`clearing-proof-bundle/2`) packages the snapshot, solver result, certificate, plan, transaction hash, receipt and events.

| Status | Meaning |
|---|---|
| `MATHEMATICALLY_VERIFIED` | Bundle is internally consistent and the certificate checks; no chain evidence was verified |
| `EXECUTION_VERIFIED` | The above, plus the transaction, receipt and events were verified against Stellar evidence |
| `UNVERIFIED` | A check failed |
| `EVIDENCE_UNAVAILABLE` | Chain evidence could not be retrieved (for example, outside RPC retention) |

> **Warning:** An internally consistent bundle does **not** independently establish that anything executed on a blockchain. Only `EXECUTION_VERIFIED` does.

CLI: `verify-bundle <file>` exits 0 for `EXECUTION_VERIFIED`, 3 for `MATHEMATICALLY_VERIFIED`, 1 otherwise. With `--online`, a settlement older than about a week is looked up in Horizon's full history, because RPC servers forget it. Its events are checked against the fingerprint in the transaction result. This needs the version in the repository; the published `0.1.0-testnet.2` then stops at `MATHEMATICALLY_VERIFIED`. Flagship bundles for CLRUSD and Circle USDC are in [Downloads](/developers/downloads).

## Trusted contract identity

A bundle names its own contract, token and code hash, so those fields alone prove nothing about *which* contract ran. The strongest status, `EXECUTION_VERIFIED`, therefore requires an identity established outside the bundle: the bundle's (contract, token) pair must be one of the verifier's trust anchors (`KNOWN_DEPLOYMENTS` in `@clearing-stellar/soroban`, the deployments published by this project), the bundle must declare that anchor's code hash, and the deployed contract's code hash read from the public RPC must equal the anchor's. A self-consistent bundle for any other contract is capped at `MATHEMATICALLY_VERIFIED` with execution status `UNTRUSTED_CONTRACT`. To verify your own deployment, pass your own anchors as the last argument of `confirmExecutionOnline`.
