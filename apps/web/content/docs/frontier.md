---
title: Clearing Frontier
group: Optimization
order: 21
summary: How much more debt clears when more cash is allowed.
---
The **Frontier** answers: *for each cap on one party's outbound cash (`party`, `caps[]`), what is the most that can be discharged?* `POST /v1/frontier` runs the exact solver at a set of caps and returns a point per cap with status `OPTIMAL`, `INFEASIBLE` or `FEASIBLE_ONLY`.

For the flagship snapshot (Alpha → Bravo 100, Bravo → Charlie 80, Charlie → Alpha 60, Alpha cap 20, Bravo and Charlie min receipt 10):

| Cap on Alpha (units × 1e7) | Status |
|---|---|
| 0 | INFEASIBLE |
| 1e8 | INFEASIBLE |
| 2e8 | OPTIMAL |
| 4e8 | OPTIMAL |

Use it to pick a cap before proposing a settlement. The frontier endpoint is public, stateless and rate-limited (20/min per IP). Try it in the [playground](/developers/playground) or run `examples/frontier.mjs`.
