import { expect, it } from "vitest";
import cases from "../../fixtures/data/reference_cases.json";
import { fixtureToSnapshot } from "../../fixtures/src/core";
import { bundledSolver } from "../src/node";
import { verifyResult } from "@clearing-stellar/verifier";

/** Tries every whole-number payment of every debt. Written only from the rules on the /demo page, and shares no code with the solver. Weights are 1. */
function everyPlan(s: any) {
  const debts = s.edges.map((e: any) => ({ from: e.debtor, to: e.creditor, amount: Number(e.amount), part: e.partial_allowed, weight: Number(e.weight) })); const step = s.step ?? 1;
  let best: { w: number; cleared: number; cash: number } | null = null; const paid: number[] = [];
  const look = (i: number) => {
    if (i < debts.length) { for (let v = 0; v <= debts[i].amount; v += debts[i].part ? step : debts[i].amount) { paid[i] = v; look(i + 1); } return; }
    let cash = 0;
    for (const p of s.parties) {
      let net = 0; debts.forEach((d: any, k: number) => { if (d.from === p.address) net -= paid[k]!; if (d.to === p.address) net += paid[k]!; });
      if (-net > Number(p.max_debit) || (Number(p.min_receipt) > 0 && net < Number(p.min_receipt)) || Number(p.balance) + net < Number(p.reserve)) return;
      cash += Math.max(0, -net);
    }
    const cleared = paid.reduce((a, b) => a + b, 0); const w = paid.reduce((a, b, k) => a + b * debts[k].weight, 0);
    if (!best || w > best.w || (w === best.w && (cleared > best.cleared || (cleared === best.cleared && cash < best.cash)))) best = { w, cleared, cash };
  };
  look(0); return best as { w: number; cleared: number; cash: number } | null;
}
const SOLVE = bundledSolver();
const flagship = fixtureToSnapshot((cases as any).cases.find((c: any) => c.name === "cycle_receipt_floors"));
const withCap = (cap: number) => ({ ...flagship, parties: flagship.parties.map((p) => (p.address === "A" ? { ...p, max_debit: String(cap) } : p)) });

it.each([[10, null], [20, 210], [30, 230], [40, 240]])("the 240 example with a spend cap of %i for A clears %s", async (cap, cleared) => {
  const s = withCap(cap); const r = SOLVE(s); const truth = everyPlan({ ...s, step: 5 }); // every number in this example is a multiple of 5
  expect(verifyResult(s, r).verified).toBe(true); expect(truth?.cleared ?? null).toBe(cleared); expect(r.D === null || r.D === undefined ? null : Number(r.D)).toBe(cleared); if (truth) expect(Number(r.cash_moved)).toBe(truth.cash); else expect(r.status).toBe("INFEASIBLE");
});
it("the published split at a cap of 20 is 80, 70 and 60", async () => {
  const s = withCap(20); const r = SOLVE(s); const x = Object.fromEntries(r.discharge!.map((d: { id: string; amount: string }) => [d.id, d.amount]));
  expect(s.edges.map((e) => Number(x[e.id]))).toEqual([80, 70, 60]);
});
it("agrees with trying every plan on 400 new random networks, and is never quietly wrong", async () => {
  let seed = 20261223; const rnd = (n: number) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) % n; }; const seen = { plan: 0, none: 0, whole: 0, floors: 0, reserves: 0, weights: 0 };
  for (let k = 0; k < 400; k++) {
    const n = 2 + rnd(3); const names = ["A", "B", "C", "D"].slice(0, n);
    const parties = names.map((address) => ({ ...flagship.parties[0]!, address, balance: String(rnd(12)), reserve: String(rnd(3) ? 0 : rnd(5)), max_debit: String(rnd(8)), min_receipt: String(rnd(3) ? 0 : rnd(3)) }));
    const edges = Array.from({ length: 1 + rnd(4) }, (_, i) => { const a = rnd(n); return { ...flagship.edges[0]!, id: `d${i}`, debtor: names[a]!, creditor: names[(a + 1 + rnd(n - 1)) % n]!, amount: String(1 + rnd(8)), weight: 1 + rnd(4), partial_allowed: rnd(3) > 0 }; });
    const s = { ...flagship, parties, edges }; const r = SOLVE(s); const truth = everyPlan(s); expect(verifyResult(s, r).verified, `network ${k}`).toBe(true);
    if (!truth) { expect(r.status, `network ${k}`).toBe("INFEASIBLE"); seen.none++; continue; }
    expect([r.status, Number((r as any).W), Number(r.D), Number(r.cash_moved)], `network ${k}`).toEqual(["OPTIMAL", truth.w, truth.cleared, truth.cash]); seen.plan++;
    if (edges.some((e) => !e.partial_allowed)) seen.whole++; if (parties.some((p) => p.min_receipt !== "0")) seen.floors++; if (parties.some((p) => p.reserve !== "0")) seen.reserves++; if (new Set(edges.map((e) => e.weight)).size > 1) seen.weights++;
  }
  console.log(JSON.stringify(seen)); for (const [what, count] of Object.entries(seen)) expect(count, what).toBeGreaterThan(20);
});
