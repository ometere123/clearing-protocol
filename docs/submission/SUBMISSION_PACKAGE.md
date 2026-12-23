# Clearing — submission package (Stellar Hacks: Full Orbit)

This file is the single source for submission text. **Nothing has been submitted to DoraHacks**; submission needs the owner's explicit authorization and a check of the official form. Stellar Testnet only · not audited · no real funds.

## Fields (ready to paste; check names against the live form)

| Field | Content |
|---|---|
| Project name | Clearing |
| Tagline (≤ 200 characters) | Companies owe each other in circles. Clearing discharges as much as every party's limits allow and settles the rest in one atomic Soroban transaction. |
| Short description | Three companies owe each other 240 USDC and each has its own cash limits. Clearing discharges 210 of it with 20 USDC of cash, keeps every limit, leaves 30 open on purpose, and proves both the optimality and the on-chain execution. Stellar Testnet only. |
| Track / category | Payments and settlement infrastructure (confirm against the official form) |
| How it uses Stellar / Soroban | A Soroban contract holds obligations and per-party policies and settles a certified plan atomically, with one authorization entry per affected party; the settlement asset is Circle-issued Testnet USDC through its Stellar Asset Contract. |
| What's next | Pilot with a willing real network, legal and compliance review, independent audit; mainnet only after those. |
| Repository | https://github.com/ometere123/clearing-protocol (public, MIT) |
| Live app | https://clearing-web.vercel.app (judge path in the README) |
| Developer portal | https://clearing-web.vercel.app/developers |
| Demo video | https://youtu.be/KAaVsUeYW-Y ; file `docs/submission/media/clearing-demo.mp4` (1:34, with voice-over); vertical cut `clearing-demo-vertical.mp4` (0:54); captions `clearing-demo.srt`; thumbnail `thumbnail.png`; script `VO_SCRIPT.md` |
| Contract | Clearing `CBYTDWS4P7RJR73UTXCF23FZ5HESZIQ7HG655Z3RWJZ2ODQABTQGBTSW`; Circle Testnet USDC SAC `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA` |
| Flagship transaction | `4c6113a7c337370a59e0c4fd586cafdaaf9eaca05a857110b16909a49b719abb` (ledger 6261378; complete bundle independently verified online) |
| Packages | `@clearing-stellar/{schema,verifier,optimizer,soroban,sdk,cli,baselines}@0.1.0-testnet.1` (npm, with provenance) |
| Honest limits | Testnet only; not audited; one wallet (Varial); no customers, interviews or external beta results; benchmarks are synthetic |

## Current judge demonstration

The hosted production Testnet app includes optional UTC due-date import in the creditor-owned CSV workflow. The recorded Testnet journey checks invalid dates and duplicate references, stops on a wallet-protocol refusal, restores the draft after reload and resumes without re-registering a completed row. It then reads due timestamps directly from Soroban, accepts invoices as the debtor, verifies overdue and later deadlines receive weights 4 and 1, constrains the plan by a participant's on-chain cash cap, independently verifies the proposal in both participants' browsers, collects both wallet authorizations and checks the atomic settlement receipt and proof bundle for the same batch. The two wallet signers are disposable in-memory Stellar Keypairs behind a test-only wallet protocol adapter; this does not claim an installed-wallet extension test. Evidence is in `evidence/testnet/due-invoice-import-*` and the continuous recordings in `evidence/video/2026-12-20/`. It is Testnet engineering evidence only, not a customer transaction or accounting-system integration.

The latest run (2026-12-20 04:37–04:40 UTC) settled batch `87f6ca1a76e6ef280b16f3216614cdae6fc9bd64e62b99014f1a8150ecf5b775` in tx `980fb78ba333106e15342f0aa4822f0e981bcb65f9687b6abc4f780780cb1bca` at ledger 6343595. The bundle binds snapshot `79cb75162b29d53e3106b933d28d9cc6960bf5ef3d8d258020ab88c3e27d880e`, certificate and receipt to the same batch; online CLI verification returned `EXECUTION_VERIFIED` (14/14 mathematical checks and 24/24 on-chain checks). The solver result is 20 USDC discharged at priority weight 4, 20 USDC cash moved, with the later weight-1 invoice left open under a 20 USDC debtor cap. Exact records and video checksums are in `docs/EVIDENCE_INDEX.md`.

