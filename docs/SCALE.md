# How far Clearing scales

Three different questions have three different answers:

<!-- answers -->
1. **How big a network can the optimizer solve?** 5,000 companies in about 12 to 24 seconds, if every debt may be paid in part. Measured.
2. **How many companies fit in one settlement on Stellar?** 16 companies and 27 debts. Measured. This is today's real limit.
3. **How much less money would move?** It depends on how much of it flows both ways. In the public payments we replayed, from 0.5% to 46.1% of a day.
<!-- end -->

The tables and the numbers in this list are filled in from measured files by `scripts/scale-doc.ts`. CI fails if they differ.

## Measured: the optimizer

`pnpm bench:scale` makes random networks with four debts per company, three networks of each size, and solves each one. One company in three can pay only half of what it owes. The last row repeats the largest size with every paying company limited like that, which is harder. A separate program, written in another language, checks every result and must refuse the same result changed by one unit. All were accepted, and all changed copies were refused.

<!-- optimizer -->
| Companies | Debts | Time to solve (middle of 3) | Slowest | Time to check | Peak memory |
| --- | ---: | ---: | ---: | ---: | ---: |
| 50 | 200 | 0.007 s | 0.011 s | 0.006 s | too short to measure |
| 500 | 2,000 | 0.076 s | 0.082 s | 0.054 s | 6.2 MB |
| 2,000 | 8,000 | 1.521 s | 1.643 s | 0.178 s | 18 MB |
| 5,000 | 20,000 | 11.514 s | 11.682 s | 0.869 s | 41.8 MB |
| 5,000, every payer limited to half | 20,000 | 24.329 s | 25.271 s | 0.589 s | 41.3 MB |
<!-- end -->

<!-- machine -->
Machine: Intel(R) Xeon(R) Processor @ 2.10GHz, 16 GB of memory, linux 6.18.44-fc-v5705. The solver uses one core. Measured on 2026-12-23.
<!-- end -->

**Every debt in these networks may be paid in part.** A debt marked "all or nothing" is much harder. Up to eight of them in one network are solved with proof. With more, the optimizer gives a possible plan but no proof that it is the best one, and Clearing never settles such a plan.

