# Illustrative supplier-network scenarios (synthetic)

These are **synthetic** and exist to demonstrate the product and to run benchmarks. They are not derived from any customer, bank or dataset.

Reproduce all of them: `pnpm exec tsx scripts/benchmark.ts` (seeded; 800 instances) and the `/lab` page (reference cases in `packages/fixtures/data/reference_cases.json`).

| Scenario | Shape | What it shows |
|---|---|---|
| Regional hardware chain | 3-party cycle + spur (see Testnet scenario S03) | Cycle clears at zero cash; only the spur needs cash |
| Subcontract chain | A→B→C path | Non-circular netting: only end-to-end net moves (S01) |
| Cash-tight distributor | one party with a small spend cap | Partial discharge instead of failure (S04); priority-weighted choice (S05) |
| Reserve-protecting retailer | protected reserve + receipt floor | Constraints respected end to end (S06) |
| Budget-limited treasury | cumulative period budget | Several valid settlements cannot exceed the period budget (S13) |

**Honest finding to preserve:** when every constraint is slack, a simple multilateral net moves the same cash as Clearing (ties in 400/400 benchmark instances). The value is feasibility under constraints, a checkable certificate, and atomic settlement — not a smaller cash number in the unconstrained case.
