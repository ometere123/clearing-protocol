# Clearing against simpler ways to settle

Every method gets exactly the same companies, debts, cash and limits. All of it is made up. Nothing here is a real debt, and nothing here shows that a company would save money.

**How it is kept fair.** A separate checker holds every method to the same rules. If a method's plan breaks a limit, its smallest or least urgent debts are dropped until it fits, because nobody could have carried out the first plan. The four simple methods are our own models of common practice, not other companies' products. A person who negotiates by hand could do better than they do.

**Cleared is not saved.** "Cash moved" is what has to change hands. Less of it means that less money must be ready at one time. It is not a cost saving.

## Seven small cases

Written by `pnpm bench:same`. Hosted checks fail if these tables differ from what the program prints.

<!-- same-input -->
### 1. The example: a circle, and A may spend 20

B and C each want to receive at least 10. The simple methods do not know that rule, so their plans had to be dropped completely. Case 2 is the same without it. 240 is owed. **Clearing clears 210 more than the best of the others.**

| Method | Cleared | Cash moved | Still open | Payments | Its first plan broke a limit |
| --- | ---: | ---: | ---: | ---: | --- |
| Pay every debt from own cash | 0 | 0 | 240 | 0 | yes, so debts were dropped |
| Pay one by one, reuse what comes in | 0 | 0 | 240 | 0 | yes, so debts were dropped |
| Net each pair of companies | 0 | 0 | 240 | 0 | yes, so debts were dropped |
| Net the whole group, no optimizer | 0 | 0 | 240 | 0 | yes, so debts were dropped |
| **Clearing** | 210 | 20 | 30 | 2 | no |

### 2. The same circle, without the minimums for B and C

A may still spend only 20. 240 is owed. **Clearing clears the same, and moves 200 less cash.**

| Method | Cleared | Cash moved | Still open | Payments | Its first plan broke a limit |
| --- | ---: | ---: | ---: | ---: | --- |
| Pay every debt from own cash | 20 | 20 | 220 | 1 | no |
| Pay one by one, reuse what comes in | 220 | 220 | 20 | 11 | no |
| Net each pair of companies | 0 | 0 | 240 | 0 | yes, so debts were dropped |
| Net the whole group, no optimizer | 0 | 0 | 240 | 0 | yes, so debts were dropped |
| **Clearing** | 220 | 20 | 20 | 1 | no |

### 3. The same circle, and everyone has enough cash

No limit matters here. 240 is owed. **No benefit: a simpler method gives the same result.**

| Method | Cleared | Cash moved | Still open | Payments | Its first plan broke a limit |
| --- | ---: | ---: | ---: | ---: | --- |
| Pay every debt from own cash | 240 | 240 | 0 | 3 | no |
| Pay one by one, reuse what comes in | 240 | 240 | 0 | 3 | no |
| Net each pair of companies | 240 | 240 | 0 | 3 | no |
| Net the whole group, no optimizer | 240 | 40 | 0 | 2 | no |
| **Clearing** | 240 | 40 | 0 | 2 | no |

### 4. Two companies that owe each other

Netting one pair is all there is to do. 170 is owed. **No benefit: a simpler method gives the same result.**

| Method | Cleared | Cash moved | Still open | Payments | Its first plan broke a limit |
| --- | ---: | ---: | ---: | ---: | --- |
| Pay every debt from own cash | 170 | 170 | 0 | 2 | no |
| Pay one by one, reuse what comes in | 170 | 170 | 0 | 2 | no |
| Net each pair of companies | 170 | 30 | 0 | 1 | no |
| Net the whole group, no optimizer | 170 | 30 | 0 | 1 | no |
| **Clearing** | 170 | 30 | 0 | 1 | no |

### 5. A chain, and only the first company has cash

A owes B, and B owes C. 180 is owed. **Clearing clears the same, and moves 60 less cash.**

