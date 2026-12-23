// The gentler way to net when a limit is in the way: every debt is cleared by the same share, instead of dropping whole debts.
import { evaluateDischarge, replaySequential, type BaselineResult } from "@clearing-stellar/baselines";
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

/** Netting pair by pair, with payments that can really be made: they are put in an order in which every payer has the money at that moment. Drops whole debts or clears one share of all, whichever clears more. */
export function payablePairs(s: Snapshot, dropped: { id: string; amount: string }[]): { cleared: number; cash: number; start: number; payments: number; share: number | null } | null {
  let best: { cleared: number; cash: number; start: number; payments: number; share: number | null } | null = null;
  const plans: [number | null, { id: string; amount: string }[]][] = [[null, dropped], ...Array.from({ length: 100 }, (_, i): [number, { id: string; amount: string }[]] => [100 - i, s.edges.map((e) => ({ id: e.id, amount: String((BigInt(e.amount) * BigInt(100 - i)) / 100n) }))])];
  for (const [share, plan] of plans) {
    const cleared = plan.reduce((a, d) => a + Number(d.amount), 0); if (!cleared || (best && cleared <= best.cleared) || !verifyPlanFeasibility(s, plan).ok) continue;
    const pair = new Map<string, bigint>(); for (const d of plan) { const e = s.edges.find((x) => x.id === d.id)!; const up = e.debtor < e.creditor; const k = up ? `${e.debtor}|${e.creditor}` : `${e.creditor}|${e.debtor}`; pair.set(k, (pair.get(k) ?? 0n) + (up ? 1n : -1n) * BigInt(d.amount)); }
    const pays = [...pair].filter(([, v]) => v !== 0n).map(([k, v]) => { const [a, b] = k.split("|") as [string, string]; return v > 0n ? { from: a, to: b, amount: v } : { from: b, to: a, amount: -v }; });
    if (pays.length > 7) throw new Error("too many pairs to try every order");
    let start = Infinity; const walk = (done: typeof pays, rest: typeof pays) => {
      if (done.length && !replaySequential(s, done).ok) return;
      if (rest.length) { for (const x of rest) walk([...done, x], rest.filter((y) => y !== x)); return; }
      const run = new Map<string, number>(), peak = new Map<string, number>(); for (const x of done) { run.set(x.from, (run.get(x.from) ?? 0) + Number(x.amount)); run.set(x.to, (run.get(x.to) ?? 0) - Number(x.amount)); peak.set(x.from, Math.max(peak.get(x.from) ?? 0, run.get(x.from)!)); }
      start = Math.min(start, [...peak.values()].reduce((a, v) => a + v, 0));
    }; walk([], pays);
    if (start < Infinity) best = { cleared, cash: pays.reduce((a, x) => a + Number(x.amount), 0), start, payments: pays.length, share };
  }
  return best;
}
