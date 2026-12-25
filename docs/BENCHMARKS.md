# Clearing against simpler ways to settle

Every method gets exactly the same companies, debts, cash and limits. All of them are example companies, and the larger groups are generated networks. Nothing here is a real debt, and nothing here shows that a company would save money.

**How it is kept fair.** A separate checker holds every method to the same rules. If a netting plan breaks a limit, it gets the better of two repairs: drop whole debts, or clear the same share of every debt. Payments between pairs are put in an order in which every payer has the money at that moment. "No plan it can carry out" means that nothing worked. The five simple methods are our own models of common practice, not other companies' products. A person who negotiates by hand could do better than they do.

**Cleared is not saved.** "Cash moved" adds up every payment, so the same money can be counted many times. Moving less does not mean that less money was needed. For that, read "Cash needed to start". Neither is a cost saving. Paying one by one, and using each payment again as it comes in, often reaches the same result with the same cash. It takes more payments, in the right order, and nothing makes the others keep to it.

**The row "Our optimizer, told only the spending limits"** shows what an optimizer gives without the rules for the least a company must receive. It matches Clearing in six of the seven cases.

## Seven small cases

Written by `pnpm bench:same`. Hosted checks fail if these tables differ from what the program prints.

<!-- same-input -->
### 1. The example: a circle, and A may spend 20

B and C each want to receive at least 10. Case 2 is the same without that rule. 240 is owed. **Clearing clears 90 more than the best simple method.**

| Method | Cleared | Still open | Cash needed to start | Cash moved | Payments | How it kept the limits |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Pay every debt from own cash | 0 | 240 | 0 | 0 | 0 | no plan it can carry out |
| Pay one by one, reuse what comes in | 0 | 240 | 0 | 0 | 0 | no plan it can carry out |
| Net each pair of companies | 0 | 240 | 0 | 0 | 0 | no plan it can carry out |
| Net the whole group, no optimizer | 120 | 120 | 20 | 20 | 2 | cleared 50% of every debt |
| Cancel circles only, use no cash | 0 | 240 | 0 | 0 | 0 | no plan it can carry out |
| Our optimizer, told only the spending limits | 0 | 240 | 0 | 0 | 0 | no plan it can carry out |
| **Clearing** | 210 | 30 | 20 | 20 | 2 | as planned |

### 2. The same circle, without the minimums for B and C

A may still spend only 20. 240 is owed. **Clearing clears the same as the best simple method and needs the same cash to start. It moves 200 less, in fewer payments.**

| Method | Cleared | Still open | Cash needed to start | Cash moved | Payments | How it kept the limits |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Pay every debt from own cash | 20 | 220 | 20 | 20 | 1 | as planned |
| Pay one by one, reuse what comes in | 220 | 20 | 20 | 220 | 11 | as planned |
| Net each pair of companies | 48 | 192 | 20 | 48 | 3 | cleared 20% of every debt |
| Net the whole group, no optimizer | 120 | 120 | 20 | 20 | 2 | cleared 50% of every debt |
| Cancel circles only, use no cash | 180 | 60 | 0 | 0 | 0 | as planned |
| Our optimizer, told only the spending limits | 220 | 20 | 20 | 20 | 1 | as planned |
| **Clearing** | 220 | 20 | 20 | 20 | 1 | as planned |

### 3. The same circle, and everyone has enough cash

No limit matters here. 240 is owed. **No benefit: a simpler method gives the same result.**

| Method | Cleared | Still open | Cash needed to start | Cash moved | Payments | How it kept the limits |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Pay every debt from own cash | 240 | 0 | 240 | 240 | 3 | as planned |
| Pay one by one, reuse what comes in | 240 | 0 | 40 | 240 | 7 | as planned |
| Net each pair of companies | 240 | 0 | 100 | 240 | 3 | as planned |
| Net the whole group, no optimizer | 240 | 0 | 40 | 40 | 2 | as planned |
| Cancel circles only, use no cash | 180 | 60 | 0 | 0 | 0 | as planned |
| Our optimizer, told only the spending limits | 240 | 0 | 40 | 40 | 2 | as planned |
| **Clearing** | 240 | 0 | 40 | 40 | 2 | as planned |

### 4. Two companies that owe each other

Netting one pair is all there is to do. 170 is owed. **No benefit: a simpler method gives the same result.**

| Method | Cleared | Still open | Cash needed to start | Cash moved | Payments | How it kept the limits |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Pay every debt from own cash | 170 | 0 | 170 | 170 | 2 | as planned |
| Pay one by one, reuse what comes in | 170 | 0 | 30 | 170 | 7 | as planned |
| Net each pair of companies | 170 | 0 | 30 | 30 | 1 | as planned |
| Net the whole group, no optimizer | 170 | 0 | 30 | 30 | 1 | as planned |
| Cancel circles only, use no cash | 140 | 30 | 0 | 0 | 0 | as planned |
| Our optimizer, told only the spending limits | 170 | 0 | 30 | 30 | 1 | as planned |
| **Clearing** | 170 | 0 | 30 | 30 | 1 | as planned |