| Method | Cleared | Cash moved | Still open | Payments | Its first plan broke a limit |
| --- | ---: | ---: | ---: | ---: | --- |
| Pay every debt from own cash | 60 | 60 | 120 | 1 | no |
| Pay one by one, reuse what comes in | 120 | 120 | 60 | 2 | no |
| Net each pair of companies | 0 | 0 | 180 | 0 | yes, so debts were dropped |
| Net the whole group, no optimizer | 0 | 0 | 180 | 0 | yes, so debts were dropped |
| **Clearing** | 120 | 60 | 60 | 1 | no |

### 6. One company pays three others

Nothing flows back, so there is nothing to cancel. 90 is owed. **No benefit: a simpler method gives the same result.**

| Method | Cleared | Cash moved | Still open | Payments | Its first plan broke a limit |
| --- | ---: | ---: | ---: | ---: | --- |
| Pay every debt from own cash | 90 | 90 | 0 | 3 | no |
| Pay one by one, reuse what comes in | 90 | 90 | 0 | 3 | no |
| Net each pair of companies | 90 | 90 | 0 | 3 | no |
| Net the whole group, no optimizer | 90 | 90 | 0 | 3 | no |
| **Clearing** | 90 | 90 | 0 | 3 | no |

### 7. Six companies, two of them short of cash

Two circles that share company C, and one debt that leaves them. 550 is owed. **Clearing clears the same, and moves 480 less cash.**

| Method | Cleared | Cash moved | Still open | Payments | Its first plan broke a limit |
| --- | ---: | ---: | ---: | ---: | --- |
| Pay every debt from own cash | 155 | 155 | 395 | 5 | no |
| Pay one by one, reuse what comes in | 530 | 530 | 20 | 12 | no |
| Net each pair of companies | 270 | 270 | 280 | 4 | yes, so debts were dropped |
| Net the whole group, no optimizer | 270 | 35 | 280 | 3 | yes, so debts were dropped |
| **Clearing** | 530 | 50 | 20 | 5 | no |
<!-- end -->

## 718 larger made-up networks

From 3 to 50 companies, made by `scripts/benchmark.ts`. All rows are in [benchmarks/RESULTS.md](../benchmarks/RESULTS.md).

| Against | Clearing cleared more | The same | Clearing cleared less |
| --- | ---: | ---: | ---: |
| Pay one by one, reuse what comes in | 271 | **447** | 0 |
| Net each pair of companies | 307 | **411** | 0 |
| Net the whole group, no optimizer | 307 | **411** | 0 |

So in more than half of these networks the optimizer cleared nothing extra. When it cleared the same as netting the whole group, it also moved the same cash. **It helps when companies are short of cash or set limits.** In 82 more networks no plan could respect every limit, and Clearing said so.

"More" counts each network's priorities as well as its amounts.

## Real payments

We also replayed a week of public USDC payments between named companies. These are payments, not debts. Netting pairs gave nearly the same result as netting the whole group. The numbers are in [SCALE.md](SCALE.md#measured-a-week-of-public-usdc-payments).

## Capacity: three different numbers

| | Largest that worked | Largest that failed | Where it was measured |
| --- | --- | --- | --- |
| **Finding the plan** (no blockchain) | 5,000 companies, 20,000 debts, middle of 3 runs 11.5 s; 24.3 s with tight limits | Not reached. More than eight all-or-nothing debts: no proof of the best plan | One machine, made-up networks |
| **Settling, Standard** | 16 companies, 27 debts | 16 companies, 28 debts | Testnet, and a local network with Testnet's limits |
| **Settling, Private** | 3 companies, 3 debts, always | Any other shape | The circuit is built for three |

Hardware, number of runs, slowest times and the failed sizes are in [SCALE.md](SCALE.md).

## Work for each company

| | Standard | Private |
| --- | --- | --- |
| Before settling | Sign in, set limits, add or accept each debt | Join, propose one debt, accept one debt, set limits: 4 confirmations |
| To settle | 1 approval | 1 approval |
| Three companies in total | Depends on the number of debts | **15 confirmations** |

Fifteen is a lot for one round. The contracts need all of them today. The demo at `/private` uses throwaway keys, so a visitor confirms nothing.
