# Submission text

**Name:** Clearing
**One line:** Three companies settle their debts. Stellar verifies it was the best possible deal, without seeing what they owed.
**Live:** https://the-clearing-protocol.vercel.app
**Code:** https://github.com/ometere123/clearing-protocol
**Contracts (Testnet):** Private `CCZPO7LP6V74WFTSC62UO5WZNSB76CQN6V4W3PE24XAD44VQCDGBL6KT` (settlement), `CB5EKLV2ZFCGTWNNCIFDWSVS2TIGSXW4MHPQNOQNINVUI4SZGUAUD62D` (proof checker), `CBGC6RZQM5KIZHABOOVM3BJR37WMLM3VYERMMI4YJOLLN4IPYXJFQFLX` (shows one debt). Standard `CBYTDWS4P7RJR73UTXCF23FZ5HESZIQ7HG655Z3RWJZ2ODQABTQGBTSW`

## The problem

Acacia, Baobab and Cedar are three made-up payment companies. They pay out for each other's customers, so they owe each other in a circle: Acacia owes Baobab, Baobab owes Cedar, and Cedar owes Acacia. Each company waits to be paid before it pays, although most of that debt could simply cancel. Payment companies handle this today by keeping money ready with each partner. To cancel the circle, someone has to see all the numbers, and no company wants to publish what it owes.

## What it does

Each company declares its own limits: the most it will spend, the balance it keeps, the least it must receive. The debts and limits go to Stellar as commitments and encrypted copies, never as plain amounts. The browser that opens the round, the coordinator, sees all the amounts, finds the best plan and makes a zero-knowledge proof. "Best" means the most debt cleared within the limits each company declared. All three companies sign. The contract verifies the proof, works out the payments from the proven numbers, and pays all of them in one transaction, or none.

In the example 240 is owed, 210 is cleared, 20 moves in cash and 30 stays open. The public sees two payments of 10.

**Standard mode** is for larger groups, with public amounts: up to 16 companies and 27 debts in one settlement.

## Working product

- **Private:** open https://the-clearing-protocol.vercel.app/private/recorded for a finished round, or settle your own at /private with no wallet. Three scripted runs on the live site took 68, 73 and 80 seconds, with three attacks refused on the way.
- Three separate wallet extensions settled a private round: `f128379b60d996eb8f7c321e953f4ca7d37ee93b3e386cba1d6228125e8909c5`. One settled in Circle's Testnet USDC, by a script: `b8ffd567c81e7442bb1e95504944747573970ca4d1064a07e7c4014707e55b1f`.
- The live contracts refuse ten attacks, such as a changed payment, a bad proof and a missing signature. `pnpm reproduce` sends them all again.
- **Standard:** three wallets settled in USDC: `b3b5c26d8a8b8403b4bc15dc276326cba0d8765e39076f57176888975e8d8a9d`. 16 companies and 27 debts settled in one transaction: `3c669fe4a80471d686b64493219520ae31fe3335a416fab3bd21ef5981d5b764`.

## What is different

The contract verifies a proof that the hidden plan clears the most debt possible within each company's limits. We have not seen this in another Stellar project.

**It uses both parts of Stellar's X-Ray upgrade (Protocol 25).** The BN254 functions check the proof that settles every private round, with the faster multiplication from Protocol 26. The Poseidon function confirms one remaining debt: a company sends an auditor a private link, a contract on Stellar confirms the amount, and the other debts stay hidden.

Clearing is not the first netting project on Stellar, and others are ahead in places: one has settled 20 businesses on Testnet, some have passkeys, and there is published research on private netting of many companies. The full comparison is in `docs/COMPARISON.md`.

## Market

For payment companies and Stellar anchors that owe each other. Today they keep idle cash with each partner, or net one partner at a time, and a pair can't see a circle. Clearing settles the whole circle without publishing the amounts.

- **Who decides, we assume:** the head of treasury. **Who uses it:** the settlement team.
- **Way in:** load past debts into the savings report. The file stays in the browser. Then one round with two partners.
- **When it helps:** when cash is short or limits matter. In more than half of 718 made-up networks the optimizer cleared no more than simple netting.

## Why Stellar

One transaction can hold the signature of every company, and all of it happens or none of it. USDC is there, and contracts can check the proof. No company holds the others' money.

## Code

- The Standard contract checks every limit again, whatever the optimizer says. In Private mode the proof does that, with the balances each company declares.
- On small networks the optimizer is compared with trying every plan. Every plan is checked by a separate program in another language.
- `pnpm reproduce` checks everything from a clean copy and settles a private round.

## Built during the event

The last commit before 14 December 2026, 16:00 UTC is `da7d151`. It had the Standard contract, optimizer, checker, SDK, API and a first site. Built after it: **all of Private mode**, settlements with real wallets, due dates and CSV import, the independent settlement check, the 16-company settlement, the measured limits, the savings report, the company statement and the merged product. Private mode was first built in a separate repository, `clearing-confidential` (first commit of its contracts: `35ab147`, 20 December), and merged here with its history.

## Limits

Testnet only. Not audited. Private is for exactly three companies and whole token amounts, the coordinator sees the amounts, the payments are public, a public payment can equal a limit, and one person made its keys for a demo. Each company declares its own balance; if a payer holds too little, nothing settles. Standard does not check on Stellar that the plan is the best one; a separate checker does. One Standard settlement holds 16 companies and 27 debts for certain. Only the Varial wallet was tested.
