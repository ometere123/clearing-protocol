# How Clearing compares

Clearing is not the first netting project on Stellar. This page compares ways to do it, and names only the closest project outside Stellar. It rests on what other projects' public pages said on 23 to 25 December 2026.

| Way to settle | Who must pay or deposit first | Who holds the money | Each company's own limits | Amounts | Is the plan proven to be the best? |
| --- | --- | --- | --- | --- | --- |
| **Clearing, Private** (3 companies in a circle) | Nobody | Nobody | Spending, reserve and minimum receipt; balances are declared | Hidden from the public; the coordinator sees them | **Yes. The contract verifies a zero-knowledge proof** |
| **Clearing, Standard** (up to 16 companies and 27 debts) | Nobody | Nobody | Spending, reserve, minimum receipt and budget | Public | Yes, with a certificate anyone can check. The contract does not check it |
| Pay each debt in full | The first payer | Nobody | Each company decides | Public | There is no plan |
| Net one partner at a time | Whoever owes more | Nobody | Agreed between the two | The payment is public | It cannot see a circle |
| Netting with a deposit or a vault | Companies deposit first | The contract | A maximum, or the size of the deposit | Usually public | Not claimed, in what we read |
| Netting of circles, without a deposit | Nobody | Nobody | Not stated, or planned | Public | Not claimed, in what we read |

## Where other ways are ahead

- **Certainty.** With a deposit, a company cannot fail to pay on the day. In Clearing a payer that holds too little stops the whole settlement; no money moves.
- **Size.** Private mode is for exactly three companies. Another project has settled 20 businesses on Testnet, more than Clearing's 16.
- **Ease.** Others already have passkey sign-in, and import from accounting software.
- **Research.** Private netting of many companies has published research behind it. Clearing did not invent private netting.

## The closest project outside Stellar: Cycles

[Cycles](https://cycles.money) also cancels debts among several companies, without a deposit and without anyone in the middle holding money, and it hides the amounts. This is what [its product page](https://cycles.money/prime) and [whitepaper](https://cycles.money/whitepaper.pdf) say:

| | Clearing, Private | Cycles |
| --- | --- | --- |
| Who can read the amounts | The two companies of each debt, and the coordinator | The two companies of each debt. The plan is worked out inside protected hardware |
| What the zero-knowledge proof shows | The plan is valid, and no other plan clears more | The plan is valid. That it is the best one "depends on" the protected hardware, at first |
| What is left to pay | Paid in the same Stellar transaction | Settled outside Cycles |
| How many companies | Exactly three | Not limited to three |
| Where it stands | Testnet only, no customers | A pilot with invited trading firms, and a payment app in beta |

Cycles is ahead on who can read the amounts, on size and on use. Clearing differs in two ways: its proof covers the best plan, and it pays the rest in the same transaction.

## What we have not seen in another Stellar project

Each company's own money limits solved exactly, a certificate that the plan is the best one, and hidden amounts settled with a proof that no other plan clears more.
