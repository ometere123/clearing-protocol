---
title: Private rounds
group: Settlement
order: 49
summary: How three parties settle a circle of debts without publishing the amounts.
---
A owes B, B owes C and C owes A. A private round clears as much of that circle as the parties' limits allow. One transaction then pays only the difference. Stellar Testnet only.

> **The rule:** Money moves only with a valid proof and every signature, exactly as proven, once.

## The steps

1. **Create.** One browser opens the round and becomes the coordinator. Each party joins.
2. **Enter debts.** Each debtor commits to its amount and encrypts it for the creditor and the coordinator.
3. **Accept.** Each creditor decrypts the amount, checks it against the chain, and accepts or rejects it.
4. **Set limits.** Each party commits to its declared balance, reserve, spending cap and minimum receipt.
5. **Prove.** The coordinator's browser finds the largest amount that can clear and proves it.
6. **Approve.** Each party's browser checks the settlement, then the party signs it.
7. **Settle.** One transaction checks the proof and the signatures, moves the payments and closes the round.

## What the public can see

| Hidden | Public |
|---|---|
| Each debt, cleared amount and remaining amount | Who takes part and who owes whom |
| Each party's limits | The final payments |
| The totals | Commitments and encrypted messages |

In a circle of three, the payments show the differences between the cleared amounts.

> **Limitation:** The coordinator's browser sees every amount. Choose a coordinator all three parties trust with them.

## What it does not check

- **Balances are self-declared.** The proof uses the balance a party states. If a payer holds too little, the whole settlement reverts and nothing moves.
- **The proving key is for demos.** One person made it. A dishonest maker could forge proofs, though never move money without all three signatures.
- **Debts are taken as given.** The contract knows that both sides agreed on a debt. It cannot know that the debt is real.

## Keep your record

After settling, each party can download its remaining amount and salt. The chain stores only commitments to them. If you lose the file, nobody can restore it.

## Show one debt to someone else

After settling, press **Copy link** beside a debt and send the link to an auditor or a lender. The page they open asks a contract on Stellar, which confirms who owes whom and how much was left when the round settled. They need no wallet. Your other debts and your limits stay hidden.

Treat the link as a secret: anyone who has it can read that one amount, and you cannot take it back. The Testnet server that answers the check also sees the amount. Payments made after the round do not show.

## Start the next round with what is left

After settling, **Start the next round** fills in the remaining debts from your saved record. Debts that reached zero are left out. Each creditor must accept its debt again.

A private round needs all three debts. If one is fully cleared, the circle is broken. The page says which debt is missing, and that debtor can enter a new one.

> **Limitation:** The chain does not link the two rounds. Nothing on Stellar proves that a new debt equals the old remainder, or stops someone from using it twice. The creditor's browser compares them and warns when they differ.

## The demo without a wallet

The demo creates three throwaway accounts and gives each the same fixed amount of a test token. That amount does not depend on the balances you type, so the public chain does not show them.

[Open a private round](/private)
