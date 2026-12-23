# Pilot: plan and targets

**Status: not started. Nobody has been invited. Every result below is empty until a person fills it in.**

## The question

Can three to five people who do not know Clearing settle correctly without help? And does it fit how payment companies settle today?

## Who

- **Three to five people** for the test. Only made-up companies and Testnet money.
- For the second question, people who handle settlement at a payment company or a Stellar anchor. Count them separately: a tester is not a customer.

## Targets, set before the test

| Measure | Target | Result |
| --- | ---: | --- |
| Scenarios done | at least 10 | – |
| Valid settlements finished | at least 90% | – |
| Wrong settlements | 0 | – |
| Differences nobody can explain | 0 | – |
| People who finish without help | at least 80% | – |

With five people, 80% means four of them. That is a sign, not a statistic.

## Scenarios

Each has a right answer, so a result can be checked against the ledger.

| | Set-up | Right answer |
| --- | --- | --- |
| 1 | A→B 100, B→C 80, C→A 60. A spends at most 20; B and C receive at least 10 | 210 cleared, 20 in cash, 30 open |
| 2 | The same, A spends at most 10 | No plan is possible |
| 3 | The same, A spends at most 40 | 240 cleared, 40 in cash, 0 open |
| 4 | A→B 100, B→A 70 | 170 cleared, 30 in cash |
| 5 | A→B 40, A→C 30, A→D 20 | 90 cleared, 90 in cash: no benefit |
| 6 | Scenario 1, and one company says no | Nothing moves |
| 7 | Scenario 1, and an approval gets too old | Refused; a new plan settles |
| 8 | Close the browser just after sending | The page finds the result again; no second settlement |
| 9 | What scenario 1 left open, in a second round | Only those debts are used |
| 10 | A Private round, then *Try to cheat* | 210 cleared; every attempt refused |

## Data

Debts, one per line. The first line is fixed; the date may be empty. It loads in `/savings`:

```csv
debtor,creditor,amount,date
Company A,Company B,100,2027-01-15
```

## Form, one per person and scenario

Role · device and browser · scenario · started and finished · finished without help (yes / with a hint / no) · transaction number · numbers on the page and on the ledger equal (yes / no) · most confusing moment, in their words · did an error say whether money moved.

## Rules

- Write down a "no" and a failure as carefully as a success.
- Never round up, and never fill in for someone.
- No names of people or companies without their written yes.
- Never ask for a secret key or a recovery phrase.