### 5. A chain, and only the first company has cash

A owes B, and B owes C. 180 is owed. **Clearing clears the same as the best simple method and needs the same cash to start. It moves 60 less, in fewer payments.**

| Method | Cleared | Still open | Cash needed to start | Cash moved | Payments | How it kept the limits |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Pay every debt from own cash | 60 | 120 | 60 | 60 | 1 | as planned |
| Pay one by one, reuse what comes in | 120 | 60 | 60 | 120 | 2 | as planned |
| Net each pair of companies | 108 | 72 | 60 | 108 | 2 | cleared 60% of every debt |
| Net the whole group, no optimizer | 108 | 72 | 60 | 60 | 2 | cleared 60% of every debt |
| Cancel circles only, use no cash | 0 | 180 | 0 | 0 | 0 | as planned |
| Our optimizer, told only the spending limits | 120 | 60 | 60 | 60 | 1 | as planned |
| **Clearing** | 120 | 60 | 60 | 60 | 1 | as planned |

### 6. One company pays three others

Nothing flows back, so there is nothing to cancel. 90 is owed. **No benefit: a simpler method gives the same result.**

| Method | Cleared | Still open | Cash needed to start | Cash moved | Payments | How it kept the limits |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Pay every debt from own cash | 90 | 0 | 90 | 90 | 3 | as planned |
| Pay one by one, reuse what comes in | 90 | 0 | 90 | 90 | 3 | as planned |
| Net each pair of companies | 90 | 0 | 90 | 90 | 3 | as planned |
| Net the whole group, no optimizer | 90 | 0 | 90 | 90 | 3 | as planned |
| Cancel circles only, use no cash | 0 | 90 | 0 | 0 | 0 | as planned |
| Our optimizer, told only the spending limits | 90 | 0 | 90 | 90 | 3 | as planned |
| **Clearing** | 90 | 0 | 90 | 90 | 3 | as planned |

### 7. Six companies, two of them short of cash

Two circles that share company C, and one debt that leaves them. 550 is owed. **Clearing clears the same as the best simple method and needs the same cash to start. It moves 480 less, in fewer payments.**

| Method | Cleared | Still open | Cash needed to start | Cash moved | Payments | How it kept the limits |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Pay every debt from own cash | 155 | 395 | 155 | 155 | 5 | as planned |
| Pay one by one, reuse what comes in | 530 | 20 | 50 | 530 | 20 | as planned |
| Net each pair of companies | 330 | 220 | 93 | 330 | 7 | cleared 60% of every debt |
| Net the whole group, no optimizer | 330 | 220 | 42 | 42 | 5 | cleared 60% of every debt |
| Cancel circles only, use no cash | 405 | 145 | 0 | 0 | 0 | as planned |
| Our optimizer, told only the spending limits | 530 | 20 | 50 | 50 | 5 | as planned |
| **Clearing** | 530 | 20 | 50 | 50 | 5 | as planned |
<!-- end -->

## 718 larger generated networks

From 3 to 50 companies, made by `scripts/benchmark.ts`. All rows are in [benchmarks/RESULTS.md](../benchmarks/RESULTS.md).

| Against | Clearing better | The same | Clearing worse |
| --- | ---: | ---: | ---: |
| Pay one by one, reuse what comes in | 271 | **447** | 0 |
| Net each pair of companies | 307 | **411** | 0 |
| Net the whole group, no optimizer | 307 | **411** | 0 |
| The same, or clear the same share of every debt, whichever is better | 307 | **411** | 0 |

So in more than half of these networks the optimizer gave nothing extra. When it cleared the same as netting the whole group, it also moved the same cash. **It helps when companies are short of cash or set limits.** In 82 more networks no plan could respect every limit, and Clearing said so.

**What the counts hide:**

- "Better" means by priority, which is what Clearing aims for. In 12 networks, paying one by one cleared more money than Clearing, but less urgent debts.
- The result depends on how the networks are made. In the 400 with enough cash or one central company, every one is a tie. In the 318 with tight cash or minimum receipts, Clearing is better in 307.
- In 70 of those 307, the fairer netting had no plan it could carry out at all.
- "Net each pair" assumes here that all pairs pay at the same moment, which favours it.

## Real payments

We also replayed a week of public USDC payments between named companies. These are payments, not debts. Netting pairs gave nearly the same result as netting the whole group. The numbers are in [SCALE.md](SCALE.md#measured-a-week-of-public-usdc-payments).

## Capacity: three different numbers

| | Largest that worked | Largest that failed | Where it was measured |
| --- | --- | --- | --- |
| **Finding the plan** (no blockchain) | 5,000 companies, 20,000 debts, middle of 3 runs 11.5 s; 24.3 s with tight limits | Not reached. More than eight all-or-nothing debts: no proof of the best plan | One machine, generated networks |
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
