// Gives every way of settling exactly the same companies, debts and limits, and writes the tables in docs/BENCHMARKS.md.
//   pnpm bench:same            write the tables
//   pnpm bench:same --check    fail if the document says something else
import { readFileSync, writeFileSync } from "node:fs";
import { bundledSolver } from "../packages/optimizer/src/node.ts";
import { SAMPLE_NETWORK } from "@clearing/fixtures";
import { payablePairs, sameShare } from "./same-share.ts";
import { evaluateDischarge, exactComparatorSnapshots, runBaselines, type BaselineName } from "@clearing-stellar/baselines";
import { verifyResult } from "@clearing-stellar/verifier";
import type { Snapshot } from "@clearing-stellar/schema";

type Company = [name: string, cash: number, mostSpent: number, leastReceived?: number];
const network = (companies: Company[], debts: [string, string, number][]): Snapshot => ({ network: SAMPLE_NETWORK, contract_id: "SAMPLE", token_id: "SAMPLE", ledger: 1, objective_version: 1,
  parties: companies.map(([address, balance, max, min = 0]) => ({ address, balance: String(balance), reserve: "0", max_debit: String(max), min_receipt: String(min), policy_version: 1 })),
  edges: debts.map(([debtor, creditor, amount], i) => ({ id: `d${i + 1}`, debtor, creditor, amount: String(amount), version: 1, weight: 1, partial_allowed: true })) }) as Snapshot;
