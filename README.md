[![Clearing demo video: click to watch](docs/submission/media/thumbnail.png)](https://youtu.be/KAaVsUeYW-Y)

# Clearing

**Companies owe each other in circles. Clearing discharges as much of that debt as every party's own limits allow, and settles the cash that is left in one atomic Soroban transaction that every affected party signs.**

**Who it's for.** Groups of businesses that trade with each other repeatedly, such as suppliers, distributors and buyers in the same chain, or a platform whose members owe each other. Each keeps its own limits: how much cash it can spend, what reserve it must protect, and the least it must receive to take part.

**Why Stellar.** Every affected party signs the same plan through Soroban authorization. The settlement is one atomic transaction in Circle Testnet USDC, so either all of it happens or none of it does. The contract re-checks every party's limits on-chain (spend cap, receipt floor, period budget and the reserve against the live token balance), so a wrong or hostile plan cannot break a limit. Optimality is checked off-chain by the certificate, not by the contract.

Built for Stellar Hacks: Full Orbit. **Stellar Testnet only · not audited · no real funds.** Original-work and implementation timing disclosures: [`ORIGINALITY_AND_TIMELINE.md`](docs/submission/ORIGINALITY_AND_TIMELINE.md).

- Live app: https://clearing-web.vercel.app · Clearing contract (Circle Testnet USDC): `CBYTDWS4P7RJR73UTXCF23FZ5HESZIQ7HG655Z3RWJZ2ODQABTQGBTSW`
- Demo video: [YouTube](https://youtu.be/KAaVsUeYW-Y) · files, vertical cut, captions and voice-over script: [`docs/submission/media/`](docs/submission/media/)
- Fresh engineering footage: [`evidence/video/2026-12-19/`](evidence/video/2026-12-19/) shows the live demo, certificate tamper rejection, receipt, and Horizon-confirmed historical Testnet settlements.
- Every claim and how to check it: [`docs/EVIDENCE_INDEX.md`](docs/EVIDENCE_INDEX.md)

**Invoice intake:** the hosted Testnet app supports creditor-owned CSV imports with optional strict `YYYY-MM-DD` UTC due dates, whole-file validation, quoted references and resume after a failed row. In the recorded production journey, two independently controlled disposable Stellar Testnet Keypairs registered invoices; Soroban read-back preserved both due dates, the debtor accepted them, and the optimizer assigned the overdue invoice weight 4 versus 1 for the later invoice. A participant spend cap selected only the urgent invoice. Both browsers independently verified and authorized the proposal, and the contract atomically settled it. The same-batch receipt and transaction bundle pass the online CLI verifier: tx `980fb78ba333106e15342f0aa4822f0e981bcb65f9687b6abc4f780780cb1bca`, ledger 6343595. The run record, proof bundle and continuous video are listed in [`EVIDENCE_INDEX.md`](docs/EVIDENCE_INDEX.md). The QA signer is a test-only wallet-protocol adapter backed by in-memory Stellar Keypairs, not an installed wallet extension. This is Testnet engineering evidence, not customer use; the CSV adapter is a reference workflow, not an accounting-system integration.

**Measured result (synthetic benchmark):** held to the same limits, plain multilateral netting did worse than Clearing in 307 of 718 synthetic networks, tied in 411, and was never better. The metric is priority-weighted discharge, which Clearing maximizes, so it can tie but not lose; at equal outcome the cash moved is the same ([`benchmarks/RESULTS.md`](benchmarks/RESULTS.md)). Every optimal plan carries a certificate that anyone can check, and the contract re-enforces every limit on-chain.

**Public payment-flow reproduction (not invoice evidence):** on a pinned sample of 336 Circle USDC payments between 10 publicly labeled Stellar Mainnet institutions, Clearing's exact optimizer independently verified full discharge with 53,355,736.7304012 USDC net cash and 9 payment legs, versus 55,532,924.2431752 gross and 13 bilateral legs. This reproduces the public dataset's unconstrained batch-netting arithmetic. It does not show that these payments were mutually enforceable invoices, that participants consented, or that capital or fees would fall. Reproduce using [`scripts/mainnet-day-comparison.ts`](scripts/mainnet-day-comparison.ts); assumptions and source hash are in [`benchmarks/mainnet-day-comparison.json`](benchmarks/mainnet-day-comparison.json).

The mathematics is established (multilateral set-off solved as a min-cost circulation). Clearing implements it exactly, certifies each result, and enforces it on Stellar.

## Judge path (3 minutes)

Uses only the live site and public Stellar Testnet. No wallet needed.

1. **Change a limit, watch the plan recompute.** Open https://clearing-web.vercel.app/demo. The scenario is A owes B 100, B owes C 80, C owes A 60; A may spend at most 20; B and C must each receive at least 10. The plan shows **240 owed, 210 discharged, 20 cash, 30 open**, marked "optimal for the selected invoices · certificate independently verified". Set A's *spend cap* to 10: no plan can meet every limit, and the page says so with a verified infeasibility certificate. Set it to 40: all 240 clears with 40 cash. Set it back to 20.
2. **Tamper with a certificate.** Open https://clearing-web.vercel.app/lab → *Certificate checker* → *Load a sample* → *Verify certificate* (verified). Press *Tamper with the result (+1 discharged)* → *Verify certificate*: the independent checker shows **rejected**.
3. **Verify one complete settlement.** Open https://clearing-web.vercel.app/proof/latest to see the flagship Testnet settlement. Its published snapshot, optimality certificate, three genuine wallet approvals, receipt, and transaction evidence all identify the same batch. Re-check the transaction on the public Testnet RPC from that page, or verify the complete bundle independently from the repository:
   ```bash
   npx @clearing-stellar/cli@0.1.0-testnet.2 verify-bundle evidence/testnet/prod-final-flagship-bundle.json --online
   ```
4. **A refusal and its recovery.** A plan whose authorization window had passed was refused by the production API with `PLAN_EXPIRED` (HTTP 410), recorded in [`evidence/testnet/prod-final-edge-cases.json`](evidence/testnet/prod-final-edge-cases.json). A replacement plan was then built, approved by all three parties and settled in transaction `392654b7b71c83db383811e76f8eddd62747fb73782f87fc1751a959972433ff` (https://stellar.expert/explorer/testnet/tx/392654b7b71c83db383811e76f8eddd62747fb73782f87fc1751a959972433ff).

## Private mode: three companies, hidden amounts

Clearing has two modes. **Standard** is described above: amounts are public, for up to 16 companies and 27 debts. **Private** is for exactly three companies in a circle. The public never sees the amounts. The coordinator, whose browser makes the proof, sees all of them.

| Debt | Owed | Cleared | Still open |
| --- | --- | --- | --- |
| A owes B | 100 | 80 | 20 |
| B owes C | 80 | 70 | 10 |
| C owes A | 60 | 60 | 0 |
| **Total** | **240** | **210** | **30** |

A pays at most 20. B and C must each receive at least 10. So A pays B 10 and C 10, and those two payments are all the public sees. In a circle of three they also show the differences between the cleared amounts.

The private contracts run on Stellar Testnet with demonstration keys and are not audited. What is proven and what is not: [`EVIDENCE.md`](EVIDENCE.md).

## Run locally

Prerequisites for the demo: Node 22 and pnpm 10. The solver WASM is committed, so the demo needs no Rust toolchain.

```bash
git clone https://github.com/ometere123/clearing-protocol && cd clearing-protocol
pnpm install && pnpm demo        # builds and serves the app on http://localhost:3000 (open /demo and /lab)
```

For the full build and test suite you also need Rust (stable) with the `wasm32-unknown-unknown` and `wasm32v1-none` targets, and `stellar-cli` 30.0.1 for contract builds:

```bash
rustup target add wasm32-unknown-unknown wasm32v1-none
cargo install --locked stellar-cli --version 30.0.1
cargo build --release -p clearing-optimizer        # native solver used by tests and benchmarks
cargo test --workspace --profile ci && pnpm typecheck && pnpm test && pnpm docs:check
bash scripts/build-solver-wasm.sh                  # rebuilds the WASM; must match packages/optimizer/clearing_optimizer.wasm.sha256
```

API with a local D1 database: `cd apps/api && npx wrangler d1 migrations apply DB --local && npx wrangler dev --test-scheduled`. Verify a proof bundle with the published CLI: `npx @clearing-stellar/cli@0.1.0-testnet.2 verify-bundle evidence/testnet/prod-final-flagship-bundle.json --online`.

## What is not done

- **No market validation and no customer evidence.** No interviews have been conducted and no external beta results exist yet. Benchmarks are synthetic.
- Not audited. Testnet only. Wallet support: Varial (formerly Freighter) only.
- Optimality is guaranteed only with at most 8 indivisible obligations; otherwise results are labelled `FEASIBLE_ONLY`/`UNKNOWN` and are never executable.
- Ledger-entry archival and restoration are not demonstrated.
- Full status: [`docs/ACCEPTANCE_MATRIX.md`](docs/ACCEPTANCE_MATRIX.md). Security invariants: [`docs/SECURITY_MATRIX_STATUS.md`](docs/SECURITY_MATRIX_STATUS.md).

## Architecture

```
Browser (Next.js, WASM solver + TS verifier)  ──/v1──▶  Cloudflare Worker (Hono)
                                                          │  D1: proposals, approvals (AES-GCM), idempotency, audit, projections
                                                          │  Durable Object: single-flight execute lock
                                                          │  Cron: event indexer + reconciler (only path to CONFIRMED)
                                                          ▼
                                       Soroban RPC ◀── Clearing contract (authoritative) + Circle Testnet USDC SAC
```

Soroban is authoritative; D1 is a cache and workflow store and can never mark a settlement confirmed. Details: [`docs/spec/`](docs/spec/), [`docs/adr/0001-cloudflare-d1.md`](docs/adr/0001-cloudflare-d1.md).

Repository map: `crates/optimizer` solver · `crates/reference` brute-force oracle · `contracts/clearing` Soroban contract · `packages/{schema,verifier,stellar,db,sdk,cli,baselines,fixtures}` · `apps/api` Worker · `apps/web` app, docs and developer portal · `scripts/` integration, e2e, benchmark, guards, `scripts/video` demo video · `evidence/` raw run logs · `benchmarks/` generated results.

Documentation portals: product docs at `/docs`, developer reference at `/developers` (content in `apps/web/content`). API, contract, SDK and CLI references are generated (`pnpm docs:gen`) and gated by `pnpm docs:check`.

## Submission and licence

Submission text: [`docs/submission/SUBMISSION_PACKAGE.md`](docs/submission/SUBMISSION_PACKAGE.md). MIT licence (`LICENSE`); dependencies in `THIRD_PARTY_NOTICES.md` and [`docs/ACKNOWLEDGEMENTS.md`](docs/ACKNOWLEDGEMENTS.md).
