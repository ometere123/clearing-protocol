// The gentler way to net when a limit is in the way: every debt is cleared by the same share, instead of dropping whole debts.
import { evaluateDischarge, type BaselineResult } from "@clearing-stellar/baselines";
import { verifyPlanFeasibility } from "@clearing-stellar/verifier";
import type { Snapshot } from "@clearing-stellar/schema";

/** The largest whole-percent share that keeps every limit. A debt that may not be paid in part is left out, or paid in full, whichever clears more. */
export function sameShare(s: Snapshot): (BaselineResult & { share: number }) | null {
  let best: (BaselineResult & { share: number }) | null = null;
  for (const whole of [0n, 100n]) for (let share = 100; share > 0; share--) {
    const plan = s.edges.map((e) => ({ id: e.id, amount: String((BigInt(e.amount) * (e.partial_allowed ? BigInt(share) : share === 100 ? 100n : whole)) / 100n) }));
    if (!verifyPlanFeasibility(s, plan).ok) continue;
    const r = evaluateDischarge("exact_unweighted", s, plan);
    if (!r.executable || r.repaired) continue;
    if (!best || r.weighted > best.weighted) best = { ...r, share }; break;
  }
  return best;
}