const circle: [string, string, number][] = [["A", "B", 100], ["B", "C", 80], ["C", "A", 60]];
const CASES: { title: string; about: string; s: Snapshot }[] = [
  { title: "The example: a circle, and A may spend 20", about: "B and C each want to receive at least 10. Case 2 is the same without that rule.", s: network([["A", 20, 20], ["B", 0, 0, 10], ["C", 0, 0, 10]], circle) },
  { title: "The same circle, without the minimums for B and C", about: "A may still spend only 20.", s: network([["A", 20, 20], ["B", 0, 0], ["C", 0, 0]], circle) },
  { title: "The same circle, and everyone has enough cash", about: "No limit matters here.", s: network([["A", 200, 200], ["B", 200, 200], ["C", 200, 200]], circle) },
  { title: "Two companies that owe each other", about: "Netting one pair is all there is to do.", s: network([["A", 100, 100], ["B", 100, 100]], [["A", "B", 100], ["B", "A", 70]]) },
  { title: "A chain, and only the first company has cash", about: "A owes B, and B owes C.", s: network([["A", 60, 60], ["B", 0, 0], ["C", 0, 0]], [["A", "B", 100], ["B", "C", 80]]) },
  { title: "One company pays three others", about: "Nothing flows back, so there is nothing to cancel.", s: network([["A", 90, 90], ["B", 50, 50], ["C", 50, 50], ["D", 50, 50]], [["A", "B", 40], ["A", "C", 30], ["A", "D", 20]]) },
  { title: "Six companies, two of them short of cash", about: "Two circles that share company C, and one debt that leaves them.", s: network([["A", 30, 30], ["B", 40, 40], ["C", 15, 15], ["D", 60, 60], ["E", 10, 10], ["F", 0, 0]], [["A", "B", 120], ["B", "C", 90], ["C", "A", 70], ["C", "D", 80], ["D", "E", 100], ["E", "C", 65], ["E", "F", 25]]) },
];
const METHODS: [BaselineName, string][] = [["gross_prefund", "Pay every debt from own cash"], ["sequential_reuse", "Pay one by one, reuse what comes in"], ["bilateral_netting", "Net each pair of companies"], ["multilateral_net", "Net the whole group, no optimizer"], ["zero_cash_cycles", "Cancel circles only, use no cash"]];
const solve = bundledSolver(); let out = "";
for (const [n, { title, about, s }] of CASES.entries()) {
  const owed = s.edges.reduce((a, e) => a + Number(e.amount), 0); const t = performance.now(); const r = solve(s) as any; const ms = performance.now() - t;
  if (r.status !== "OPTIMAL" || !verifyResult(s, r).verified) throw new Error(`${title}: ${r.status}`); if (ms > 1000) throw new Error(`${title}: solving took ${ms} ms`);
  const net = new Map(s.parties.map((p) => [p.address, 0])); for (const d of r.discharge) { const e = s.edges.find((x) => x.id === d.id)!; net.set(e.debtor, net.get(e.debtor)! - Number(d.amount)); net.set(e.creditor, net.get(e.creditor)! + Number(d.amount)); }
  const left = [...net.values()].filter((v) => v < 0).map((v) => -v); const right = [...net.values()].filter((v) => v > 0); let moves = 0; while (left.length && right.length) { const m = Math.min(left[0]!, right[0]!); moves++; left[0]! -= m; right[0]! -= m; if (!left[0]) left.shift(); if (!right[0]) right.shift(); }
  const start = [...net.values()].filter((v) => v < 0).reduce((a, v) => a - v, 0); const share = sameShare(s); const base = runBaselines(s);
  type Line = { label: string; cleared: number; cash: number; start: number; payments: number; how: string };
  const lines: Line[] = METHODS.map(([m, label]) => {
    const b = base.find((x) => x.name === m)!; const line = { label, cleared: Number(b.discharged), cash: Number(b.cashTransferred), start: Number(b.minInitialFunding), payments: b.transfers, how: !b.executable ? "no plan it can carry out" : b.repaired ? "dropped whole debts" : "as planned" };
    if (m === "sequential_reuse") { // it spends whatever it has, so ask again with only the cash that its own result needs
      const need = new Map(s.parties.map((p) => [p.address, 0])); for (const d of b.discharge) { const e = s.edges.find((x) => x.id === d.id)!; need.set(e.debtor, need.get(e.debtor)! + Number(d.amount)); need.set(e.creditor, need.get(e.creditor)! - Number(d.amount)); }
      const lean = runBaselines({ ...s, parties: s.parties.map((p) => ({ ...p, balance: String(Number(p.reserve) + Math.max(0, need.get(p.address)!)) })) }).find((x) => x.name === m)!;
      return lean.executable && Number(lean.discharged) === line.cleared && Number(lean.minInitialFunding) < line.start ? { ...line, cash: Number(lean.cashTransferred), start: Number(lean.minInitialFunding), payments: lean.transfers } : line;
    }
    if (m === "bilateral_netting") { const w = payablePairs(s, b.discharge); return w ? { label, ...w, how: w.share === null ? (b.repaired ? "dropped whole debts" : "as planned") : w.share === 100 ? "as planned" : `cleared ${w.share}% of every debt` } : { ...line, cleared: 0, cash: 0, start: 0, payments: 0, how: "no plan it can carry out" }; }
    if (m !== "multilateral_net" || !share || Number(share.discharged) <= line.cleared) return line;
    const cash = Number(share.cashTransferred), payments = share.transfers;
    return { ...line, cleared: Number(share.discharged), cash, start: cash, payments, how: `cleared ${share.share}% of every debt` };
  });
  const best = Math.max(...lines.map((l) => l.cleared)); const more = Number(r.D) - best; const same = lines.filter((l) => l.cleared === Number(r.D)); const least = (k: "cash" | "start") => Math.min(...same.map((l) => l[k]));
  const gain = more > 0 ? `**Clearing clears ${more} more than the best simple method.**` : least("start") > start ? `**Clearing clears the same as the best simple method, and ${least("start") - start} less cash is needed to start.**` : least("cash") > Number(r.cash_moved) ? `**Clearing clears the same as the best simple method and needs the same cash to start. It moves ${least("cash") - Number(r.cash_moved)} less, in fewer payments.**` : "**No benefit: a simpler method gives the same result.**";
  const c = solve(exactComparatorSnapshots(s).exact_cap_only) as any; const cap = evaluateDischarge("exact_cap_only", s, c.discharge ?? []);
  lines.push({ label: "Our optimizer, told only the spending limits", cleared: Number(cap.discharged), cash: Number(cap.cashTransferred), start: Number(cap.minInitialFunding), payments: cap.transfers, how: !cap.executable ? "no plan it can carry out" : cap.repaired ? "dropped whole debts" : "as planned" });
  out += `### ${n + 1}. ${title}\n\n${about} ${owed} is owed. ${gain}\n\n| Method | Cleared | Still open | Cash needed to start | Cash moved | Payments | How it kept the limits |\n| --- | ---: | ---: | ---: | ---: | ---: | --- |\n`;
  for (const l of lines) out += `| ${l.label} | ${l.cleared} | ${owed - l.cleared} | ${l.start} | ${l.cash} | ${l.payments} | ${l.how} |\n`;
  out += `| **Clearing** | ${r.D} | ${owed - Number(r.D)} | ${start} | ${r.cash_moved} | ${moves} | as planned |\n\n`;
}
const file = new URL("../docs/BENCHMARKS.md", import.meta.url).pathname; const now = readFileSync(file, "utf8"); const next = now.replace(/(<!-- same-input -->\n)[\s\S]*?(<!-- end -->)/, (_, a, b) => a + out.trimEnd() + "\n" + b);
if (!now.includes("<!-- same-input -->")) throw new Error("docs/BENCHMARKS.md has no <!-- same-input --> block");
if (process.argv.includes("--check")) { if (next !== now) { console.error("docs/BENCHMARKS.md is out of date. Run: pnpm bench:same"); process.exit(1); } console.log(`same-input tables OK: ${CASES.length} cases`); } else { writeFileSync(file, next); console.log(out); }
