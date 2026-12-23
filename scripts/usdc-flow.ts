// If a week of real USDC payments between known institutions had been netted, how much less money would have moved?
//   pnpm bench:flow             reads benchmarks/usdc-flow/payments.csv, writes benchmarks/usdc-flow/result.json
//   pnpm bench:flow --check     recomputes everything and fails if the saved result differs
// These are payments that already happened, not confirmed debts. Every result is also checked by the separate TypeScript checker.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { bundledSolver } from "../packages/optimizer/src/node";
import { verifyResult } from "../packages/verifier/src/index";
import type { Snapshot } from "../packages/schema/src/index";

const dir = new URL("../benchmarks/usdc-flow/", import.meta.url); const source = JSON.parse(readFileSync(new URL("source.json", dir), "utf8")); const bytes = readFileSync(new URL("payments.csv", dir));
if (createHash("sha256").update(bytes).digest("hex") !== source.sha256) throw new Error("payments.csv is not the file described in source.json");
interface Payment { id: string; time: string; from: string; to: string; amount: bigint }
const [head, ...lines] = bytes.toString("utf8").trim().split("\n"); if (head !== "id,time,debtor,creditor,amount_stroops") throw new Error("unexpected header");
const all: Payment[] = lines.map((l) => { const [id, time, from, to, amount] = l.split(",") as [string, string, string, string, string]; if (!/^\d+$/.test(amount) || from === to) throw new Error(`bad row ${id}`); return { id, time, from, to, amount: BigInt(amount) }; });
if (all.length !== source.payments || new Set(all.map((p) => p.id)).size !== all.length) throw new Error("rows are missing or repeated");
const usdc = (n: bigint) => `${n / 10_000_000n}.${String(n % 10_000_000n).padStart(7, "0")}`; const solve = bundledSolver();

function net(payments: Payment[]) {
  const names = [...new Set(payments.flatMap((p) => [p.from, p.to]))].sort(); const gross = payments.reduce((s, p) => s + p.amount, 0n); const saved = (left: bigint) => (gross ? Number(((gross - left) * 100_000n) / gross) / 1000 : 0);
  const pairs = new Map<string, bigint>(); const position = new Map<string, bigint>();
  for (const p of payments) { const [a, b] = [p.from, p.to].sort() as [string, string]; pairs.set(`${a} ${b}`, (pairs.get(`${a} ${b}`) ?? 0n) + (p.from === a ? p.amount : -p.amount)); position.set(p.from, (position.get(p.from) ?? 0n) - p.amount); position.set(p.to, (position.get(p.to) ?? 0n) + p.amount); }
  const abs = (x: bigint) => (x < 0n ? -x : x); const pairsOnly = [...pairs.values()].reduce((s, x) => s + abs(x), 0n); const everyone = [...position.values()].reduce((s, x) => s + (x > 0n ? x : 0n), 0n);
  // No limits: every company may pay what it needs to, because we do not know their real balances or rules.
  const room = String(gross + 1n); const snapshot = { network: "Test SDF Network ; September 2015", contract_id: "SAMPLE", token_id: "SAMPLE_USDC", ledger: 1, objective_version: 1, parties: names.map((address) => ({ address, balance: room, reserve: "0", max_debit: room, min_receipt: "0", policy_version: 1 })), edges: payments.map((p) => ({ id: p.id, debtor: p.from, creditor: p.to, amount: String(p.amount), version: 1, weight: 1, partial_allowed: true })) } as Snapshot;
  const result = solve(snapshot); if (!verifyResult(snapshot, result).verified || BigInt(result.D) !== gross || BigInt(result.cash_moved) !== everyone) throw new Error("the optimizer, its checker and plain netting do not agree");
  return { payments: payments.length, institutions: names.length, debts_if_added_up: new Set(payments.map((p) => `${p.from} ${p.to}`)).size, paid_separately_usdc: usdc(gross), netting_pairs_only_usdc: usdc(pairsOnly), pairs_only_saves_percent: saved(pairsOnly), clearing_usdc: usdc(everyone), clearing_saves_percent: saved(everyone), clearing_transfers: result.transfers.length };
}
const view = (rows: Payment[]) => ({ by_day: Object.fromEntries([...new Set(rows.map((p) => p.time.slice(0, 10)))].sort().map((d) => [d, net(rows.filter((p) => p.time.startsWith(d)))])), whole_period: net(rows) });
const ISSUER = "centre.io"; // Circle, which issues USDC. Payments with it are mostly customers buying and redeeming USDC.
const result = { evidence: "Public Stellar Mainnet payments, replayed as if they had been netted. They are payments, not confirmed debts, and nobody agreed to net them.", payments_sha256: source.sha256, first_day: source.first_day, days: source.days, everything: view(all), without_the_usdc_issuer: view(all.filter((p) => p.from !== ISSUER && p.to !== ISSUER)) };
const text = `${JSON.stringify(result, null, 2)}\n`; const file = new URL("result.json", dir);
if (process.argv.includes("--check")) { if (readFileSync(file, "utf8") !== text) { console.error("FAIL: result.json is not what payments.csv gives"); process.exit(1); } console.log(`OK: ${all.length} payments give the saved result`); }
else { writeFileSync(file, text); for (const [k, v] of Object.entries({ everything: result.everything, "without the USDC issuer": result.without_the_usdc_issuer })) { console.log(k); console.table({ ...v.by_day, all: v.whole_period }); } }
