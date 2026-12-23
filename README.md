# Clearing

**Companies that owe each other cancel what they can and pay only the difference, in one Stellar transaction.**

A owes B, B owes C, and C owes A. Nobody has the cash to go first, so everybody waits. Clearing finds the plan that cancels the most debt within every company's own limits. Each company that takes part signs that exact plan. Then everything settles at once, or nothing does.

Clearing helps payment companies settle more of what they owe with little cash, without giving up control and, in Private mode, without publishing their amounts.

> **Stellar Testnet only. Not audited. No real money, and no customers yet.** Built for Stellar Hacks: Full Orbit.

**Live site: https://the-clearing-protocol.vercel.app** (no wallet needed for the demos)

## Judge path: about 3 minutes

1. **Standard.** Open [/demo](https://the-clearing-protocol.vercel.app/demo). Three companies owe 240 in total. The plan clears 210 with 20 in cash and leaves 30 open, because A may spend only 20. Set A's *spend cap* to 10: the page proves that no plan can work. Set it to 40: everything clears. This part takes a minute.
2. **Private.** Open [/private](https://the-clearing-protocol.vercel.app/private) and press *Start with throwaway keys*. Follow the page until all three companies have approved, and stop before *Settle on Testnet*. Your browser has now made a proof of a round whose amounts stay hidden.
3. **Try to cheat.** Press *Try* next to *Change a payment*, *Use a bad proof* and *Leave out a signature*. The live contract refuses each one. Then press *Settle on Testnet*, and *Try* next to *Settle it again*: refused too. The last screen shows what the public sees next to what you know.

With more time: [/proof/latest](https://the-clearing-protocol.vercel.app/proof/latest) shows a finished USDC settlement, with a button that checks it against Stellar, and [/savings](https://the-clearing-protocol.vercel.app/savings) shows how much of your own list of debts could have cancelled. The file stays in your browser.

## Two modes

| | Standard | Private |
| --- | --- | --- |
| Amounts | Public | Hidden from the public. The coordinator, whose browser makes the proof, sees all of them. Whole tokens only, from 1 to 1,000,000 for each debt |
| Who can take part | Up to 16 companies and 27 debts in one settlement, in any pattern | Exactly 3 companies in a circle |
| Limits each company sets | Most it will spend, balance it keeps, least it must receive, budget per period | Most it will spend, balance it keeps, least it must receive |
| Is the balance checked? | Yes, against the live balance | No, each company declares its own. If a payer holds too little, the whole settlement reverts |
| What makes the plan trustworthy | A certificate that a separate checker verifies. The contract checks every limit again | A zero-knowledge proof that the contract verifies |
| Token | Circle's Testnet USDC | A test token, `CLRTEST`, in the demo. One round was settled in USDC by a script |

The same example in Private mode:

| Debt | Owed | Cleared | Still open |
| --- | --- | --- | --- |
| A owes B | 100 | 80 | 20 |
| B owes C | 80 | 70 | 10 |
| C owes A | 60 | 60 | 0 |
| **Total** | **240** | **210** | **30** |

A pays at most 20. B and C must each receive at least 10. So A pays B 10 and C 10, and those two payments are all the public sees. In a circle of three they also show the differences between the cleared amounts.

**Why Stellar.** Every company signs its own part of one transaction, and Stellar runs all of it or none of it. No company holds the others' money, and there is no moment when one has paid and another has not.

## Who it is for

| | |
| --- | --- |
| First users | Payment companies and Stellar anchors that pay each other in both directions |
| Who decides, who uses it | The head of treasury decides. The settlement team uses it |
| How they do it today | They keep money ready with each partner and pay each debt in full, or net one partner at a time. The BIS calls such prefunding a [cost for participants](https://www.bis.org/publ/qtrpdf/r_qt2003h.pdf), "eg in the form of idle buffer balances" |
| Why that falls short | One company's shortage stops the others. A pair cannot see a circle |
| Why join | More debt can be cleared with the cash that is there, and each company keeps its own limits and its veto |
| How to start | Load past debts in [/savings](https://the-clearing-protocol.vercel.app/savings), then try one round with two partners |
| How it could earn | A fee per settled round, or a subscription for the group that runs it. **Untested: no price has been shown to anyone** |

**When it does not help:** when every company has enough cash and no limits, or when money flows only one way. In more than half of 718 made-up networks it cleared no more than simple netting. See [docs/BENCHMARKS.md](docs/BENCHMARKS.md). Who decides and why they join is our assumption until we have [asked them](docs/PILOT.md).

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

- Not audited, and Testnet only. The keys for the private proof were made by one person, for a demo.
- One settlement holds 16 companies and 27 debts for certain. That size [settled on Testnet](https://stellar.expert/explorer/testnet/tx/3c669fe4a80471d686b64493219520ae31fe3335a416fab3bd21ef5981d5b764). The optimizer solves networks of 5,000 companies, but such a network cannot settle in one transaction. All measurements: [docs/SCALE.md](docs/SCALE.md).
- Netting helps only when debts run in circles or chains. In a week of public USDC payments between named companies, the saving was between 0.5% and 46.1% a day, and for the whole week netting pairs of companies gave nearly the same.
- We have interviewed nobody yet. Only the Varial wallet (formerly Freighter) was tested.

## How it compares

Clearing is not the first netting project on Stellar. This is what each project's own public pages said on 23 December 2026. All of them, ours included, are unaudited or do not mention an audit.

| | Group size stated or shown | Money held by the contract? | Own limits for each company | Amounts | Best plan proven? |
| --- | --- | --- | --- | --- | --- |
| **Clearing** (Testnet) | 16 companies, 27 debts, settled on Testnet | No | Spending, reserve, minimum receipt, budget | Public, or hidden for 3 | Yes, with a certificate anyone can check |
| [Nodus](https://github.com/mansep12/nodus) (Testnet) | Circles of 8 in the app; **20 businesses settled on Testnet** by script | No | Not stated | Public | Not claimed |
| [NetCircle](https://github.com/Fatihmaull/bridgehack) (Testnet) | 64 invoices in a cycle; 2 invoices settled on Testnet, demos with 6 and 8 companies | Yes, companies that owe deposit first | Maximum exposure | Public | Not claimed |
| [SetOff](https://github.com/SetOff-Org/setoff-contracts) (Testnet) | 64 positions, 32 debts in a batch | Yes, collateral | Collateral | Public | Aims at the fewest transfers |
| [Tobin](https://tobinprotocol.xyz) (Testnet) | Not stated | No | Planned | Public; privacy is planned | Not claimed |
| [FlowNet](https://github.com/longbds0108/FlowNet) (Testnet) | 4 companies, 6 debts in a plan | Yes, in a vault | Not stated | Public | States that it is not |
| [Cycles](https://cycles.money) (not only Stellar) | Not stated | Not stated | Not stated | Private, by its papers | Researched in its papers |

Where others are ahead: Nodus has settled a larger group on Testnet and signs in with passkeys. SetOff's collateral means a company cannot fail to pay on the day. FlowNet has import presets for QuickBooks and Xero files. Cycles has published research on private netting of many companies, and describes using loans as a source of cash.

What we have not seen in another Stellar project: each company's own money limits solved exactly, a certificate that the plan is the best one, and hidden amounts settled with a proof.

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
| `contracts/` | Stellar contracts: `clearing` (Standard) and `confidential-*` (Private) |
| `crates/` | The optimizer in Rust, and a slow brute-force one that checks it |
| `circuits/` | The private proof |
| `packages/` | Checker, SDK, command line tool, baselines |
| `apps/web`, `apps/api` | The site and its API. The API's database is a cache; only Stellar decides what is settled |
| `evidence/`, `benchmarks/` | Raw results |

Documentation for users is at [/docs](https://the-clearing-protocol.vercel.app/docs), for developers at [/developers](https://the-clearing-protocol.vercel.app/developers).

## What is new

The submission period opened on 14 December 2026 at 16:00 UTC. The last commit before it is [`da7d151`](https://github.com/ometere123/clearing-protocol/commit/da7d151). No commit date has been changed.

**Existed before:** the Standard contract, the optimizer and its checker, the SDK, the API, a first website, and a first USDC settlement on Testnet.

**Built since then:**
- The whole Private mode: circuit, proof checker, three contracts, the page, and ten attacks refused on Testnet.
- Settlements signed with real wallet extensions, due dates and priorities for debts, CSV import that continues after an error, and refusal of expired approvals.
- Checks of a finished settlement, on a page and on the command line, that trust only known contracts.
- Measured limits of one settlement, networks of 5,000 companies, a replayed week of public USDC payments, the savings report, and a statement for each company.
- One product with both modes, and error messages that say what happened, whether money moved and what to do next.

## Documents

| Read | For |
| --- | --- |
| [EVIDENCE.md](EVIDENCE.md), [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md) | Every claim with its proof; what was tested and what was not |
| [LIMITS.md](LIMITS.md), [SECURITY.md](SECURITY.md) | What it cannot do; threats |
| [docs/BENCHMARKS.md](docs/BENCHMARKS.md), [docs/SCALE.md](docs/SCALE.md) | Against simpler methods; measured sizes |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/RELEASE_RUNBOOK.md](docs/RELEASE_RUNBOOK.md) | How it is built; how it is deployed |
| [docs/PILOT.md](docs/PILOT.md) | The plan for the first test with people |
| [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md), [docs/SUBMISSION.md](docs/SUBMISSION.md) | The film and the submission text |
| [Certificate format](docs/spec/CERTIFICATE_FORMAT.md), [private round](spec/INTERFACE.md) | For developers |

Older plans and logs are in [docs/archive](docs/archive/README.md) and are not kept up to date.

**Use of AI.** An AI coding assistant, Claude, helped write the code, tests and documents. The owner directed the work and is responsible for it.

MIT licence. Dependencies: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
