# Security matrix status (against [the original test matrix](https://github.com/ometere123/clearing-protocol/blob/3fd2a7746c87a9551add89d90ced9a67a18b8845/docs/archive/spec/06_SECURITY_TEST_MATRIX.md))

Honest status per invariant. **Covered** = an automated test in this repository asserts the expected result and passes. **Partial** = the property is enforced and some of it is tested; the gap is stated. **Not implemented** = no test, no claim. Test names point at the code, so a reader can check.

Contract tests = `contracts/clearing/src/test/*.rs` (30 tests, run with the Soroban test environment and a real Stellar Asset Contract; auth in logic tests is explicit per-address, not blanket mock-all except where a test says so). API tests = `apps/api/test/api.test.ts`, D1 tests = `apps/api/test/db.test.ts`, verifier tests = `packages/verifier/test`.

| ID | Status | Evidence |
|---|---|---|
| I01 | Covered | `i01_register_requires_creditor_auth` |
| I02 | Covered | `i02_duplicate_reference_rejected_and_state_unchanged` |
| I03 | Covered | `i03_invalid_amounts_and_self_obligation` |
| I04 | Covered | `i04_only_the_debtor_accepts_or_rejects` |
| I05 | Covered | `i05_cancellation_consent_and_dispute_flow` |
| I06 | Covered | `i06_settle_rejects_non_accepted_states` |
| I07 | Covered | `i07_i40_stale_obligation_or_policy_version` |
| I08 | Covered | `i08_duplicate_or_shuffled_entries_rejected` |
| I09 | Covered | `i09_amount_bounds_and_indivisible` |
| I10 | Covered | `i10_wrong_token_and_wrong_contract_context` |
| I11 | Covered | `i11_incorrect_net_and_fake_transfer_route` |
| I12 | Covered | `i12_i13_i28_missing_or_wrong_authorization_fails` |
| I13 | Covered (contract + client) | same contract test; client-side refusal of tampered call trees is `Chain.assertEntryMatchesPlan` (used by API approval verification; "rejects forged approvals" API test). Wallet-UI refusal is not independently tested. |
| I14–I16 | Covered | `i14_i15_i16_policy_limits_enforced_live` |
| I17 | Covered | `i17_revoked_expired_policy_and_plan` |
| I18 | Covered | `i18_duplicate_batch_and_replay`; localnet integration also confirms a replayed plan is rejected |
| I19 | Covered | `i19_insufficient_funds_atomic_failure` (insufficient funds). Trustline/issuer-restriction failure on a real asset with auth-required flags is **not** separately tested. |
| I20 | Covered | `i20_mid_batch_token_failure_rolls_everything_back` |
| I21 | Covered | `partial_settlement_then_second_batch_conserves_residuals` |
| I22 | Covered | `zero_cash_cycle_needs_all_signatures_and_moves_nothing` |
| I23 | Covered | `non_circular_path_exact_net_payment` |
| I24 | Covered | `reserve_restoration_allows_below_reserve_receiver` |
| I25 | Covered (Testnet scope) | Rust/TS canonical-encoding parity on 12 fixtures; shuffle invariance; `apps/api/test/hardening.test.ts` sends malformed bodies (invalid JSON, null, arrays, wrong types, oversized) and non-canonical decimals (`01`, `-5`, `1e3`, `1.5`, empty, hex, non-ASCII digits) to `/v1/solve`, `/v1/verify`, `/v1/frontier`, and bad identifiers to history lookups: always a structured 4xx; proof-bundle shape validation (`packages/stellar/test/bundle-adversarial.test.ts`, 22 malformed-evidence cases). Not a fuzzer. |
| I26 | Covered (bounds + measured) | `i26_oversized_batches_rejected_cleanly`; Testnet resource measurements for 3/6/12-party rings and the budget scenario in `docs/EVIDENCE.md` (R12: 32.1 M instructions, 37 RO / 28 RW footprint entries, 58.9 kB envelope, one transaction). Limits are stated only for measured sizes; larger batches are not claimed. |
| I27 | **Partial** | Entry lifetimes are measured: `scripts/ttl-report.ts` and `evidence/testnet/ttl-report.json` (2026-12-14: both contract instances and the shared code entry live ~59.5 days, until ledger ≈7.28M). Extension is permissionless (`keep_alive`, tested). **An actual archival followed by restoration has not been exercised** (it needs the TTL to lapse). Procedure if it ever lapses: `stellar contract restore` for the instance and code entries, then `keep_alive`; D1 projections can be rebuilt from events (tested), but historical events beyond RPC retention cannot (see I33 gap flagging). Never claim permanent retention. |
| I28 | Covered | same test as I12 (admin/relayer cannot move user funds: there is no admin; relayer only pays fees) |
| I29 | Covered | contract v2 scoped delegation (`grant_delegate`/`revoke_delegate`, scopes register/accept/dispute; settle/pay_direct/policy/cancel stay owner-only) with `delegation_scope_expiry_revocation_and_spending_separation` and `delegation_real_auth_only_the_delegate_signs`; smart-account participant (`contracts/smart-account`, Testnet S16) and delegated accountant (Testnet S14). No web UI for delegation yet.; the contract-account demo limits each `transfer` call, not an aggregate, and is not a production firewall |
| I30 | Covered | token conservation asserted in `golden_cycle_with_receipt_floors_settles_exactly` and the I26/I30 block of `adversarial.rs`; per-party net worth in localnet integration post-state check |
| I31 | Covered | `i31_concurrent_proposals_one_wins` |
| I32 | Covered (API) | "execute is idempotent and single-flight", "unreachable network after write-ahead leaves SUBMISSION_UNKNOWN, resolved by hash" |
| I33 | Covered (Testnet scope) | indexer idempotency and gap flagging; `hardening.test.ts`: events delivered newest-first and replayed again converge on on-chain state and never lower a version; bounded event pages resume from the durable cursor; queued projections survive interruption and drain 10 at a time; reconciliation round-robins past a missing on-chain row. |
| I34 | Covered | forged on-chain evidence → proposal `UNKNOWN` (API test); `bundle-adversarial.test.ts` alters every receipt field (batch, snapshot, certificate, transfers, gross, cash, ledger), every evidence field (hash, status, result/envelope XDR, ledger) and every plan field: each is `UNVERIFIED`. |
| I35 | Covered | `packages/verifier` mutation tests on flows, potentials, claimed totals, objective constants, snapshot hash, branch structure |
| I36 | Covered | verifier infeasibility-witness tests; solver returns `INFEASIBLE` with witness, `FEASIBLE_ONLY`/`UNKNOWN` instead of a fake optimum; no auto-relaxation |
| I37 | Covered | SEP-53 login/replay, CSRF/origin, cross-org 404 tests |
| I38 | Covered (Testnet scope) | `hardening.test.ts`: the 31st sign-in challenge in a minute is `RATE_LIMITED` with a retry hint, limits are per client and per endpoint, and the counter resets in the next window. Hosted demo has no sponsor key by default; no faucet endpoint exists. Limits are per `cf-connecting-ip`; no distributed-abuse protection beyond Cloudflare's own edge. Secret-leakage scanning is a CI grep plus the public-release scan, not a proof. |
| I39 | Covered | `i39_direct_payment_updates_residual_and_invalidates_batch` |
| I40 | Covered | `i07_i40_stale_obligation_or_policy_version` |
| I41 | Covered | D1 "org B can never read or mutate org A's rows"; API tenant-isolation test |
| I42 | Covered where enforced; rest Partial | every org-scoped primary key leads with `org_id`; `hardening.test.ts` proves a proposal cannot reference another organisation's snapshot and an approval or execution attempt cannot reference another organisation's proposal (D1 FOREIGN KEY errors), that a CONFIRMED proposal needs chain evidence and a plan is immutable (triggers). Other cross-table references (e.g. network membership, entities) are validated in application code and covered by the access-control API tests, not by foreign keys. |
| I43 | Covered | "round-trips i128 max through D1 TEXT exactly", "rejects non-canonical and out-of-range money" |
| I44 | Covered | `scripts/check-no-legacy-db.sh` (also run in CI) fails if SQL `SUM/AVG/CAST` is used on money in `packages/db` or `apps/api` |
| I45 | Covered | "one of two concurrent transitions wins… rolls back", "rolls back follow-up writes when the guarded write touched zero rows" |
| I46 | Covered | D1 and API idempotency-protocol tests |
| I47 | Covered | "raw SQL cannot set CONFIRMED without evidence", "confirmProposal refuses without a matching chain receipt", forged-evidence API test |
| I48 | Covered | duplicates, gap flag, RPC-down health in API tests; cursor paging, checkpoint resume and retention-window refusal verified against **real Testnet events** (`evidence/testnet/event-cursor-check.json`, `scripts/verify-event-cursor.ts`) |
| I49 | Covered | `hardening.test.ts`: of 12 simultaneous claimants exactly one runs (max concurrency 1); an expired lease is taken over and a live one is not; the lease is released when work throws. Production indexing/resolution now has a 120-second D1 lease and bounded input; reconcile has a separate 180-second lease. |
| I50 | Partial | 20 parallel executes → one submission (fake chain); write-ahead attempt record plus hash reconciliation recovers a transaction that landed while the Worker/Durable Object was interrupted (API tests `resolveInFlight`, adoption of externally submitted settlements). `ProposalCoordinator` stores no durable financial or in-memory workflow state; D1 and chain are authoritative. Actual Durable Object eviction/restart is not simulated in the local Workers test runtime and remains unverified on the deployed Worker. |
| I51 | Covered | `apps/api/test/api.test.ts` wipes every chain projection table and cursor and rebuilds obligations, policies and receipts from the event log plus chain reads (fake chain); the real-chain indexer was exercised by the Testnet API E2E |
| I52 | Assessed, intentionally not implemented | Registration is one wallet-signed transaction per obligation, so the supported bulk path is the CSV import with sequential signing, resumable after an interruption (genuine-extension test, no duplicates). Supported operating bound: tens of rows per import; a transaction-batching registration entrypoint would need a contract change and is out of scope for the deployed contracts. |

## Aggregate counts (from the latest local run; see CI for the authoritative run on the final commit)
Run the steps under "How to run" in the [README](../../README.md#how-to-run).

**Trusted contract identity (added after audit 4):** `confirmExecutionOnline` takes trust anchors (default `KNOWN_DEPLOYMENTS`); an unknown (contract, token) pair, a missing or different declared code hash, or a deployed code hash different from the anchor's cannot reach `EXECUTION_VERIFIED`. Tested in `packages/stellar/test/bundle.test.ts` (unit, local and CI).
