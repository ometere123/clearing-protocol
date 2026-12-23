// Fills the tables in docs/SCALE.md from the measured files, so no number there is typed by hand.
//   pnpm exec tsx scripts/scale-doc.ts            writes the tables
//   pnpm exec tsx scripts/scale-doc.ts --check    fails if the document differs from the measurements
import { readFileSync, writeFileSync } from "node:fs";
import { settlementBytes } from "../packages/stellar/src/plan";

const root = new URL("../", import.meta.url); const json = (p: string) => JSON.parse(readFileSync(new URL(`benchmarks/${p}`, root), "utf8"));
const scale = json("scale.json"), chain = json("settlement-size.json"), flow = json("usdc-flow/result.json"), source = json("usdc-flow/source.json"); const n = (x: number) => x.toLocaleString("en-US"); const usd = (x: string) => n(Math.round(Number(x)));
const table = (head: string[], rows: (string | number)[][]) => [head, head.map((_, i) => (i ? "---:" : "---")), ...rows].map((r) => `| ${r.join(" | ")} |`).join("\n");
const day = (v: any) => [...Object.entries<any>(v.by_day), ["**All seven days as one batch**", v.whole_period]].map(([d, r]: any) => [d, n(r.payments), r.institutions, usd(r.paid_separately_usdc), `${usd(r.netting_pairs_only_usdc)} (${r.pairs_only_saves_percent.toFixed(1)}%)`, `${usd(r.clearing_usdc)} (${r.clearing_saves_percent.toFixed(1)}%)`]);
const flowHead = ["Day (UTC)", "Payments", "Institutions", "Paid separately, USDC", "Netting each pair (saved)", "Clearing (saved)"];
// If each company signed a 32-byte hash (40 bytes in the transaction) in place of the plan. Per-item sizes are the measured ones.
const hashed = (c: number, d: number) => settlementBytes(c, d) - c * (132 * (c + d) + 508) + c * 40; const L = chain.testnet_limits;
const parts: Record<string, string> = {
  optimizer: table(["Companies", "Debts", "Time to solve (middle of 3)", "Slowest", "Time to check", "Peak memory"], scale.summary.map((r: any) => [n(r.companies), n(r.debts), `${r.solve_seconds_median} s`, `${r.solve_seconds_max} s`, `${r.check_seconds_median} s`, r.peak_memory_mb_max ? `${r.peak_memory_mb_max} MB` : "too short to measure"])),
  machine: `Machine: ${scale.machine.cpu}, ${scale.machine.memory_gb} GB of memory, ${scale.machine.os}. The solver uses one core. Measured on ${scale.ran_at.slice(0, 10)}.`,
  chain: table(["Companies", "Debts", `Transaction size, bytes (limit ${n(L.transaction_bytes)})`, "Of the limit", `Instructions, millions (limit ${L.instructions / 1e6})`, `Entries written (limit ${L.write_entries})`, "Fits Testnet"], chain.runs.map((r: any) => [r.companies, r.debts, n(r.transaction_bytes), `${r.percent_of_transaction_bytes.toFixed(1)}%`, (r.instructions / 1e6).toFixed(1), r.write_entries, r.fits_testnet ? "yes" : "**no**"])),
  flow: table(flowHead, day(flow.everything)), flow_without_issuer: table(flowHead, day(flow.without_the_usdc_issuer)),
  flow_source: `${n(source.payments)} payments, ${source.first_day} and the ${source.days - 1} days after it, from ${source.accounts} public accounts of ${source.organisations} institutions. ${source.note}`,
  hash: table(["Companies", "Debts", "Signing the full plan, bytes", "Signing a hash, bytes", `Entries written (limit ${L.write_entries})`], [[16, 32], [24, 48], [32, 64], [40, 80], [49, 98], [50, 100]].map(([c, d]) => [c!, d!, n(settlementBytes(c!, d!)), n(hashed(c!, d!)), 2 * c! + d! + 1])),
};
const file = new URL("docs/SCALE.md", root); const before = readFileSync(file, "utf8"); const used = new Set<string>();
const after = before.replace(/<!-- (\w+) -->\n[\s\S]*?<!-- end -->/g, (_, k: string) => { if (!parts[k]) throw new Error(`no measurement called ${k}`); used.add(k); return `<!-- ${k} -->\n${parts[k]}\n<!-- end -->`; });
if (used.size !== Object.keys(parts).length) throw new Error("docs/SCALE.md lost one of its tables");
if (!process.argv.includes("--check")) writeFileSync(file, after); else if (after !== before) { console.error("FAIL: docs/SCALE.md differs from the measurements. Run: pnpm exec tsx scripts/scale-doc.ts"); process.exit(1); }
console.log("OK: docs/SCALE.md matches the measurements");
