# Evidence

One page for every claim, how to check it, and every attack we tried. Everything ran on Stellar Testnet. **PROVEN** means that a transaction or an automated test shows it. **NOT PROVEN** means that nobody should rely on it. Nothing has been audited.

## Check it yourself

- **In a browser, without a wallet:** https://the-clearing-protocol.vercel.app/demo for Standard and https://the-clearing-protocol.vercel.app/private for Private.
- **One finished USDC settlement, without our site:** from a fresh clone, `pnpm install && pnpm exec tsx packages/cli/src/main.ts verify-bundle evidence/testnet/prod-final-flagship-bundle.json --online`. It must print `EXECUTION_VERIFIED`. The published npm version (`0.1.0-testnet.2`) checks the mathematics, but it cannot confirm a settlement that is more than about a week old, because Stellar's RPC servers forget it. The version in this repository then asks Horizon, which keeps everything.
- **Private mode from a fresh clone:** `pnpm install && pnpm reproduce`. It checks the keys, circuit and contracts, settles a new round on Testnet and sends all ten attacks.
- **All tests:** the steps under "How to run" in the [README](README.md#how-to-run), with the tools they need. In short: `pnpm install`, `cargo build --release --locked -p clearing-optimizer`, `pnpm build:solver`, `cargo test --workspace --profile ci --locked`, `(cd contracts && cargo test --workspace --locked)` and `pnpm test`. The same checks run on GitHub for every push to `main`: [CI runs](https://github.com/ometere123/clearing-protocol/actions/workflows/ci.yml).

## Claims: Standard

| Claim | Status | Evidence |
| --- | --- | --- |
| Three companies with real wallet extensions settle in Circle's Testnet USDC: 240 owed, 210 cleared, 20 in cash, 30 open | PROVEN | [`4c6113a7…`](https://stellar.expert/explorer/testnet/tx/4c6113a7c337370a59e0c4fd586cafdaaf9eaca05a857110b16909a49b719abb), `evidence/testnet/prod-final-flagship-bundle.json` |
| The plan clears the most possible within every company's limits, then moves the least cash | PROVEN | Compared with a brute-force solver on small networks (`crates/reference`). A checker written separately in TypeScript verifies a certificate for every plan (`packages/verifier`) |
| In the 240 example, a cap of 10 has no plan, 20 clears 210, 30 clears 230 and 40 clears 240 | PROVEN | `packages/optimizer/test/flagship-limits.test.ts`, which also agrees with trying every possible plan on 400 random networks (209 with a plan, 191 without) |
| The whole Standard journey works on the live site with real wallets | PROVEN | [`b3b5c26d…`](https://stellar.expert/explorer/testnet/tx/b3b5c26d8a8b8403b4bc15dc276326cba0d8765e39076f57176888975e8d8a9d) with three Varial wallets on 23 December |
| What stays open goes into a later round | PROVEN | On the live site, two rounds left 60 open. A third round took only those debts, cleared 30 and moved 20: [`99a8e0a9…`](https://stellar.expert/explorer/testnet/tx/99a8e0a9c4b7dee72dada69bd6519e47e59a6bc5da3af57579e5a504ee200f48). Details in `evidence/testnet/live-rounds-2026-12-23.json` |
| When no plan can work, the page proves that too | PROVEN | Checker tests with the infeasible cases; `/demo` with A's cap at 10 |
| The contract itself refuses a plan that breaks a limit, whoever made the plan | PROVEN | Contract tests `i14_i15_i16_policy_limits_enforced_live`; Testnet scenarios S06 and S13 in [docs/EVIDENCE.md](docs/EVIDENCE.md) |
| Everything settles, or nothing does | PROVEN | `i20_mid_batch_token_failure_rolls_everything_back`, `i19_insufficient_funds_atomic_failure` |
| An expired approval is refused, and a new plan then settles | PROVEN | [`392654b7…`](https://stellar.expert/explorer/testnet/tx/392654b7b71c83db383811e76f8eddd62747fb73782f87fc1751a959972433ff), `evidence/testnet/prod-final-edge-cases.json` |
| Debts with an earlier due date can go first when money is short | PROVEN | [`980fb78b…`](https://stellar.expert/explorer/testnet/tx/980fb78ba333106e15342f0aa4822f0e981bcb65f9687b6abc4f780780cb1bca), with a stand-in for the wallet |
| 16 companies and 27 debts settle in one Testnet transaction. All 16 signed, 378 USDC of debt was cleared, and 51 USDC moved in 15 payments | PROVEN | [`3c669fe4…`](https://stellar.expert/explorer/testnet/tx/3c669fe4a80471d686b64493219520ae31fe3335a416fab3bd21ef5981d5b764), `evidence/testnet/settlement-16x27.json`. Throwaway companies. Run it again: `pnpm exec tsx scripts/settle-sixteen.mts` |
| 28 debts do not fit when 15 companies pay | PROVEN, on a local network with Testnet's limits | [docs/SCALE.md](docs/SCALE.md), `benchmarks/settlement-size.json` |
| The optimizer solves 5,000 companies and 20,000 debts in 12 to 24 seconds | PROVEN, if every debt may be paid in part | `benchmarks/scale.json`. Generated networks. They cannot settle in one transaction |
| With the same limits, Clearing cleared more than plain netting in 307 of 718 generated networks and never less | PROVEN | [benchmarks/RESULTS.md](benchmarks/RESULTS.md). It cannot do worse by design, because this is what it maximises |
| Netting saves companies money in real life | NOT PROVEN | We replayed a week of public payments, which are not debts. The result depends on the day, and for the whole week netting pairs alone gives almost the same. Without the issuer of USDC the sample is small: 33.5% less money moved, against 20.0% with pairs. It shows payments, not debts. See [docs/SCALE.md](docs/SCALE.md) |
| Companies want this | NOT PROVEN | – |

## Claims: Private

| Claim | Status | Evidence |
| --- | --- | --- |
| Three separate wallets settle one private round through the page | PROVEN | [`f128379b…`](https://stellar.expert/explorer/testnet/tx/f128379b60d996eb8f7c321e953f4ca7d37ee93b3e386cba1d6228125e8909c5), with three genuine Varial Wallet 5.55.0 extensions, 15 signatures |
| A judge can settle a round with no wallet | PROVEN | [`f179baff…`](https://stellar.expert/explorer/testnet/tx/f179baffe274a2d184ac2a31ea6a3cb98c20313355ed7c7e7a186d8564f0028f) at 390 px wide, [`50a7e5df…`](https://stellar.expert/explorer/testnet/tx/50a7e5dfb5437f984c9ab42dce5ba321f3dc84a4d47866a1015a284e7634a1c6) at 1280 px |
| Without a wallet, a round on the live site takes 68, 73 and 80 seconds, with three attacks refused | PROVEN, with a script that waits 3 seconds before most steps | 23 December, `apps/web/qa/time-judge-path.cjs`: [`e02b1504…`](https://stellar.expert/explorer/testnet/tx/e02b1504ceec1b9037c7eec0163470947c88749978afd542865d57fed80d8ca3), [`45c2e35f…`](https://stellar.expert/explorer/testnet/tx/45c2e35f70dd6cd0c3457561f71a77e735d682896f8752683cba9d61d22b9cb0), [`0523ffe1…`](https://stellar.expert/explorer/testnet/tx/0523ffe11b91ff23cd8162a47ddd0924bb1aa05cfb0de596b264a53651252dd4) |
| The 240 example clears 210, pays B 10 and C 10, and leaves 30 | PROVEN | Optimizer, circuit, contract and page tests share `circuits/fixtures/rounds.json` |
| Different debts can give identical public payments | PROVEN | Debts 75, 500 and 45 gave the same payments: [`f6749f18…`](https://stellar.expert/explorer/testnet/tx/f6749f18a37627bb24afe16b06befe1a4ae7b5bf34f73b7aadf352f6113aaa50); also a circuit-core and a contract test |
| The plan clears the most possible, then moves the least cash | PROVEN | Compared with exhaustive search; 209 other plans for a small round all refused by the circuit |
| Money moves only with a valid proof and all three signatures, once | PROVEN | Threat table below |
| Payments come only from the proven numbers | PROVEN | `settle_private` takes a round, a proof and public inputs, and no amount or transfer list |
| Debts, cleared and remaining amounts, and totals are not published. Limits are not published either, but a public payment can equal one | PROVEN, within limits | The page test checks that no salt or key appears in any request during a round, and that a stranger's screen shows no private amount. Secrecy itself rests on Poseidon, Groth16 and AES-GCM. A company that shows one debt gives away that one amount |
| A company can show one remaining debt, and a contract on Stellar confirms it | PROVEN | Contract tests in `contracts/debt-statement/src/test.rs` run the real round, proof and settlement: all three right amounts are confirmed; a wrong amount, a swapped debt, a wrong secret number and an unsettled round are refused. Deployed on 24 December: [`71fee9ad…`](https://stellar.expert/explorer/testnet/tx/71fee9ad3c8e7592ed1e9c7adaed12b41307cacedd4e22469e658ee8e9af45e5). The page test checks a fresh round at 1280 and 390 px, and that the link's secret number never reaches the website's server |
| Changing any one of the 16 public inputs breaks the proof | PROVEN | Verifier test `accepts_the_proof_and_refuses_a_change_to_any_public_input` |
| The deployed contracts match this source | PROVEN | The private contracts' code hashes were read from Testnet and equal a local build: `scripts/check-contract-hashes.sh`, `scripts/check-deployed-contracts.mts` |
| Fully private, or private from the coordinator | NOT PROVEN, and not claimed | The coordinator sees every amount |
| Safe key setup | NOT PROVEN | One contributor. Demo only |
| Works with Freighter or other wallets | NOT PROVEN | Only the Varial extension was tested |
| A private round settles in Circle's Testnet USDC | PROVEN, from a script | [`b8ffd567…`](https://stellar.expert/explorer/testnet/tx/b8ffd567c81e7442bb1e95504944747573970ca4d1064a07e7c4014707e55b1f), through the same deployed contracts: 240 owed, 210 cleared, A paid 20 USDC, B and C received 10 each. `scripts/private-usdc.mts`, `evidence/private-round/usdc.json`. The demo on the site uses the test token `CLRTEST`, and USDC with wallet extensions was not tested |
| Each company confirms 5 things in a private round, 15 in total | PROVEN | Join, propose one debt, accept one debt, set limits, approve the settlement. Counted on the ledger by the same script |
| Works on Mainnet, or with more than three parties | NOT PROVEN | Neither was built |
| Independent security review | NOT PROVEN | None has taken place |

## Attacks and other threats: Private

Each attack ran against the deployed contracts and in a contract test in `contracts/confidential-proof-gate/src/test.rs`. In every case all balances stayed the same. Some were forced onto the ledger as failed transactions. The rest were refused when simulated, so no transaction was sent.

| Attack | Contract test | Refused with | Testnet |
| --- | --- | --- | --- |
| Bad proof | `attack_bad_proof` | `INVALID_PROOF` | On the ledger: [`4c45e36c…`](https://stellar.expert/explorer/testnet/tx/4c45e36cf8247835cf938a7b6801836b44e8d8d8895b3e3d78bb84d1a177f609) |
| Changed payment | `attack_changed_payment` | `INVALID_PROOF` | On the ledger: [`dac89b97…`](https://stellar.expert/explorer/testnet/tx/dac89b9704d124936c64a66427fa6850dcd692fac131d0ac6c79e711df17dcb9) |
| Changed commitment | `attack_changed_commitment` | `COMMITMENT_MISMATCH` | On the ledger: [`28da218c…`](https://stellar.expert/explorer/testnet/tx/28da218c832fa85b27b6a8d7954fc13b9732ade1739636a4e1ee3ca42fe637e2) |
| Missing signature | `attack_missing_signature` | `MISSING_SIGNATURE` | On the ledger: [`3430952a…`](https://stellar.expert/explorer/testnet/tx/3430952aa9a75cc52271ad37f1f5f06078ee0a80ce67159136cbb6f4472bdad7) |
| Replay | `attack_replay` | `ALREADY_SETTLED` | On the ledger: [`5fc151b3…`](https://stellar.expert/explorer/testnet/tx/5fc151b34d880600b2b056f5a01ba4072edd45cf082cc2d20c60a38971a63ad2) |
| Expired round | `attack_expired_round` | `ROUND_EXPIRED` | On the ledger: [`68f6c8f1…`](https://stellar.expert/explorer/testnet/tx/68f6c8f134db64992d0d64653d81f39b39d2d6dcc6d73e4e3974a802fec38cd1) |
| Wrong contract | `attack_wrong_contract` | `WRONG_DOMAIN` | In simulation; never reached the ledger |
| Wrong network | `attack_wrong_network` | `MISSING_SIGNATURE` | On the ledger: [`f65a5a5a…`](https://stellar.expert/explorer/testnet/tx/f65a5a5a12a6742edd1970f2b9dea1b0352d50ec8094ab5fe813f50406b0e36f) |
| Reused record | `attack_reused_record` | `RECORD_MISMATCH` | In simulation; never reached the ledger |
| Low balance | `attack_low_balance` | `LOW_FUNDS` | In simulation; never reached the ledger |

| Other threat | Test |
| --- | --- |
| Another token or expiry than the one agreed | `attack_other_token_or_expiry` |
| Breaking a cap, reserve, minimum receipt or balance rule in the proof | Circuit test `each rule refuses its own violation` |
| A circuit input left unconstrained | Circuit test `no input wire is free`. It changes one input at a time, so it does not prove there is only one valid witness |
| Settling a round that is not finished or does not exist | `an_unfinished_or_unknown_round_does_not_settle` |
| The wrong party joining, proposing, accepting or setting limits | `only_the_right_party_can_act` |
| A changed encrypted amount, or one opened by the wrong person | Core test `an encrypted opening is fixed length…` |
| A replaced proving key in the page | Page test `private-round-errors.cjs`: the page refuses to prove |
| Points off the curve or numbers outside the field | Two verifier tests |
| Dishonest key setup | Untested. Known limit of demo keys |
| A coordinator that leaks amounts | Untested. Cannot be prevented by this design |
| A party that stalls a round by never signing | Untested as an attack. The round expires and no money moves |
| Malicious code in the browser or an extension | Untested |
| Contract storage archived after long inactivity | Untested |
| Flooding or spam against the contracts or the public network | Untested |

## Attacks and other threats: Standard

The tests are in `contracts/clearing/src/test/`, `apps/api/test/` and `packages/*/test/`. Transactions are listed in [docs/EVIDENCE.md](docs/EVIDENCE.md). The full list, row by row, is in the Git history: [SECURITY_MATRIX_STATUS.md](https://github.com/ometere123/clearing-protocol/blob/ae2fd4afe123fe9973338babfe5d666378f7fae4/docs/internal/SECURITY_MATRIX_STATUS.md).

| Attack | Test | On Testnet |
| --- | --- | --- |
| Settle without somebody's signature, or with the wrong one | `i12_i13_i28_missing_or_wrong_authorization_fails` | S08, refused in simulation |
| Change a plan after it was agreed | `i11_incorrect_net_and_fake_transfer_route`, "rejects forged approvals" | S09, refused in simulation |
| Settle the same plan twice | `i18_duplicate_batch_and_replay` | S07, refused in simulation |
| Use an old plan after a debt or a limit changed | `i07_i40_stale_obligation_or_policy_version` | S10 and S12, refused |
| Use an expired plan | `i17_revoked_expired_policy_and_plan` | S15, refused in simulation |
| Settle a debt that is disputed or was never accepted | `i06_settle_rejects_non_accepted_states` | S11, refused in simulation |
| Spend above a company's budget | `i14_i15_i16_policy_limits_enforced_live` | S13, refused |
| Another token or another contract | `i10_wrong_token_and_wrong_contract_context` | Untested on Testnet |
| A helper with limited rights tries to spend | `delegation_scope_expiry_revocation_and_spending_separation` | S14, refused |
| A wrong optimizer result, or a changed certificate | `packages/verifier`, every field changed in turn | Not a chain matter |
| A false receipt or a different contract in a proof bundle | `packages/stellar/test/bundle-adversarial.test.ts` | Not a chain matter |
| The database claims that a settlement happened | "raw SQL cannot set CONFIRMED without evidence" | Not a chain matter |
| The answer to a sent settlement is lost | "unreachable network after write-ahead leaves SUBMISSION_UNKNOWN, resolved by hash" | Not a chain matter |
| Another website signs people in, or passes a sign-in request on | `apps/api/test/api.test.ts`, "wallet session"; `scripts/check-sign-in.mts` checks a deployed API | Not a chain matter |
| One organisation reads the data of another | "org B can never read or mutate org A's rows" | Not a chain matter |
| The token's issuer freezes an account during a settlement | Untested. By design the whole settlement should fail | Untested |
| Records archived by Stellar after long inactivity | Untested on a real network | Untested |
| Malicious code in the browser, or a wallet that shows something else | Untested | Untested |
| Flooding the API or the network | Limits for each visitor are tested. A distributed attack is untested | Untested |

## Real and simulated: Private

| Real | Simulated or simplified |
| --- | --- |
| The proof, made in the browser and checked by a contract using Stellar's BN254 functions | One person made the last step of the keys |
| Signatures: each party signs only its own approval | On the demo path one browser holds all three throwaway keys |
| Token transfers, all in one transaction | The token is `CLRTEST`, which anyone can mint |
| Three genuine wallet extensions in the main run | Repeat tests, including CI, use a stand-in that speaks the same wallet messages |
| Encryption between the parties | The example's numbers are printed in public |
| Fees are paid on Testnet | A throwaway account pays them, not the parties |
| | Company names, debts and balances are invented |

## Cost of settling: Private

Measured in [`fb0e569a…`](https://stellar.expert/explorer/testnet/tx/fb0e569a2882a9cdc2ea3047a5262e7245aa8ab2a6c7406a764b18892bd6cb3a), ledger 6395737, against the Testnet limits read the same day.

| | Used | Limit |
| --- | --- | --- |
| CPU instructions | 38,008,908 | 400,000,000 |
| Memory | 3,460,700 bytes | 41,943,040 bytes |
| Transaction size | 6,796 bytes | 132,096 bytes |
| Ledger writes | 1,400 bytes | 132,096 bytes |
| Fee charged | 8.28 XLM (Testnet) | |

**That fee was a one-off cost, not the normal price.** This was the first settlement after the contracts were deployed. When the settlement contract's paid storage time falls below 30 days, the next settlement pays to extend it to 60 days. That rent was 8.27 XLM of the 8.28 XLM charged. A similar charge comes back roughly once a month while the contract is in use.

The verifier, round and test token contracts do not extend themselves. Their storage was paid until about 30 December, so on 23 December it was [extended to 60 days](https://stellar.expert/explorer/testnet/tx/9ceadf5575a982a4d58e9fedd2189f0804b3ebe0edaaf33f77fe0ea36f0ebc8a). No code or state changed. `pnpm exec tsx scripts/private-contracts-lifetime.mts` shows the time left, and `--extend` prepays again.

An earlier version of this page said 9.52 XLM, which was an estimate made before sending.

The nine others below were charged between 0.084 and 0.108 XLM. Without rent, all ten cost about 0.004 XLM. Counted on 23 December, the contract had 55 settlements: apart from the first, they cost 0.084 to 0.120 XLM, with a median of 0.110.

| Settlement | Fee charged (XLM) | Storage rent in it |
| --- | --- | --- |
| [`fb0e569a…`](https://stellar.expert/explorer/testnet/tx/fb0e569a2882a9cdc2ea3047a5262e7245aa8ab2a6c7406a764b18892bd6cb3a) | 8.2766 | 8.2721 |
| [`50a7e5df…`](https://stellar.expert/explorer/testnet/tx/50a7e5dfb5437f984c9ab42dce5ba321f3dc84a4d47866a1015a284e7634a1c6) | 0.1082 | 0.1037 |
| [`5737416e…`](https://stellar.expert/explorer/testnet/tx/5737416e84c2f14462415665fa31aec925cea047f56a9433fccbb8328f7b8660) | 0.1082 | 0.1037 |
| [`8ed35ddf…`](https://stellar.expert/explorer/testnet/tx/8ed35ddf085ce4201350e12500f72fef5ab4ca6ac5192bda832d43c956b10a23) | 0.0852 | 0.0807 |
| [`ad192805…`](https://stellar.expert/explorer/testnet/tx/ad192805896338b9d0b42455e25681adb64159205bf11a982c8aaf9f64bfe16c) | 0.0852 | 0.0807 |
| [`dcb13b93…`](https://stellar.expert/explorer/testnet/tx/dcb13b93083fe64f59646808453f2710d151d99b934b2e93eafb0838fb37553d) | 0.0852 | 0.0807 |
| [`e701b5e3…`](https://stellar.expert/explorer/testnet/tx/e701b5e3656f72bad723444422ef39b8acebf401d20fb7ce16dde8819215ece2) | 0.0837 | 0.0795 |
| [`f128379b…`](https://stellar.expert/explorer/testnet/tx/f128379b60d996eb8f7c321e953f4ca7d37ee93b3e386cba1d6228125e8909c5) | 0.1082 | 0.1037 |
| [`f179baff…`](https://stellar.expert/explorer/testnet/tx/f179baffe274a2d184ac2a31ea6a3cb98c20313355ed7c7e7a186d8564f0028f) | 0.1078 | 0.1033 |
| [`f6749f18…`](https://stellar.expert/explorer/testnet/tx/f6749f18a37627bb24afe16b06befe1a4ae7b5bf34f73b7aadf352f6113aaa50) | 0.1078 | 0.1033 |

Check it: `pnpm exec tsx scripts/report-fees.mts` reads all ten again and fails if a number differs. Testnet deletes old transactions, so the numbers are also saved in `evidence/private-round/fees.json`.

## Where the raw results are

`evidence/testnet/` (Standard), `evidence/private-round/` (Private: `attacks.json`, `page.json`, `fees.json`, `screens/`), `benchmarks/`, `deployments/` and `circuits/artifacts/manifest.json`. The Private mode was first built in a separate repository. Its last hosted run there passed all nine jobs: [run 51258964303](https://github.com/ometere123/clearing-confidential/actions/runs/51258964303).
