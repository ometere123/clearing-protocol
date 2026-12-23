# Submission text

**Name:** Clearing
**One line:** Payment companies that owe each other cancel what they can and pay only the difference, in one Stellar transaction. Amounts can be public or hidden.
**Live:** https://the-clearing-protocol.vercel.app
**Code:** https://github.com/ometere123/clearing-protocol
**Contracts (Testnet):** Standard `CBYTDWS4P7RJR73UTXCF23FZ5HESZIQ7HG655Z3RWJZ2ODQABTQGBTSW`, Private `CCZPO7LP6V74WFTSC62UO5WZNSB76CQN6V4W3PE24XAD44VQCDGBL6KT`

## The problem

A owes B, B owes C, and C owes A. Nobody has the cash to go first, so everybody waits. Payment companies handle this today by keeping money ready with each partner.

## What it does

Every company sets its own limits. Clearing finds the plan that cancels the most debt within all of them, and proves that no plan does better. Each company signs that exact plan. Then it settles at once, or not at all. In the example 240 is owed, 210 is cleared, 20 moves in cash and 30 stays open. The best simple method we modelled clears 120 with the same 20.

## Working product

- Both modes run on Stellar Testnet. No wallet is needed to try them.
- Three companies with real wallet extensions settled in Circle's Testnet USDC: `b3b5c26d8a8b8403b4bc15dc276326cba0d8765e39076f57176888975e8d8a9d`.
- 16 companies and 27 debts settled in one transaction: `3c669fe4a80471d686b64493219520ae31fe3335a416fab3bd21ef5981d5b764`.
- A private round settled in Circle's Testnet USDC: `b8ffd567c81e7442bb1e95504944747573970ca4d1064a07e7c4014707e55b1f`.
- What stays open goes into the next Standard round.

## What is different

Clearing is not the first netting project on Stellar. In the others we read, we have not seen:

- each company's own limits (most it will spend, balance it keeps, least it must receive) solved exactly;
- a certificate that the plan is the best one, or that no plan can work, checked by a separate program;
- a round settled from a zero-knowledge proof, without publishing debts or limits.

Others are ahead in places: Nodus settled 20 businesses on Testnet and has passkeys, and Cycles has published research. The full comparison is in the README.

## Market

- **First users:** payment companies and Stellar anchors that pay each other in both directions.
- **Who decides:** the head of treasury. **Who uses it:** the settlement team.
- **Way in:** load past debts into the savings report. The file stays in the browser. Then one round with two partners.
- **What we do not know:** we have interviewed nobody and have no customers. In more than half of 718 made-up networks the optimizer cleared no more than simple netting. It helps when cash is short or limits matter.

## Why Stellar

One transaction can hold the signature of every company, and all of it happens or none of it. USDC is there, and contracts can check the proof. No company holds the others' money.

## Code

- The contracts check every limit again, whatever the optimizer says.
- The optimizer is compared with trying every plan, and checked by a separate program in another language.
- `pnpm reproduce` checks everything from a clean copy and settles a private round.

## Built during the event

The last commit before 14 December 2026, 16:00 UTC is `da7d151`. It had the Standard contract, optimizer, checker, SDK, API and a first site. Built after it: all of Private mode, settlements with real wallets, due dates and CSV import, the independent settlement check, the 16-company settlement, the measured limits, the savings report, the company statement and the merged product.

## Use of AI

An AI coding assistant, Claude, helped write the code, tests and documents. The owner directed the work and is responsible for it.

## Limits

Testnet only. Not audited. Standard holds 16 companies and 27 debts in one settlement. Private is for exactly three companies, the coordinator sees the amounts, and its keys were made by one person for a demo. Only the Varial wallet was tested.