The latest run (2026-12-20 04:37–04:40 UTC) settled batch `87f6ca1a76e6ef280b16f3216614cdae6fc9bd64e62b99014f1a8150ecf5b775` in tx `980fb78ba333106e15342f0aa4822f0e981bcb65f9687b6abc4f780780cb1bca` at ledger 6343595. The bundle binds snapshot `79cb75162b29d53e3106b933d28d9cc6960bf5ef3d8d258020ab88c3e27d880e`, certificate and receipt to that same batch; online CLI verification returned `EXECUTION_VERIFIED` (14/14 mathematical checks and 24/24 on-chain checks). The solver result is 20 USDC discharged at priority weight 4, 20 USDC cash moved, with the later weight-1 invoice left open under a 20 USDC debtor cap. Exact records and video checksums are in `docs/EVIDENCE_INDEX.md`.

Fresh public `/demo`, certificate-verifier, receipt and Testnet-explorer recordings are indexed in `evidence/video/2026-12-19/`. The earlier production transactions shown there are historical and independently checked by Horizon. A separate 2026-12-19 integration run used throwaway Testnet accounts, a disposable contract and a test asset; its successful settlement is independently confirmed at ledger 6339009 and recorded in `evidence/testnet/integration-1797718704433.json`. It is integration evidence, not customer use or the hosted USDC flagship. No transaction was submitted while recording video.

## The problem
Businesses owe each other across webs of invoices, but each can only spend a limited amount of cash. Paying invoice by invoice ties up liquidity that circular and chained debts would cancel. Plain netting assumes everyone accepts full netting and ignores individual spend caps, protected reserves and receipt floors; when a limit binds, the plan either fails or overrides the limit.

## What Clearing does
Clearing implements an established method, multilateral set-off solved as an exact min-cost circulation, and adds what a shared settlement needs: per-party spend caps, reserves and receipt floors solved exactly; an optimality certificate that an independently written checker verifies; a verified witness when no plan can meet every limit; and a Soroban contract that re-enforces every limit and settles atomically only after each affected party has signed the exact plan.

**Measured result (synthetic benchmark).** Held to the same per-party limits, plain multilateral netting reaches a strictly lower priority-weighted discharge than Clearing in **307 of 718** synthetic instances, ties in 411 and is never higher (`benchmarks/RESULTS.md`). Clearing maximizes that objective, so it cannot lose by construction; the result is how often the constraints make a difference. Where the outcome is equal, the cash moved is the same (400 of 400 equal-outcome instances). These are synthetic networks, not customer data.

## Verified flagship
A owes B 100, B owes C 80, C owes A 60 (240 in total). A will spend at most 20; B and C each insist on receiving at least 10. Plain netting would clear everything only if A paid 40. Result: **210 discharged, 20 cash moved, 30 stays open**; balance deltas A −20, B +10, C +10.
- Circle-issued Testnet USDC, three genuine wallet approvals through the Varial extension: settlement tx `4c6113a7c337370a59e0c4fd586cafdaaf9eaca05a857110b16909a49b719abb`, ledger 6261378, batch `82279f8e334e788da8d920d3b738aba4475915898b632fa4020b07295bed5182`. The exact batch is captured in `evidence/testnet/prod-final-flagship-bundle.json`; `evidence/testnet/prod-final-acceptance.json` records the three wallet approvals. The CLI reports `EXECUTION_VERIFIED` when run with `--online`.
- Refusal and recovery: an expired plan was refused with `PLAN_EXPIRED` (HTTP 410); its replacement settled in tx `392654b7b71c83db383811e76f8eddd62747fb73782f87fc1751a959972433ff` (`evidence/testnet/prod-final-edge-cases.json`).

## Independent authorization
Each party with a non-zero position signs its own Soroban authorization entry for the exact plan. The browser re-derives the plan and checks the entries before any wallet prompt; the contract re-checks every limit on-chain. Wrong-key, non-participant, expired, superseded and replayed authorizations are refused (`apps/api/test/api.test.ts`, `apps/api/test/hardening.test.ts`, contract tests). The relayer is a disposable fee payer with no authority over funds.

