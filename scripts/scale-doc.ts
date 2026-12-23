// Fills the tables and the headline numbers in docs/SCALE.md from the measured files. The summary is worked out again from the single runs here.
//   pnpm exec tsx scripts/scale-doc.ts            writes the tables
//   pnpm exec tsx scripts/scale-doc.ts --check    fails if the document differs from the measurements
import { readFileSync, writeFileSync } from "node:fs";
import { MAX_EVENT_BYTES, debtsThatFit, settlementBytes, settlementEventBytes } from "../packages/stellar/src/plan";

const root = new URL("../", import.meta.url); const json = (p: string) => JSON.parse(readFileSync(new URL(`benchmarks/${p}`, root), "utf8"));
const scale = json("scale.json"), chain = json("settlement-size.json"), flow = json("usdc-flow/result.json"), source = json("usdc-flow/source.json"); const n = (x: number) => x.toLocaleString("en-US"); const usd = (x: string) => n(Math.round(Number(x)));
const middle = (x: number[]) => [...x].sort((a, b) => a - b)[Math.floor(x.length / 2)]!;
for (const r of scale.summary) {
  const runs = scale.runs.filter((x: any) => x.companies === r.companies && x.debts === r.debts && x.every_payer_limited === r.every_payer_limited); const same = runs.length === r.networks && r.networks >= 3 && runs.every((x: any) => x.independently_verified) && middle(runs.map((x: any) => x.solve_seconds)) === r.solve_seconds_median && Math.max(...runs.map((x: any) => x.solve_seconds)) === r.solve_seconds_max && middle(runs.map((x: any) => x.check_seconds)) === r.check_seconds_median;
  if (!same) throw new Error(`benchmarks/scale.json: the summary for ${r.companies} companies does not follow from its runs`);
}
if (scale.summary.reduce((s: number, r: any) => s + r.networks, 0) !== scale.runs.length) throw new Error("benchmarks/scale.json: a run is not in the summary");
if (source.first_day !== flow.first_day || source.sha256 !== flow.payments_sha256) throw new Error("the payment result is from another file");
const table = (head: string[], rows: (string | number)[][]) => [head, head.map((_, i) => (i ? "---:" : "---")), ...rows].map((r) => `| ${r.join(" | ")} |`).join("\n");
const day = (v: any) => [...Object.entries<any>(v.by_day), ["**All seven days as one batch**", v.whole_period]].map(([d, r]: any) => [d, n(r.payments), r.institutions, usd(r.paid_separately_usdc), `${usd(r.netting_pairs_only_usdc)} (${r.pairs_only_saves_percent.toFixed(1)}%)`, `${usd(r.clearing_usdc)} (${r.clearing_saves_percent.toFixed(1)}%)`]);
const flowHead = ["Day (UTC)", "Payments", "Institutions", "Paid separately, USDC", "Netting each pair (less cash moved)", "Clearing (less cash moved)"];
// If each company signed a 32-byte hash (40 bytes in the transaction) in place of the plan. Per-item sizes are the measured ones.
const hashed = (c: number, d: number) => settlementBytes(c, d, c - 1, 0) - c * (132 * (c + d) + 508) + c * 40; const L = chain.testnet_limits;
const top = scale.summary.filter((r: any) => !r.every_payer_limited).at(-1), hard = scale.summary.find((r: any) => r.every_payer_limited); const most = chain.runs.filter((r: any) => r.fits_testnet).sort((a: any, b: any) => a.companies - b.companies || a.debts - b.debts).at(-1); if (most.debts !== debtsThatFit(most.companies)) throw new Error("the size formula and the biggest measured settlement do not agree");
const saved = Object.values<any>(flow.everything.by_day).map((d) => +d.clearing_saves_percent.toFixed(1));
const days = Object.values<any>(flow.everything.by_day);
/** The most companies whose settlement stays under the event limit when everyone but one pays. */
const room = (debts: (c: number) => number) => { let c = 3; while (settlementEventBytes(debts(c + 1), c) <= MAX_EVENT_BYTES) c++; return c; };
const parts: Record<string, string> = {
  optimizer: table(["Companies", "Debts", "Time to solve (middle of 3)", "Slowest", "Time to check", "Peak memory"], scale.summary.map((r: any) => [`${n(r.companies)}${r.every_payer_limited ? ", every payer limited to half" : ""}`, n(r.debts), `${r.solve_seconds_median} s`, `${r.solve_seconds_max} s`, `${r.check_seconds_median} s`, r.peak_memory_mb_max ? `${r.peak_memory_mb_max} MB` : "too short to measure"])),
  machine: `Machine: ${scale.machine.cpu}, ${scale.machine.memory_gb} GB of memory, ${scale.machine.os}. The solver uses one core. Measured on ${scale.ran_at.slice(0, 10)}.`,
  chain: table(["Companies", "Debts", `Event data, bytes (limit ${n(L.event_bytes)})`, `Transaction size, bytes (limit ${n(L.transaction_bytes)})`, `Instructions, millions (limit ${L.instructions / 1e6})`, `Entries written (limit ${L.write_entries})`, "Fits Testnet"], chain.runs.map((r: any) => [r.companies, r.debts, n(r.event_bytes), n(r.transaction_bytes), (r.instructions / 1e6).toFixed(1), r.write_entries, r.fits_testnet ? "yes" : "**no**"])),
  budgets: table(["Companies", "Debts", "Payments", "Companies that pay and have a spending budget", `Transaction size, bytes (limit ${n(L.transaction_bytes)})`, "Fits Testnet"], chain.other_runs.map((r: any) => [r.companies, r.debts, r.payments, r.budgets, n(r.transaction_bytes), r.fits_testnet ? "yes" : "**no**"])),
  answers: [
    `1. **How big a network can the optimizer solve?** ${n(top.companies)} companies in about ${Math.round(top.solve_seconds_median)} to ${Math.round(hard.solve_seconds_median)} seconds, if every debt may be paid in part. Measured.`,
    `2. **How many companies fit in one settlement on Stellar?** ${most.companies} companies and ${debtsThatFit(most.companies)} debts. Measured. This is today's real limit.`,
    `3. **How much less money would move?** It depends on how much of it flows both ways. In the public payments we replayed, from ${Math.min(...saved)}% to ${Math.max(...saved)}% of a day.`].join("\n"),
  flow: table(flowHead, day(flow.everything)), flow_without_issuer: table(flowHead, day(flow.without_the_usdc_issuer)),
  flow_source: `${n(source.payments)} payments, ${source.first_day} and the ${source.days - 1} days after it, from ${source.accounts} public accounts under ${source.organisations} names. ${source.accounts_read_only_in_part.length ? `${source.accounts_read_only_in_part.length} accounts were read only in part.` : "Each of these accounts was read completely."}`,
  one_settlement: `On a single day there were ${Math.min(...days.map((d) => d.payments))} to ${Math.max(...days.map((d) => d.payments))} payments. One settlement holds ${debtsThatFit(most.companies)} debts for certain. Added up first, so that all payments from one institution to another become one debt, a day has ${Math.min(...days.map((d) => d.debts_if_added_up))} to ${Math.max(...days.map((d) => d.debts_if_added_up))} debts and the whole week has ${flow.everything.whole_period.debts_if_added_up}.`,
  hash_limit: `With two debts for each company, the event data is full at ${room((c) => 2 * c)} companies. With one debt for each, at ${room((c) => c)}.`,
  hash: table(["Companies", "Debts", "Signing the full plan, bytes", "Signing a hash, bytes", `Event data, bytes (limit ${n(MAX_EVENT_BYTES)})`], [[14, 28], [16, 32], [24, 48], [32, 64], [40, 80]].map(([c, d]) => [c!, d!, n(settlementBytes(c!, d!, c! - 1, 0)), n(hashed(c!, d!)), n(settlementEventBytes(d!, c! - 1))])),
};
const file = new URL("docs/SCALE.md", root); const before = readFileSync(file, "utf8"); const used = new Set<string>();
const after = before.replace(/<!-- (\w+) -->\n[\s\S]*?<!-- end -->/g, (_, k: string) => { if (!parts[k]) throw new Error(`no measurement called ${k}`); used.add(k); return `<!-- ${k} -->\n${parts[k]}\n<!-- end -->`; });
if (used.size !== Object.keys(parts).length) throw new Error("docs/SCALE.md lost one of its tables");
if (!process.argv.includes("--check")) writeFileSync(file, after); else if (after !== before) { console.error("FAIL: docs/SCALE.md differs from the measurements. Run: pnpm exec tsx scripts/scale-doc.ts"); process.exit(1); }
console.log("OK: docs/SCALE.md matches the measurements");
