# Security

**Status: hackathon prototype on Stellar Testnet. Not audited. Mainnet is not supported and the code refuses to treat any other network as valid.** Do not use real funds.

## Reporting
Open a private security advisory on the GitHub repository (Security → Report a vulnerability). Please do not file public issues for undisclosed vulnerabilities. There is no bug bounty.

## What the system defends against, and how
| Threat | Mitigation | Where it is tested |
|---|---|---|
| Untrusted/buggy solver | Contract enforces feasibility itself; a separately written TypeScript verifier re-checks optimality certificates (flows, node potentials, Hoffman-cut infeasibility witnesses). Plans are only built from verified results. | `packages/verifier` (mutation tests on every certificate field, 1000 seeded networks), `packages/stellar` |
| Malicious participant / relayer / compromised UI | Every party with a non-zero position signs its own Soroban auth entry for the exact plan; the client and API verify the entry's call tree equals the plan (only that party's own token `transfer`s). The relayer is only a fee payer and cannot move funds. | `contracts/clearing` I12/I13/I28, `apps/api` forged-approval tests |
| Replay / duplicate batches / stale state | Batch ids, obligation and policy versions, ledger-expiring plans; contract rejects reused batches. | contract I07/I17/I18/I31/I39/I40 |
| Database or indexer claiming settlement | D1 never marks anything settled by itself. `CONFIRMED` requires a chain-receipt row written only by the reconciler after reading Soroban state and the transaction; DB triggers make `CONFIRMED` terminal and plans immutable. | `packages/db`, `apps/api` (forged evidence → `UNKNOWN`) |
| Double submission / lost response | Write-ahead `execution_attempts` (tx hash stored before send), Durable Object single-flight lock, idempotency keys; unknown outcomes are resolved by hash. | `apps/api` tests |
| Session theft / CSRF / cross-tenant access | SEP-53 wallet sign-in, single-use nonce, HttpOnly cookie, CSRF header, Origin check, rate limits, every query scoped by `org_id` (primary keys lead with it); other orgs get 404, not 403. | `apps/api`, `packages/db` |
| Secrets at rest | Stored auth entries are AES-256-GCM encrypted with AAD `org|proposal|address`. The app never holds user keys. | `apps/api` |

## Private mode
| Threat | Mitigation | Where it is tested |
|---|---|---|
| Bad proof, changed payment, replay, missing signature, expired round, wrong contract or network | The settlement contract verifies the proof, takes the payments only from the proven numbers, needs all three signatures and settles a round once | Ten attacks, each on Testnet and in `contracts/confidential-proof-gate/src/test.rs` |
| Somebody reads the amounts | Only commitments, encrypted openings and the payments leave the browser | `apps/web/qa/private-round-*.cjs` |
| A false statement about a remaining debt | The `debt-statement` contract reads the round and the commitment from the chain and hashes again with Poseidon. It refuses numbers outside the field, so two secret numbers cannot open one commitment | `contracts/debt-statement/src/test.rs` |
| A leaked link to one debt | It opens that one amount only. The secret part comes after `#`, so browsers do not send it to the website. The Testnet server that answers sees it | `apps/web/qa/private-round-judge.cjs` |
| A replaced proving key | The page compares its SHA-256 and refuses to prove | `private-round-errors.cjs` |

Every attack and what is untested: [EVIDENCE.md](EVIDENCE.md).

## What you still have to trust
- **The token's issuer.** It can freeze or take back the token. Clearing cannot prevent that.
- **Your wallet and browser.** Clearing shows the plan in plain words and checks what the wallet is asked to sign, but it does not control the wallet's own screen.
- **In Private mode, the coordinator** (sees every amount) **and the one person who made the demo keys** (could forge a proof).
- **One settlement is all or nothing. Several settlements are not.** A network that has to be split is never described as one settlement.

All limits: [LIMITS.md](LIMITS.md).