These are generated networks, not real companies. This is the native program; the hosted API runs the same code as WebAssembly, accepts at most 256 KB per request, and was measured up to 50 companies and 125 debts ([performance notes](https://github.com/ometere123/clearing-protocol/blob/3fd2a7746c87a9551add89d90ced9a67a18b8845/docs/archive/PERFORMANCE.md)). A network of 5,000 companies can be solved, but it **cannot be settled** in one transaction today.

## Measured: one settlement on Stellar

`pnpm bench:chain` settles networks of growing size with the real contract, each one twice on local Stellar networks. The first network has raised limits, so that even the biggest ones can be measured. The second has all of Testnet's own limits. "Fits Testnet" means that the settlement really went through on the second one. On Testnet itself, the limit was reached on 23 December 2026: 16 companies and 27 debts settled in [one transaction](https://stellar.expert/explorer/testnet/tx/3c669fe4a80471d686b64493219520ae31fe3335a416fab3bd21ef5981d5b764) of 120,756 bytes ([evidence](../evidence/testnet/settlement-16x27.json)).

<!-- chain -->
| Companies | Debts | Event data, bytes (limit 16,384) | Transaction size, bytes (limit 132,096) | Instructions, millions (limit 400) | Entries written (limit 200) | Fits Testnet |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 3 | 6 | 2,644 | 9,952 | 8.4 | 12 | yes |
| 8 | 16 | 8,780 | 41,420 | 26.7 | 33 | yes |
| 12 | 24 | 12,724 | 80,548 | 45.2 | 49 | yes |
| 13 | 26 | 14,380 | 92,520 | 50.8 | 53 | yes |
| 14 | 28 | 15,500 | 105,116 | 56.4 | 57 | yes |
| 15 | 29 | 16,328 | 116,276 | 61.0 | 60 | yes |
| 15 | 30 | 16,084 | 118,336 | 61.9 | 61 | yes |
| 16 | 16 | 13,068 | 94,924 | 49.9 | 49 | yes |
| 16 | 27 | 16,280 | 120,884 | 62.1 | 60 | yes |
| 16 | 28 | 16,572 | 123,244 | 63.4 | 61 | **no** |
| 16 | 31 | 17,448 | 130,324 | 67.0 | 64 | **no** |
| 16 | 32 | 17,740 | 132,684 | 68.2 | 65 | **no** |
| 20 | 40 | 22,220 | 197,324 | 94.7 | 81 | **no** |
<!-- end -->

**Why it stops there.** Two limits are close together:

- **Event data.** The contract writes an event for every debt, and every payment writes two. Stellar allows 16,384 bytes of events in one transaction. With 16 companies, of which 15 pay, this limit is reached first, after 27 debts.
- **Transaction size.** Every company signs the full plan: every debt, every company and every payment. So the transaction holds one copy of the plan for each company, plus one.

The contract itself accepts at most 16 companies and 32 debts. When fewer companies have to pay, there are fewer events, and up to 32 debts can fit. The API works out both sizes and refuses a plan that is too big before anyone is asked to sign. Its formulas are in `packages/stellar/src/plan.ts` and equal every measurement above to the byte.

**Spending budgets.** A company can set a budget for a period. The contract then writes down what each paying company with a budget has spent, which adds 116 bytes to the transaction. With 16 companies, 27 debts still fit. The very largest plan, with 32 debts, fits only without budgets. The API checks this too.

<!-- budgets -->
| Companies | Debts | Payments | Companies that pay and have a spending budget | Transaction size, bytes (limit 132,096) | Fits Testnet |
| --- | ---: | ---: | ---: | ---: | ---: |
| 16 | 27 | 15 | 14 | 122,508 | yes |
| 16 | 32 | 11 | 0 | 132,012 | yes |
| 16 | 32 | 11 | 11 | 133,288 | **no** |
<!-- end -->

An earlier version of this document said 31 debts. That was wrong: we had not measured event data.

A **Private** round is always exactly 3 companies in a circle. Its circuit is built for that shape.

## Estimated: signing a hash of the plan

**Designed, not built.** Each company would sign a 32-byte hash of the plan instead of the plan itself. Its own app would rebuild the plan and check every field before the wallet opens. The transaction would then hold the plan once.

This estimate uses the measured size of each part. It has not been tested, and the real design may need more room.

<!-- hash -->
| Companies | Debts | Signing the full plan, bytes | Signing a hash, bytes | Event data, bytes (limit 16,384) |
| --- | ---: | ---: | ---: | ---: |
| 14 | 28 | 105,116 | 20,948 | 15,500 |
| 16 | 32 | 132,684 | 23,820 | 17,740 |
| 24 | 48 | 274,636 | 35,308 | 26,700 |
| 32 | 64 | 467,276 | 46,796 | 35,660 |
| 40 | 80 | 710,604 | 58,284 | 44,620 |
<!-- end -->

**So signing a hash is not enough by itself.** It makes the transaction much smaller, but it does not change the event data, which is already the first limit.

<!-- hash_limit -->
With two debts for each company, the event data is full at 14 companies. With one debt for each, at 20.
<!-- end -->

To settle for more companies, the contract would also have to write fewer or shorter events. That is a new contract. We have not designed it yet.

A larger network would have to be split into several settlements. Splitting loses the savings from debt circles that cross the groups. We have not measured how much.

## Measured: a week of public USDC payments

**These are payments that already happened, not confirmed debts.** Nobody agreed to net them. The replay asks one question: if each day's payments between known institutions had been netted, how much less USDC would have moved? It assumes every company could pay its share, because their balances and rules are not public.

<!-- flow_source -->
2,758 payments, 2026-12-16 and the 6 days after it, from 352 public accounts under 146 names. Each of these accounts was read completely.
<!-- end -->

<!-- flow -->
| Day (UTC) | Payments | Institutions | Paid separately, USDC | Netting each pair (less cash moved) | Clearing (less cash moved) |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2026-12-16 | 427 | 7 | 124,924,390 | 99,383,341 (20.4%) | 99,381,755 (20.4%) |
| 2026-12-17 | 443 | 7 | 27,200,241 | 27,199,571 (0.0%) | 24,449,823 (10.1%) |
| 2026-12-18 | 482 | 8 | 30,008,277 | 30,006,645 (0.0%) | 23,830,090 (20.6%) |
| 2026-12-19 | 258 | 9 | 3,042,868 | 3,041,205 (0.1%) | 3,027,257 (0.5%) |
| 2026-12-20 | 342 | 7 | 8,573 | 7,759 (9.5%) | 4,619 (46.1%) |
| 2026-12-21 | 438 | 8 | 24,176,422 | 24,172,779 (0.0%) | 20,187,287 (16.5%) |
| 2026-12-22 | 368 | 8 | 11,790,132 | 11,788,694 (0.0%) | 11,098,054 (5.9%) |
| **All seven days as one batch** | 2,758 | 12 | 221,150,904 | 30,850,264 (86.0%) | 30,639,586 (86.1%) |
<!-- end -->

Read this table with care:

- This shows what netting could save, not what one Clearing settlement can do today. Most of these days would need several settlements, or the payments would first have to be added up.
- About 93% of the money is between Binance and Circle, the company that issues USDC. That is probably USDC being bought and redeemed, not companies paying each other for goods or services.
- For the whole week, netting only that pair already gives almost all of the saving. Clearing adds about 0.1 percentage points to it.
- On some days the money flowed one way, and netting cancelled almost nothing.
- The names come from the public directory of StellarExpert. Some companies have more than one name there, and some names are services rather than institutions. Accounts that the directory does not name, and smart contract accounts, are not included.

<!-- one_settlement -->
On a single day there were 258 to 482 payments. One settlement holds 27 debts for certain. Added up first, so that all payments from one institution to another become one debt, a day has 10 to 13 debts and the whole week has 21.
<!-- end -->

Without the issuer, the sample is small but closer to companies paying each other:

<!-- flow_without_issuer -->
| Day (UTC) | Payments | Institutions | Paid separately, USDC | Netting each pair (less cash moved) | Clearing (less cash moved) |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2026-12-16 | 17 | 5 | 33,552 | 31,912 (4.9%) | 31,555 (6.0%) |
| 2026-12-17 | 33 | 6 | 219,972 | 219,972 (0.0%) | 160,045 (27.2%) |
| 2026-12-18 | 18 | 7 | 43,674 | 43,324 (0.8%) | 40,836 (6.5%) |
| 2026-12-19 | 18 | 8 | 41,115 | 39,672 (3.5%) | 39,365 (4.3%) |
| 2026-12-20 | 15 | 6 | 6,251 | 5,493 (12.1%) | 2,493 (60.1%) |
| 2026-12-21 | 15 | 6 | 16,395 | 13,032 (20.5%) | 11,815 (27.9%) |
| 2026-12-22 | 16 | 6 | 23,059 | 22,151 (3.9%) | 17,632 (23.5%) |
| **All seven days as one batch** | 132 | 10 | 384,019 | 307,063 (20.0%) | 255,528 (33.5%) |
<!-- end -->

Here Clearing cancelled more than netting pairs on every day, because some of the money passed through a company on its way to another, which netting pairs cannot see. The amounts are small, so this shows the effect, not a market.

An older one-day sample of 336 payments, published by SetOff, cancelled 3.9% (`benchmarks/mainnet-day-comparison.json`). The way of choosing institutions is also theirs. To repeat ours: `pnpm bench:flow --check` recomputes the results from the saved payments, and `scripts/fetch-usdc-payments.mts` collects the payments again.

## What we do not claim

- Clearing is not at the scale of CLS, Coupa or Cycles, and nothing here compares it with them.
- No real company has used it to settle real debts.
- The savings above are not a forecast for any customer.