## Architecture
| Layer | What | Where |
|---|---|---|
| Optimizer | Exact integer min-cost circulation in Rust, native and WASM | `crates/`, `packages/optimizer` |
| Verifier | Independent TypeScript certificate checker | `packages/verifier` |
| Contract | Soroban `clearing` v2 | `contracts/` |
| Backend | Cloudflare Worker + D1 (index and cache; Soroban is authoritative) | `apps/api` |
| Frontend | Next.js on Vercel; the solver runs in a browser Web Worker | `apps/web` |
| Packages | Seven `@clearing-stellar/*` npm packages | `packages/` |

D1 never declares a settlement confirmed; confirmation comes from the chain, and the proof-bundle verifier re-checks it against public Testnet.

## Math model (integers only, no floating point)
Parties i have balance b_i, reserve r_i, spend cap m_i, receipt floor f_i. Obligations e=(d→c) have amount a_e, optional priority weight w_e and divisibility. Choose discharge x_e ∈ [0, a_e] (integral, or all-or-nothing when indivisible) to optimise **lexicographically**: (1) maximise priority-weighted discharge W, (2) maximise total discharged D, (3) minimise cash moved. Cash moved is the sum of positive net positions after discharge; a party's net outflow must respect m_i and the reserve, and its net inflow must be ≥ f_i or zero. The solver is an exact min-cost circulation with integral flows; the certificate carries the discharge vector and the objective values (or an infeasibility witness), and the verifier recomputes feasibility and the claimed objective independently; exact field definitions are in `docs/spec/CERTIFICATE_FORMAT.md`. Optimality is only claimed up to 8 indivisible obligations per snapshot; beyond that results are labelled FEASIBLE_ONLY/UNKNOWN. Specification: `docs/spec/02_OPTIMIZER_AND_CERTIFICATES.md`, `docs/spec/CERTIFICATE_FORMAT.md`.

## Soroban evidence and addresses (Testnet only)
| Item | Value |
|---|---|
| Primary USDC clearing contract | `CBYTDWS4P7RJR73UTXCF23FZ5HESZIQ7HG655Z3RWJZ2ODQABTQGBTSW` |
| Circle Testnet USDC SAC | `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA` (issuer `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`) |
| CLRUSD sandbox contract | `CAVLOS45PYAXMLD4ACFPEQEF47QL5XL3E5BO2JVZZGLUXSMH4SKMGMMA` |
| Evidence deployments (trust anchors) | `CB5IL6I2…MWJ3R` (USDC), `CAAW5J4D…XAGLB` (CLRUSD) |
| Contract WASM sha256 (all v2 deployments) | `1f2f963a…6569b` |
| Optimizer WASM sha256 (repo, reproducible) | `439716207d7a4cf6f217c8d540137e8515ffde30d4c8ed9f6982d45de2739630` |
| Hosted API (primary / sandbox) | `clearing-api.delealufejoel.workers.dev` / `clearing-api-sandbox.delealufejoel.workers.dev` |
## Benchmarks and measurements
800 seeded synthetic instances against constraint-fair baselines (`benchmarks/RESULTS.md`); 3000-seed differential test against a brute-force oracle; a 12-party ring settled in one transaction at 32,087,634 Soroban instructions (`docs/EVIDENCE.md`, R12). Synthetic data; no capital-saved claim.

## Evidence
Claim by claim, with how to check each: `docs/EVIDENCE_INDEX.md`. Release state and production acceptance: `docs/ACCEPTANCE_MATRIX.md`.

## Reproducibility
```
git clone https://github.com/ometere123/clearing-protocol && cd clearing-protocol && pnpm install && pnpm demo
cargo test --workspace --profile ci && pnpm typecheck && pnpm test && pnpm docs:check
npx @clearing-stellar/cli@0.1.0-testnet.2 verify-bundle evidence/testnet/prod-final-flagship-bundle.json --online
bash scripts/build-solver-wasm.sh        # rebuilt WASM must equal 43971620…9630
pnpm --dir scripts/video render          # rebuilds the demo video
```

## Security limits (state these)
Testnet only; not independently audited; no production-grade security claim; wallet support is Varial only; optimality guaranteed with at most 8 indivisible obligations (otherwise labelled and never executable); archival and restoration not demonstrated (measured TTLs about 59.5 days); no customer interviews conducted. Full list: `docs/SECURITY_MATRIX_STATUS.md`, `docs/ACCEPTANCE_MATRIX.md`.
