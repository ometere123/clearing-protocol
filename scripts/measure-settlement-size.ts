// How big one Standard settlement is as companies are added, measured with the real contract on a local Stellar network.
// Every debt is cleared and every company signs. The deployed contract accepts at most 16 companies and 32 debts.
//   pnpm bench:chain                writes benchmarks/settlement-size.json (about 6 minutes)
//   pnpm bench:chain 16x31 3x6      chosen sizes (companies x debts), writes nothing
// Needs a local network with raised limits: docker run -d -p 8000:8000 stellar/quickstart:latest --local --enable rpc,lab --limits unlimited
// Raised limits let us see the size of a settlement that Testnet would refuse. The Testnet limits are read from Testnet at run time.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { Chain, LOCALNET } from "../packages/stellar/src/index";
import { ROOT, deployScenario, type Def } from "./lib/deploy";
import { planFor, settle } from "./lib/scenario";

const only = process.argv.slice(2).map((x) => x.split("x").map(Number) as [number, number]); if (only.some(([n, m]) => !(n >= 3 && n <= 64 && m >= n && m <= n * 2))) throw new Error("Sizes look like 16x31: companies, then debts, with one or two debts per company.");
const SIZES: [number, number][] = only.length ? only : [[3, 6], [8, 16], [12, 24], [16, 16], [16, 24], [16, 28], [16, 30], [16, 31], [16, 32], [20, 40]];
const settings = JSON.parse(execFileSync("stellar", ["network", "settings", "--network", "testnet", "--output", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })).updated_entry as any[];
const part = (k: string) => settings.find((x) => x[k])[k];
const limits = { transaction_bytes: part("contract_bandwidth_v0").tx_max_size_bytes, instructions: Number(part("contract_compute_v0").tx_max_instructions), write_bytes: part("contract_ledger_cost_v0").tx_max_write_bytes, write_entries: part("contract_ledger_cost_v0").tx_max_write_ledger_entries, footprint_entries: part("contract_ledger_cost_ext_v0").tx_max_footprint_entries } as Record<string, number>;
const chain = new Chain(LOCALNET); const runs: any[] = [];
async function main() {
await Promise.all(SIZES.map(async ([n, m]) => {
  const defs: Def[] = Array.from({ length: m }, (_, i) => ({ debtor: i % n, creditor: (i + (i < n ? 1 : 2)) % n, amt: 100 + i, ref: `debt-${i}` }));
  const d = await deployScenario(chain, { partyCount: n, startBalance: 1000, maxDebit: 1000, defs, limits: { clearings: m, participants: n } });
  const { built } = await planFor(chain, d, d.ids); const s = await settle(chain, d, built.plan, d.parties); const r = s.resources;
  if (built.plan.participants.length !== n || built.plan.clearings.length !== m || r.authEntries !== n) throw new Error(`the ${n}-company plan is not the full one`);
  const used: Record<string, number> = { transaction_bytes: r.envelopeBytes, instructions: r.instructions, write_bytes: r.writeBytes, write_entries: r.readWriteEntries, footprint_entries: r.readOnlyEntries + r.readWriteEntries };
  const over = Object.keys(limits).filter((k) => used[k]! > limits[k]!);
  runs.push({ companies: n, debts: m, ...used, signatures: r.authEntries, payments: built.transfers.length, percent_of_transaction_bytes: +((100 * r.envelopeBytes) / limits.transaction_bytes!).toFixed(1), fits_testnet: !over.length, over, local_tx: s.tx.hash }); console.log(JSON.stringify(runs.at(-1)));
}));
runs.sort((a, b) => a.companies - b.companies || a.debts - b.debts);
if (!only.length) {
  writeFileSync(`${ROOT}benchmarks/settlement-size.json`, `${JSON.stringify({ what: "One Standard settlement, settled for real on a local Stellar network with raised limits. Every debt is cleared in full and every company signs. The size also depends a little on who pays whom; here nearly every company pays something.", measured_at: new Date().toISOString(), contract_wasm_sha256: createHash("sha256").update(readFileSync(`${ROOT}target/wasm32v1-none/release/clearing.wasm`)).digest("hex"), testnet_limits: limits, runs }, null, 2)}\n`);
  console.log("Written to benchmarks/settlement-size.json");
}
}
main().catch((e) => { console.error(e); process.exit(1); });
