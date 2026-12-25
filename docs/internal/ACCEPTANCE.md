# What was tested, and what was not

Checked on 23 December 2026. Claims with their proof are in [EVIDENCE.md](../../EVIDENCE.md).

## From a clean copy

`git clone`, then `pnpm reproduce`, at commit `d0aa573`. No keys and no accounts. Exit code 0 after 7 min 35 s, on 4 cores, with Rust packages already downloaded.

| Step | Result |
| --- | --- |
| Commitments, encryption and clearing rule | Passed |
| Committed keys match the circuit, and the circuit refuses wrong plans | Passed |
| Private contracts and every attack | Passed |
| Standard optimizer, brute-force check and contract | Passed |
| TypeScript packages, API and page logic | Passed |
| Types, lint, documentation links | Passed |
| The deployed contracts are the recorded ones | Passed |
| A new private round on Testnet | Settled: [`3da0c6db…`](https://stellar.expert/explorer/testnet/tx/3da0c6db7ae4015d52b76a4b3a6377901a061e0efd981273ab782d81479446be) |
| Ten attacks on that contract | All refused |

Failures and retries: none in this run. The hosted checks are green on `5206ceb` ([all ten jobs](https://github.com/ometere123/clearing-protocol/actions/runs/51448334204)). They had failed before: on `82b1b01` because one job had no browser test package installed, and one browser test failed on two commits, `c2e7825` and `d0aa573`. The page was right. The test waited for a warning that the page correctly leaves out when it has already seen the settlement. The test now fixes the order, and a second test covers the other order.

## When something goes wrong

| Case | What happens | Test |
| --- | --- | --- |
| A company refuses to sign in its wallet | Nothing is sent. It can still approve later | `qa/varial-edge.cjs`, with the real wallet extension |
| The wallet is on another network | The page stops and names the network | Code only (`lib/wallet.ts`). **Not tested with a real wallet on Mainnet** |
| Not enough money | The whole settlement is refused | Contract test `i19`; attack `low_balance` |
| An approval is too old | Refused. A new plan settles | [`392654b7…`](https://stellar.expert/explorer/testnet/tx/392654b7b71c83db383811e76f8eddd62747fb73782f87fc1751a959972433ff) |
| The same plan is settled twice | Refused | Contract tests; attack `replay` |
| The answer to a settlement is lost | The page says that it cannot tell yet, keeps the transaction number and asks Stellar again | `qa/private-round-lost.cjs`, `qa/private-round-reload.cjs` |
| Stellar or the API cannot be reached | The page says so, and says whether money moved | `test/problem.test.mts`, `test/chain.test.mts` |
| Too many requests | Refused with a time to wait | `apps/api/test/hardening.test.ts` |
| The session ends | After signing out, or when the time is up, the API refuses the old session | `apps/api/test/api.test.ts` |
| A plan was made by another organisation | Each company still gets the guide and its own statement, dated by Stellar | `qa/first-settlement.cjs`, `apps/api/test/api.test.ts`. **Not yet tested with real wallets in two organisations** |
| The regular job stops half way | Another run takes over after a set time | `apps/api/test/hardening.test.ts` |
| The browser cannot store anything | The round does not settle, and the page says why | `qa/private-round-lost.cjs` |
| Records archived by Stellar after months | **Not tested on a real network** | |
| The issuer freezes a company's USDC | **Not tested on Testnet** | |

## Not tested at all

- People. Nobody outside the project has used it in a recorded test. The plan is in [PILOT.md](../PILOT.md).
- Many users at the same time, for a long time.
- Wallets other than Varial, and any phone wallet.
- An independent security review.
