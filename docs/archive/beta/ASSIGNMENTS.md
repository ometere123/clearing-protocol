# Beta exercise assignments (fictional businesses, Testnet only)

Everything here is fictional. Amounts are Testnet USDC with no value. The "expected" numbers are produced by `pnpm exec tsx scripts/beta-scenarios.ts` (bundled optimizer, certificate checked by the independent verifier, no network access) and are what the app should show if every limit below is entered exactly. No participant results exist yet; nothing below is a usability finding.

Participants use their own freshly created Varial wallet; the organizer never asks for a secret key or recovery phrase and never holds participant keys. Participation is free. Each participant needs about 2 test XLM and at least 100 test USDC (the largest cash movement in these exercises is 100 USDC across all parties).

Order: run Exercise 1 with 3 people, then Exercise 2 with 5–6, then Exercise 3 with 10. Invite only after the final production acceptance run has passed (`docs/ACCEPTANCE_MATRIX.md`).

## Exercise 1 — three participants (the flagship)

| Participant | Business | Limits to set |
|---|---|---|
| 1 | Alder Components | spend cap 20 |
| 2 | Birch Assembly | minimum receipt 10 |
| 3 | Cypress Distribution | minimum receipt 10 |

| Obligation | Debtor | Creditor | Amount |
|---|---|---|---|
| 1 | Alder | Birch | 100 |
| 2 | Birch | Cypress | 80 |
| 3 | Cypress | Alder | 60 |

Expected: OPTIMAL, discharged **210** of 240, cash moved **20**, outstanding **30**. Reference run on Testnet: `docs/EVIDENCE.md` S17 and U02.

## Exercise 2 — six participants

| # | Business | Limits |
|---|---|---|
| 1 | Northwind Hardware | none |
| 2 | Bluebird Packaging | none |
| 3 | Cedar Logistics | none |
| 4 | Delta Plastics | none |
| 5 | Ember Foods | minimum receipt 5 |
| 6 | Fjord Retail | spend cap 10 |

| Obligation | Debtor | Creditor | Amount |
|---|---|---|---|
| 1 | Fjord | Northwind | 120 |
| 2 | Northwind | Bluebird | 100 |
| 3 | Bluebird | Fjord | 90 |
| 4 | Cedar | Delta | 80 |
| 5 | Delta | Ember | 70 |
| 6 | Ember | Cedar | 60 |
| 7 | Bluebird | Cedar | 50 |
| 8 | Ember | Northwind | 40 |

Shape: two cycles (1-2-3 and 4-5-6) joined by two cross obligations, one party with a spend cap and one with a receipt floor. Expected: OPTIMAL, discharged **555** of 610, cash moved **50**, outstanding **55**. With five participants, merge Delta and Cedar into one business holding both of their roles.

## Exercise 3 — ten participants

Ten businesses P1–P10 (name them in the organization however you like) form a ring P1→P2→…→P10→P1 with amounts 100, 90, 95, 85, 100, 80, 90, 75, 85, 70, plus one chord P3→P8 of 40. P1 has a spend cap of 15; P6 has a minimum receipt of 5.
Expected: OPTIMAL, discharged **895** of 910, cash moved **100**, outstanding **15**. This is within the executed Testnet maximum (a 12-party ring, `docs/PERFORMANCE.md`).

## What each participant does

Follow the onboarding kit in `docs/beta/README.md` §10 (wallet, Friendbot, Circle faucet USDC, organization, network invitation, registration and acceptance of their own obligations, limits, approval of their own authorization, proof download and verification). Then run these one at a time and note what happened:

1. Decline a signature once, then retry.
2. Reload the page between approving and settlement.
3. Verify the downloaded bundle offline and online (`npx clearing verify-bundle <file> --online`).
4. Exercise 1 only: let the organizer let a plan expire and re-request approval (an expired authorization is refused with `PLAN_EXPIRED`).
5. Answer the questionnaire (`docs/beta/README.md` §6) and report any problem.

## Reporting

Use `docs/beta/RESULTS_TEMPLATE.md`. Report only anonymized results, separate general testers from prospective customers, and publish nothing that was not observed.
