# Clearing

A owes B, B owes C, and C owes A. Each company waits to be paid before it pays, although most of that debt could simply cancel.
To cancel it, someone has to see all the numbers, and no company wants to publish what it owes.

**Three companies settle their debts. Stellar verifies it was the best possible deal, without seeing what they owed.**

"Best" means the most debt cleared within the limits each company declared.

![A settled private round. The public sees two payments of 10 and three hidden amounts. The companies' side shows 240 owed, 210 cleared and 30 still open.](docs/media/private-settled.png)

*A real round on Stellar Testnet: [`6b7f3c23…`](https://stellar.expert/explorer/testnet/tx/6b7f3c23ff46d241dd1201e07a81fd2b4195966f2d2a7c409f0134204131cf15).*

**Live site: https://the-clearing-protocol.vercel.app** (no wallet needed)

> **Stellar Testnet only. Not audited. No real money, and no customers yet.** Built for Stellar Hacks: Full Orbit.

## Judge path

1. **A few seconds: [see a finished private round](https://the-clearing-protocol.vercel.app/private/recorded).** It shows what the public sees next to what the companies know. It needs no Testnet, so it also works when Testnet is slow.
2. **Under two minutes: [settle your own](https://the-clearing-protocol.vercel.app/private).** Press *Start with throwaway keys* and follow the page. Your browser makes the proof. Before you settle, press *Try* next to *Change a payment*, *Use a bad proof* and *Leave out a signature*: the live contract refuses each one. Then press *Settle on Testnet*.
3. **With more time.** [/demo](https://the-clearing-protocol.vercel.app/demo) is a calculator for Standard mode and sends no transaction. [/proof/latest](https://the-clearing-protocol.vercel.app/proof/latest) is a real Standard settlement in Circle's Testnet USDC, with a button that checks it against Stellar.

We timed step 2 three times on the live site on 23 December 2026: 68, 73 and 80 seconds, with all three attacks. A script pressed the buttons and waited 3 seconds before most steps. The transactions are in [EVIDENCE.md](EVIDENCE.md). A person who reads everything needs longer.

## How it works

```mermaid
flowchart LR
  ABC["Companies A, B and C"] -- "commitments and<br/>encrypted amounts" --> R["Round contract"]
  R -. "encrypted amounts" .-> K["Coordinator's browser<br/>sees all amounts, finds the plan,<br/>makes a Groth16 proof"]
  K -- "proof and public inputs" --> G["Settlement contract"]
  ABC -- "each signs the exact settlement" --> G
  R -- "commitments" --> G
  G -- "is the proof valid?" --> V["Proof checker contract<br/>BN254 functions of Stellar"]
  G -- "works out the payments and<br/>pays all, or nothing" --> T["One Stellar transaction"]
```

- **The proof** says that the hidden plan keeps to every declared limit, and that no other plan clears more. The contract works out the payments from the proven numbers.
- **2026 Stellar technology.** The contract verifies Groth16 proofs with Stellar's own BN254 functions: addition and the pairing check from Protocol 25 "X-Ray", and multi-scalar multiplication from Protocol 26. Poseidon hashes are used inside the circuit; no contract calls Stellar's Poseidon functions.
- **Why Stellar.** Every company signs its own part of one transaction, and Stellar runs all of it or none of it. No company holds the others' money, and there is no moment when one has paid and another has not.

The example in the picture:

| Debt | Owed | Cleared | Still open |
| --- | --- | --- | --- |
| A owes B | 100 | 80 | 20 |
| B owes C | 80 | 70 | 10 |
| C owes A | 60 | 60 | 0 |
| **Total** | **240** | **210** | **30** |

A pays at most 20. B and C must each receive at least 10. So A pays B 10 and C 10, and those two payments are all the public sees. In a circle of three they also show the differences between the cleared amounts.

## Two modes

Private is the main one. Standard is for larger groups, with public amounts.

|  | Private | Standard |
| --- | --- | --- |
| Amounts | Hidden from the public. The coordinator, whose browser makes the proof, sees all of them. Whole tokens only, from 1 to 1,000,000 for each debt | Public |
| Who can take part | Exactly 3 companies in a circle | Up to 16 companies and 27 debts in one settlement, in any pattern |
| Limits each company sets | Most it will spend, balance it keeps, least it must receive | Most it will spend, balance it keeps, least it must receive, budget per period |
| Is the balance checked? | No, each company declares its own. If a payer holds too little, the whole settlement reverts | Yes, against the live balance |
| What makes the plan trustworthy | A zero-knowledge proof. **The contract verifies it on Stellar** | A certificate that a separate checker verifies. The contract checks every limit again, but not that the plan is the best one |
| Token | A test token, `CLRTEST`, in the demo. One round was settled in USDC by a script | Circle's Testnet USDC |

More: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## What is real, and what is simulated

| Real, on Stellar Testnet | Simulated, or made up |
| --- | --- |
| Every settlement and every refused attack we link to | The companies and their debts |
| The proof, made in your browser and verified by the contract | In the no-wallet demo, one page plays all three companies |
| Rounds signed by three separate wallet extensions, in both modes | The token in the private demo, `CLRTEST`. It has no value. One private round was settled in Circle's Testnet USDC by a script |
| 16 companies and 27 debts settled in one Standard transaction | [/demo](https://the-clearing-protocol.vercel.app/demo) is a calculator, and [/private/recorded](https://the-clearing-protocol.vercel.app/private/recorded) is a recording. Neither sends anything |

## What is new

The submission period opened on 14 December 2026 at 16:00 UTC. The last commit before it is [`da7d151`](https://github.com/ometere123/clearing-protocol/commit/da7d151). No commit date has been changed.

**Private mode was built entirely after that date.** Its first commit is [`35ab147`](https://github.com/ometere123/clearing-protocol/commit/35ab147), from 20 December. It was first built in a separate repository, [`clearing-confidential`](https://github.com/ometere123/clearing-confidential), and merged here with its history.

**Existed before:** the Standard contract, the optimizer and its checker, the SDK, the API, a first website, and a first USDC settlement on Testnet.

**Built since then:**
- The whole Private mode: circuit, proof checker, three contracts, the page, and ten attacks refused on Testnet.
- Settlements signed with real wallet extensions, due dates and priorities for debts, CSV import that continues after an error, and refusal of expired approvals.
- Checks of a finished settlement, on a page and on the command line, that trust only known contracts.
- Measured limits of one settlement, networks of 5,000 companies, a replayed week of public USDC payments, the savings report, and a statement for each company.
- One product with both modes, and error messages that say what happened, whether money moved and what to do next.

## Run it

| For | You need |
| --- | --- |
| The site | Git, Node 22 and pnpm 10 (`npm install -g pnpm@10.28.0`) |
| All tests and `pnpm reproduce` | Also [rustup](https://rustup.rs), a C compiler (`build-essential` on Ubuntu, Xcode tools on a Mac) and bash 4 or newer (a Mac comes with 3.2). rustup downloads Rust 1.97.0 and 1.100.1 with their targets by itself |
| `pnpm install`, `pnpm reproduce` | Internet access. `reproduce` uses Stellar Testnet and its free faucet |

We ran these steps on Linux only.

```bash
git clone https://github.com/ometere123/clearing-protocol && cd clearing-protocol
pnpm install && pnpm demo
```

This builds the site and serves it on http://localhost:3000. Stop it with Ctrl+C. `/demo`, `/lab`, `/savings` and `/private` work without anything else.

All tests:

```bash
pnpm install
cargo build --release --locked -p clearing-optimizer
pnpm build:solver
cargo test --workspace --profile ci --locked
(cd contracts && cargo test --workspace --locked)
pnpm typecheck && pnpm lint && pnpm test && pnpm docs:check
```

The Private contracts are a separate workspace in `contracts/`, with their own Rust version, so they need their own command.

`pnpm reproduce` checks the private keys, circuit and contracts, settles a new private round on Testnet and sends all ten attacks.

| Folder | What is in it |
| --- | --- |
| `contracts/` | Stellar contracts: `confidential-*` and `groth16-verifier` (Private), `clearing` (Standard) |
| `crates/` | The optimizer in Rust, and a slow brute-force one that checks it |
| `circuits/` | The private proof |
| `packages/` | Checker, SDK, command line tool, baselines |
| `apps/web`, `apps/api` | The site and its API. The API's database is a cache; only Stellar decides what is settled |
| `evidence/`, `benchmarks/` | Raw results |

Documentation for users is at [/docs](https://the-clearing-protocol.vercel.app/docs), for developers at [/developers](https://the-clearing-protocol.vercel.app/developers).

## Proof

Every claim, with its transaction or test, and every attack we tried: **[EVIDENCE.md](EVIDENCE.md)**. Check one finished settlement yourself, without our site, from a clone of this repository:

```bash
pnpm install
pnpm exec tsx packages/cli/src/main.ts verify-bundle evidence/testnet/prod-final-flagship-bundle.json --online
```

It must print `EXECUTION_VERIFIED`. The published npm version (`0.1.0-testnet.2`) checks the mathematics, but it cannot confirm a settlement that is more than about a week old, because Stellar's RPC servers forget it. The version in this repository then asks Horizon, which keeps everything.

| Contract on Testnet | Address |
| --- | --- |
| Standard, with Circle's Testnet USDC | `CBYTDWS4P7RJR73UTXCF23FZ5HESZIQ7HG655Z3RWJZ2ODQABTQGBTSW` |
| Private, rounds | `CB6T6X55FA6S7XX3HYVJLQ62UOSGCUKXBSAK77KSBM66773HFGSR56X5` |
| Private, settlement | `CCZPO7LP6V74WFTSC62UO5WZNSB76CQN6V4W3PE24XAD44VQCDGBL6KT` |
| Private, proof checker | `CB5EKLV2ZFCGTWNNCIFDWSVS2TIGSXW4MHPQNOQNINVUI4SZGUAUD62D` |

## Limits

The important ones. All of them are in **[LIMITS.md](LIMITS.md)**.

- Not audited, and Testnet only. One person made the keys for the private proof, for a demo.
- In Private mode the coordinator sees the amounts, and the payments are public. In a circle of three they also show the differences between the cleared amounts. The encrypted amounts are on the public ledger: anyone who later gets a recipient's key can read them.
- Private is for exactly three companies, and each one confirms five things, so a round takes 15 confirmations.
- One Standard settlement holds 16 companies and 27 debts for certain. That size [settled on Testnet](https://stellar.expert/explorer/testnet/tx/3c669fe4a80471d686b64493219520ae31fe3335a416fab3bd21ef5981d5b764). Measurements: [docs/SCALE.md](docs/SCALE.md).
- Netting helps only when debts run in circles or chains and cash is short. Often simple netting does as well: [docs/BENCHMARKS.md](docs/BENCHMARKS.md).
- We have interviewed nobody yet. Only the Varial wallet (formerly Freighter) was tested.

**Next, not built:** fewer confirmations. Protocol 27 lets one account delegate its authorization ([CAP-71](https://github.com/stellar/stellar-protocol/blob/master/core/cap-0071.md)), which may be a way to cut the 15.

## Who it is for

Payment companies and Stellar anchors that pay each other in both directions. The head of treasury decides, and the settlement team uses it. This is our assumption: [docs/MARKET.md](docs/MARKET.md).

Clearing is not the first netting project on Stellar. What we have not seen in another Stellar project is hidden amounts settled with a proof that the plan is the best one. Where others are ahead: [docs/COMPARISON.md](docs/COMPARISON.md).

## Documents

| Read | For |
| --- | --- |
| [EVIDENCE.md](EVIDENCE.md), [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md) | Every claim with its proof; what was tested and what was not |
| [LIMITS.md](LIMITS.md), [SECURITY.md](SECURITY.md) | What it cannot do; threats |
| [docs/BENCHMARKS.md](docs/BENCHMARKS.md), [docs/SCALE.md](docs/SCALE.md) | Against simpler methods; measured sizes |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/RELEASE_RUNBOOK.md](docs/RELEASE_RUNBOOK.md) | How it is built; how it is deployed |
| [docs/MARKET.md](docs/MARKET.md), [docs/COMPARISON.md](docs/COMPARISON.md) | Who it is for; how it compares with other projects |
| [docs/PILOT.md](docs/PILOT.md) | The plan for the first test with people |
| [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md), [docs/SUBMISSION.md](docs/SUBMISSION.md) | The film and the submission text |
| [Certificate format](docs/spec/CERTIFICATE_FORMAT.md), [private round](spec/INTERFACE.md) | For developers |

Older plans and logs are in [docs/archive](docs/archive/README.md) and are not kept up to date.

MIT licence. Dependencies: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
