# How far Clearing scales

Three different questions have three different answers:

1. **How big a network can the optimizer solve?** 5,000 companies in about 11 seconds. Measured.
2. **How many companies fit in one settlement on Stellar?** 16 companies and 31 debts. Measured. This is today's real limit.
3. **How much money would netting save?** It depends on how much of the money flows both ways. In the public payments we replayed, from under 1% to over 60% of a day.

The tables are filled in from measured files by `scripts/scale-doc.ts`. CI fails if they differ.

## Measured: the optimizer

`pnpm bench:scale` makes random networks with four debts per company, three networks of each size, and solves each one. One company in three can pay only half of what it owes. A separate program, written in another language, checks every result and must refuse the same result changed by one unit. All were accepted, and all changed copies were refused.

<!-- optimizer -->
| Companies | Debts | Time to solve (middle of 3) | Slowest | Time to check | Peak memory |
| --- | ---: | ---: | ---: | ---: | ---: |
| 50 | 200 | 0.008 s | 0.013 s | 0.005 s | too short to measure |
| 500 | 2,000 | 0.062 s | 0.063 s | 0.044 s | 6.2 MB |
| 2,000 | 8,000 | 1.575 s | 1.636 s | 0.226 s | 18.1 MB |
| 5,000 | 20,000 | 11.154 s | 11.462 s | 0.826 s | 41.7 MB |
<!-- end -->

<!-- machine -->
Machine: Intel(R) Xeon(R) Processor @ 2.10GHz, 16 GB of memory, linux 6.18.44-fc-v5705. The solver uses one core. Measured on 2026-12-23.
<!-- end -->

These are made-up networks, not real companies. This is the native program; the hosted API runs the same code as WebAssembly, accepts at most 256 KB per request, and was measured up to 50 companies and 125 debts ([performance notes](PERFORMANCE.md)). A network of 5,000 companies can be solved, but it **cannot be settled** in one transaction today.

## Measured: one settlement on Stellar

`pnpm bench:chain` settles networks of growing size with the real contract. It uses a local Stellar network with raised limits, because Testnet refuses the biggest ones, and compares each with the limits read from Testnet. On Testnet itself the largest settlement we made had 12 companies and 13 debts ([evidence](../evidence/testnet/scenarios-merged.json)). Its 58,884 bytes are exactly what the size formula in `packages/stellar/src/plan.ts` gives.

<!-- chain -->
| Companies | Debts | Transaction size, bytes (limit 132,096) | Of the limit | Instructions, millions (limit 400) | Entries written (limit 200) | Fits Testnet |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 3 | 6 | 9,952 | 7.5% | 8.4 | 12 | yes |
| 8 | 16 | 41,420 | 31.4% | 26.7 | 33 | yes |
| 12 | 24 | 80,548 | 61.0% | 45.2 | 49 | yes |
| 16 | 16 | 94,924 | 71.9% | 49.9 | 49 | yes |
| 16 | 24 | 113,804 | 86.2% | 58.7 | 57 | yes |
| 16 | 28 | 123,244 | 93.3% | 63.5 | 61 | yes |
| 16 | 30 | 127,964 | 96.9% | 65.8 | 63 | yes |
| 16 | 31 | 130,324 | 98.7% | 67.0 | 64 | yes |
| 16 | 32 | 132,684 | 100.4% | 68.2 | 65 | **no** |
| 20 | 40 | 197,324 | 149.4% | 94.7 | 81 | **no** |
<!-- end -->

**Why it stops at 16 companies.** Every company signs the full plan: every debt, every company and every payment. So the transaction holds one copy of the plan for each company, plus one. More companies means more copies, and each copy is longer. The transaction is full long before Stellar's other limits are reached.

The contract accepts 32 debts, but with 16 companies the 32nd debt makes the transaction 588 bytes too big. The API now refuses such a plan before anyone is asked to sign.

A **Private** round is always exactly 3 companies in a circle. Its circuit is built for that shape.

## Estimated: signing a hash of the plan

**Designed, not built.** Each company would sign a 32-byte hash of the plan instead of the plan itself. Its own app would rebuild the plan and check every field before the wallet opens. The transaction would then hold the plan once.

This estimate uses the measured size of each part. It has not been tested, and the real design may need more room.

<!-- hash -->
| Companies | Debts | Signing the full plan, bytes | Signing a hash, bytes | Entries written (limit 200) |
| --- | ---: | ---: | ---: | ---: |
| 16 | 32 | 132,684 | 23,820 | 65 |
| 24 | 48 | 274,636 | 35,308 | 97 |
| 32 | 64 | 467,276 | 46,796 | 129 |
| 40 | 80 | 710,604 | 58,284 | 161 |
| 49 | 98 | 1,044,936 | 71,208 | 197 |
| 50 | 100 | 1,086,044 | 72,644 | 201 |
<!-- end -->

If that holds, the next limit is the number of ledger entries one transaction may write. That would allow about 49 companies with two debts each.

A larger network would have to be split into several settlements. Splitting loses the savings from debt circles that cross the groups. We have not measured how much.

## Measured: a week of public USDC payments

**These are payments that already happened, not confirmed debts.** Nobody agreed to net them. The replay asks one question: if each day's payments between known institutions had been netted, how much less USDC would have moved? It assumes every company could pay its share, because their balances and rules are not public.

<!-- flow_source -->
2,758 payments, 2026-12-16 and the 6 days after it, from 352 public accounts of 146 institutions. Every account was read completely.
<!-- end -->

<!-- flow -->
| Day (UTC) | Payments | Institutions | Paid separately, USDC | Netting each pair (saved) | Clearing (saved) |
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

- About 93% of the money is between Binance and Circle, the company that issues USDC. That is probably USDC being bought and redeemed, not companies paying each other for goods or services.
- For the whole week, netting only that pair already gives almost all of the saving. Clearing adds about 0.1 percentage points to it.
- On some days the money flowed one way, and netting saved almost nothing.

Without the issuer, the sample is small but closer to companies paying each other:

<!-- flow_without_issuer -->
| Day (UTC) | Payments | Institutions | Paid separately, USDC | Netting each pair (saved) | Clearing (saved) |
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

Here Clearing saved more than netting pairs on every day, because some of the money passed through a company on its way to another, which netting pairs cannot see. The amounts are small, so this shows the effect, not a market.

An older one-day sample of 336 payments, published by SetOff, saved 3.9% (`benchmarks/mainnet-day-comparison.json`). The way of choosing institutions is also theirs. To repeat ours: `pnpm bench:flow --check` recomputes the results from the saved payments, and `scripts/fetch-usdc-payments.mts` collects the payments again.

## What we do not claim

- Clearing is not at the scale of CLS, Coupa or Cycles, and nothing here compares it with them.
- No real company has used it to settle real debts.
- The savings above are not a forecast for any customer.
