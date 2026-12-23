# Commercial analysis

**Evidence status: hypotheses only.** No customer interviews, pilots, letters of intent or revenue exist. Everything below that is not a measured property of the software is a hypothesis to test with interviews and the scenarios in [`market/SUPPLIER_NETWORK_SCENARIOS.md`](market/SUPPLIER_NETWORK_SCENARIOS.md). Until there are real interviews, no claim of validation may be made.

## What the product does that is measurable today
- Finds an exact, certified plan that discharges the most priority-weighted, then total, obligation value under every party's own limits (spend cap, reserve, receipt floor, cumulative period budget), then moves the least cash for that outcome.
- Settles atomically in one Soroban transaction signed by every affected party.
- Honest finding: at an *equal* discharge outcome, complete multilateral net settlement moves the same cash. The measurable advantage is the **superior feasible outcome when limits bind**, the **independently verifiable optimality certificate**, and **atomicity** (no partial settlement, no counterparty ordering risk). See `benchmarks/RESULTS.md`.

## Hypothesised customers (to be tested, not asserted)
1. Supplier networks with circular payables in a single trade corridor (e.g. a manufacturer–distributor–retailer ring) that already settle in a stable on-chain asset.
2. Platform operators who hold many bilateral invoices between their members and want a neutral settlement run.
3. Treasury teams who need a provable account of *why* a given set of invoices was discharged.

## Hypothesised revenue models (none validated)
| Model | Unit | Risk |
|---|---|---|
| SaaS per organisation/seat for the workspace (obligations, policies, rooms) | monthly | requires on-chain asset adoption by the counterparties |
| Per-settlement fee on discharged volume | basis points | competes with free netting; the equal-outcome finding limits any "cash saved" pitch |
| Network/platform licence | annual | needs a platform partner |

On-chain execution cost measured on Testnet (`docs/EVIDENCE.md`): a 3-party ring settlement used ~7.4 M instructions; a 12-party ring ~32 M instructions in one transaction. Network fees and XLM prices on a future mainnet are not known and are not projected here.

## Why the market may not exist (read this too)
- Stablecoin-denominated B2B payables in circular structures are rare today; most counterparties settle in bank money.
- Legal enforceability of on-chain discharge between companies is unreviewed; no legal opinion has been obtained.
- The product is not audited and runs on Testnet only.
