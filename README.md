# Clearing

**Everyone is owed money, and nobody can pay first.** A owes B 100, B owes C 80, and C owes A 60. That is 240 of stuck debt, and most of it could simply cancel. But to cancel it, someone has to see every number, and no company wants to publish what it owes.

## Three companies settle their debts. Stellar verifies it was the best possible deal, without seeing what they owed.

"Best" means the most debt cleared within the limits each company declared.

[![A settled private round. The public sees two payments of 10 and three hidden amounts. The private side shows 240 owed, 210 cleared and 30 still open.](docs/media/private-settled.png)](https://the-clearing-protocol.vercel.app/private/recorded)

**210 of the 240 is gone, with 20 in cash. The public saw two payments of 10.** [This round is on Stellar Testnet](https://stellar.expert/explorer/testnet/tx/6b7f3c23ff46d241dd1201e07a81fd2b4195966f2d2a7c409f0134204131cf15).

### [See a finished round](https://the-clearing-protocol.vercel.app/private/recorded) (seconds) · [Settle your own](https://the-clearing-protocol.vercel.app/private) (under two minutes, no wallet) · [Watch the film](docs/submission/media/clearing-demo.mp4) (2:51)

> **Stellar Testnet only. Not audited. No real money, and no customers yet.** Built for Stellar Hacks: Full Orbit.

## For judges

| You score | The short answer | Check it |
| --- | --- | --- |
| **Working product** | Settle a private round in your browser, now, with no wallet. Three separate wallet extensions have done it too | [Settle one](https://the-clearing-protocol.vercel.app/private), [`f128379b…`](https://stellar.expert/explorer/testnet/tx/f128379b60d996eb8f7c321e953f4ca7d37ee93b3e386cba1d6228125e8909c5) |
| **Innovation** | The contract verifies a proof that the hidden plan is the best one. We have not seen this in another Stellar project | [`groth16-verifier`](contracts/groth16-verifier/src/lib.rs), [the circuit](circuits/private_round.circom) |
| **Market fit** | For payment companies and Stellar anchors that owe each other. When cash is short, they can clear more with what they have, and keep their amounts from the public. We have interviewed nobody yet | [Who it is for](docs/MARKET.md), [try your own debts](https://the-clearing-protocol.vercel.app/savings) |
| **Code quality** | One command runs the tests, settles a new round on Testnet and tries ten attacks | `pnpm reproduce`, [CI runs](https://github.com/ometere123/clearing-protocol/actions/workflows/ci.yml) |

**All of Private mode was built during the event.** [What is new](#what-is-new)

## Try to cheat

On the [live site](https://the-clearing-protocol.vercel.app/private), press *Start with throwaway keys* and follow the page. Before you settle, press *Try* and attack the real contract. After you settle, try to do it twice:

| You try to | Stellar answers |
| --- | --- |
| Change one payment | Refused: the proof is not valid |
| Use a bad proof | Refused: the proof is not valid |
| Leave out a signature | Refused: a signature is missing |
| Settle the same round again | Refused: already settled |

No money moves. The page asks the live contract, and the contract refuses. We tried ten attacks in all; seven of them are on the ledger as failed transactions: [EVIDENCE.md](EVIDENCE.md). We timed this path three times on the live site, with three attacks: 68, 73 and 80 seconds. A script pressed the buttons with short pauses, so allow yourself a little longer.

If Testnet is slow, the [finished round](https://the-clearing-protocol.vercel.app/private/recorded) does not need Testnet.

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


1. **Commit.** Each company puts its debt and limits on Stellar as commitments and encrypted copies, never as plain amounts.
2. **Prove.** The coordinator, the browser that opened the round, sees the amounts, finds the best plan and makes a Groth16 proof.
3. **Settle.** All three sign. The contract verifies the proof, works out the payments **from the proven numbers**, and pays all of them or none.

**Why Stellar.** One transaction carries every company's signature, so nobody has to pay first and nobody holds the others' money.

**Show one debt, and nothing else.** After a round, a company can send an auditor or a lender a private link to one remaining debt. A contract on Stellar confirms the amount, and the rest of the round stays hidden. [Open an example](https://the-clearing-protocol.vercel.app/private/recorded): press *Show one debt to an auditor*, then *Try* a wrong amount.

**Built on Stellar's 2026 privacy tools.** Clearing's contracts use both parts of Protocol 25, called [X-Ray](https://stellar.org/blog/developers/announcing-stellar-x-ray-protocol-25):

| X-Ray gave Stellar | Clearing uses it to |
| --- | --- |
| Functions that check a zero-knowledge proof (BN254) | Settle every private round, with the faster multiplication from Protocol 26: [`groth16-verifier`](contracts/groth16-verifier/src/lib.rs) |
| Poseidon, a fingerprint function made for such proofs | Confirm one remaining debt: [`debt-statement`](contracts/debt-statement/src/lib.rs) |

The round in the picture:

| Debt | Owed | Cleared | Still open |
| --- | --- | --- | --- |
| A owes B | 100 | 80 | 20 |
| B owes C | 80 | 70 | 10 |
| C owes A | 60 | 60 | 0 |
| **Total** | **240** | **210** | **30** |

A pays at most 20. B and C must each receive at least 10. So A pays B 10 and C 10, and those two payments are all the public sees. In a circle of three they also show the differences between the cleared amounts.

## Larger groups

**Standard mode** settles up to 16 companies and 27 debts at once, in any pattern, in Circle's Testnet USDC, with public amounts. That size [settled on Testnet](https://stellar.expert/explorer/testnet/tx/3c669fe4a80471d686b64493219520ae31fe3335a416fab3bd21ef5981d5b764). A separate checker, not the contract, verifies that the plan is the best one. Try the [calculator](https://the-clearing-protocol.vercel.app/demo), which sends no transaction, or [check a real USDC settlement](https://the-clearing-protocol.vercel.app/proof/latest).

<details><summary><b>The two modes, side by side</b></summary>

|  | Private | Standard |
| --- | --- | --- |
| Amounts | Hidden from the public. The coordinator, whose browser makes the proof, sees all of them. Whole tokens only, from 1 to 1,000,000 for each debt | Public |
| Who can take part | Exactly 3 companies in a circle | Up to 16 companies and 27 debts in one settlement, in any pattern |
| Limits each company sets | Most it will spend, balance it keeps, least it must receive | Most it will spend, balance it keeps, least it must receive, budget per period |
| Is the balance checked? | No, each company declares its own. If a payer holds too little, the whole settlement reverts | Yes, against the live balance |
| What makes the plan trustworthy | A zero-knowledge proof. **The contract verifies it on Stellar** | A certificate that a separate checker verifies. The contract checks every limit again, but not that the plan is the best one |
| Token | A test token, `CLRTEST`, in the demo. One round was settled in USDC by a script | Circle's Testnet USDC |

</details>

## What is real, and what is simulated

| Real, on Stellar Testnet | Simulated |
| --- | --- |
| Every settlement and attack we link to | The companies and their debts |
| The proof, made in your browser and verified by the contract | In the no-wallet demo, one page plays all three companies |
| Rounds signed by three separate wallet extensions, in both modes | The demo token `CLRTEST`. One private round was settled in Circle's Testnet USDC by a script: [`b8ffd567…`](https://stellar.expert/explorer/testnet/tx/b8ffd567c81e7442bb1e95504944747573970ca4d1064a07e7c4014707e55b1f) |

## What is new

The event opened on 14 December 2026 at 16:00 UTC. The last commit before it is [`da7d151`](https://github.com/ometere123/clearing-protocol/commit/da7d151). No commit date has been changed.

- **New: all of Private mode.** The circuit, the proof checker, the contracts, the page and ten refused attacks. Its first commit is [`35ab147`](https://github.com/ometere123/clearing-protocol/commit/35ab147), from 20 December, in a separate repository, [`clearing-confidential`](https://github.com/ometere123/clearing-confidential), which was merged here with its history.
- **New in Standard:** settlements with real wallet extensions, the 16-company settlement, due dates, CSV import, independent checks of a finished settlement, measured limits, and the savings report.
- **From before:** the Standard contract, the optimizer and its checker, the SDK, the API, a first website, and a first USDC settlement.

## How to run

You need Git, Node 22 and pnpm 10 (`npm install -g pnpm@10.28.0`). We ran these steps on Linux only.

```bash
git clone --filter=blob:none https://github.com/ometere123/clearing-protocol
cd clearing-protocol
pnpm install && pnpm demo
```

`--filter=blob:none` keeps every commit but skips old versions of files. The folder is then about 66 MB, before `pnpm install`. Without it, the folder is about 417 MB, because the history still holds old recordings.

The site opens on http://localhost:3000. Stop it with Ctrl+C.

**Check everything.** This also needs [rustup](https://rustup.rs), a C compiler (`build-essential` on Ubuntu, Xcode tools on a Mac), bash 4 or newer (a Mac comes with 3.2) and internet access. rustup downloads the right Rust versions by itself.

```bash
pnpm reproduce
```

It runs the tests, settles a new private round on Testnet and tries all ten attacks. It took 5 to 8 minutes on 4 cores.

<details><summary><b>Or run the tests step by step</b></summary>

```bash
pnpm install
cargo build --release --locked -p clearing-optimizer
pnpm build:solver
cargo test --workspace --profile ci --locked
(cd contracts && cargo test --workspace --locked)
pnpm typecheck && pnpm lint && pnpm test && pnpm docs:check
```

The Private contracts are a separate workspace in `contracts/`, with their own Rust version, so they need their own command.

</details>

<details><summary><b>Check one finished settlement without our site</b></summary>

```bash
pnpm install
pnpm exec tsx packages/cli/src/main.ts verify-bundle evidence/testnet/prod-final-flagship-bundle.json --online
```

It must print `EXECUTION_VERIFIED`. The published npm version (`0.1.0-testnet.2`) cannot confirm a settlement that is more than about a week old. The version in this repository asks Horizon, which keeps everything.

</details>

**The contracts**

| Contract on Testnet | Address |
| --- | --- |
| Standard, with Circle's Testnet USDC | `CBYTDWS4P7RJR73UTXCF23FZ5HESZIQ7HG655Z3RWJZ2ODQABTQGBTSW` |
| Private, rounds | `CB6T6X55FA6S7XX3HYVJLQ62UOSGCUKXBSAK77KSBM66773HFGSR56X5` |
| Private, settlement | `CCZPO7LP6V74WFTSC62UO5WZNSB76CQN6V4W3PE24XAD44VQCDGBL6KT` |
| Private, proof checker | `CB5EKLV2ZFCGTWNNCIFDWSVS2TIGSXW4MHPQNOQNINVUI4SZGUAUD62D` |
| Private, shows one debt | `CBGC6RZQM5KIZHABOOVM3BJR37WMLM3VYERMMI4YJOLLN4IPYXJFQFLX` |

## Limits

- **Testnet only, and not audited.** One person made the proving keys, for a demo.
- **The coordinator sees the amounts, and the payments are public.** They also show the differences between the cleared amounts. The encrypted amounts are on the public ledger: anyone who later gets a recipient's key can read them.
- **Private is for exactly three companies** and whole token amounts. A round takes 15 confirmations. Each company declares its own balance; if a payer holds too little, nothing settles.
- **It does not always help.** When cash is not short and nobody sets limits, simple netting clears as much: [docs/BENCHMARKS.md](docs/BENCHMARKS.md).
- **We have interviewed nobody yet**, and tested only the Varial wallet (formerly Freighter).

All of them: [LIMITS.md](LIMITS.md).

## What comes next

Nothing here is built.

**Who should be the coordinator?** Today it is whoever opens the round. They see the amounts, but they cannot move money without all three approvals. If it is one of the three, it also sees a debt that is not its own, and the others' limits. So in real use it should be someone neutral whom the companies already trust with these numbers: a group's head office, an accountant, or a network operator.

**Later, nobody.** With **multi-party computation (MPC)**, the companies' computers would find the plan and make the proof together, without showing each other their numbers. No one would see everything. It is slower and harder to build, and it needs its own security review, so we did not rush it into this version.

**Also planned:** fewer confirmations, passkeys, more wallets, accounting files, and an optional escrow. The reasons, the order and three worked examples: [docs/ROADMAP.md](docs/ROADMAP.md).

<details><summary><b>Documents and folders</b></summary>

| Read | For |
| --- | --- |
| [EVIDENCE.md](EVIDENCE.md), [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md) | Every claim with its proof; what was tested and what was not |
| [LIMITS.md](LIMITS.md), [SECURITY.md](SECURITY.md) | What it cannot do; threats |
| [docs/BENCHMARKS.md](docs/BENCHMARKS.md), [docs/SCALE.md](docs/SCALE.md) | Against simpler methods; measured sizes |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/RELEASE_RUNBOOK.md](docs/RELEASE_RUNBOOK.md) | How it is built; how it is deployed |
| [docs/MARKET.md](docs/MARKET.md), [docs/COMPARISON.md](docs/COMPARISON.md) | Who it is for; how it compares with other ways to settle |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Future plans: the coordinator, MPC, and where escrow fits |
| [docs/PILOT.md](docs/PILOT.md) | The plan for the first test with people |
| [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md), [docs/SUBMISSION.md](docs/SUBMISSION.md) | The film and the submission text |
| [Certificate format](docs/spec/CERTIFICATE_FORMAT.md), [private round](spec/INTERFACE.md) | For developers |

| Folder | What is in it |
| --- | --- |
| `contracts/` | Stellar contracts: `confidential-*`, `groth16-verifier` and `debt-statement` (Private), `clearing` (Standard) |
| `crates/` | The optimizer in Rust, and a slow brute-force one that checks it |
| `circuits/` | The private proof |
| `packages/` | Checker, SDK, command line tool, baselines |
| `apps/web`, `apps/api` | The site and its API. The API's database is a cache; only Stellar decides what is settled |
| `evidence/`, `benchmarks/` | Raw results |

Guides: [/docs](https://the-clearing-protocol.vercel.app/docs) for users, [/developers](https://the-clearing-protocol.vercel.app/developers) for developers.

</details>

MIT licence. Dependencies: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
