// How big one Standard settlement is as companies are added, measured with the real contract on a local Stellar network.
// Every debt is cleared and every company signs. The deployed contract accepts at most 16 companies and 32 debts.
//   pnpm bench:chain                writes benchmarks/settlement-size.json (about 6 minutes)
//   pnpm bench:chain 16x31 3x6      chosen sizes (companies x debts), writes nothing
// Needs two local networks. The first has raised limits, so that we can see the size of a settlement that Testnet would refuse.
//   docker run -d -p 8000:8000 stellar/quickstart:latest --local --enable rpc,lab --limits unlimited
// The second has Testnet's own limits. Whether a size "fits" is decided there, by Stellar itself, not by a list of limits that we might have forgotten one of.
//   docker run -d -p 8010:8000 stellar/quickstart:latest --local --enable rpc,lab --limits testnet
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { xdr } from "@stellar/stellar-sdk";
import { Chain, LOCALNET } from "../packages/stellar/src/index";
import { ROOT, deployScenario, type Def } from "./lib/deploy";
import { planFor, settle } from "./lib/scenario";

const only = process.argv.slice(2).map((x) => x.split("x").map(Number) as [number, number]); if (only.some(([n, m]) => !(n >= 3 && n <= 64 && m >= n && m <= n * 2))) throw new Error("Sizes look like 16x31: companies, then debts, with one or two debts per company.");
const SIZES: [number, number][] = only.length ? only : [[3, 6], [8, 16], [12, 24], [13, 26], [14, 28], [15, 29], [15, 30], [16, 16], [16, 27], [16, 28], [16, 31], [16, 32], [20, 40]];
const settingsOf = (args: string[]) => JSON.parse(execFileSync("stellar", ["network", "settings", ...args, "--output", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })).updated_entry as any[];
/** Every limit on one transaction, whatever it is called. */
const txLimits = (all: any[]) => Object.fromEntries(all.flatMap((e) => Object.values(e)).flatMap((v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.entries(v) : [])).filter(([k]) => k.startsWith("tx_max")).map(([k, v]) => [k, Number(v)]).sort()) as Record<string, number>;
const TESTLIMITS = { ...LOCALNET, rpcUrl: LOCALNET.rpcUrl.replace("8000", "8010"), friendbot: LOCALNET.friendbot!.replace("8000", "8010") };
const all = txLimits(settingsOf(["--network", "testnet"])); const copy = txLimits(settingsOf(["--rpc-url", TESTLIMITS.rpcUrl, "--network-passphrase", TESTLIMITS.passphrase]));
if (JSON.stringify(all) !== JSON.stringify(copy)) throw new Error(`the second local network does not have Testnet's limits: ${JSON.stringify({ testnet: all, local: copy })}`);
const limits = { transaction_bytes: all.tx_max_size_bytes, event_bytes: all.tx_max_contract_events_size_bytes, instructions: all.tx_max_instructions, write_bytes: all.tx_max_write_bytes, write_entries: all.tx_max_write_ledger_entries, footprint_entries: all.tx_max_footprint_entries } as Record<string, number>;
/** What Stellar counts against the event limit: every contract event, and the value the call returns. */
const eventBytes = async (hash: string) => { const r: any = (await (await fetch(LOCALNET.rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getTransaction", params: { hash } }) })).json()).result; const size = (x: string) => Buffer.from(x, "base64").length; const meta: any = xdr.TransactionMeta.fromXDR(r.resultMetaXdr, "base64"); const value = meta.value.sorobanMeta?.returnValue; return r.events.contractEventsXdr.flat().reduce((t: number, e: string) => t + size(e), 0) + (value ? value.toXDR().length : 0); };
const runs: any[] = [];
async function main() {
await Promise.all(SIZES.map(async ([n, m]) => {
  const defs: Def[] = Array.from({ length: m }, (_, i) => ({ debtor: i % n, creditor: (i + (i < n ? 1 : 2)) % n, amt: 100 + i, ref: `debt-${i}` }));
  const make = async (net: typeof LOCALNET) => { const chain = new Chain(net); const d = await deployScenario(chain, { partyCount: n, startBalance: 1000, maxDebit: 1000, defs, limits: { clearings: m, participants: n } }); const { built } = await planFor(chain, d, d.ids); return { built, go: () => settle(chain, d, built.plan, d.parties) }; };
  const [free, real] = await Promise.all([make(LOCALNET), make(TESTLIMITS)]); const built = free.built; const s = await free.go(); const r = s.resources;
  if (real.built.transfers.length !== built.transfers.length) throw new Error("the two networks did not get the same plan");
  const refused: string | null = await real.go().then(() => null, (e) => String(e?.message ?? e).replace(/\s+/g, " ").slice(0, 300));
  if (built.plan.participants.length !== n || built.plan.clearings.length !== m || r.authEntries !== n) throw new Error(`the ${n}-company plan is not the full one`);
  const used: Record<string, number> = { transaction_bytes: r.envelopeBytes, event_bytes: await eventBytes(s.tx.hash), instructions: r.instructions, write_bytes: r.writeBytes, write_entries: r.readWriteEntries, footprint_entries: r.readOnlyEntries + r.readWriteEntries };
  const over = Object.keys(limits).filter((k) => used[k]! > limits[k]!);
  if ((refused === null) !== !over.length) throw new Error(`${n}x${m}: our limits say ${over.join() || "it fits"}, but Stellar says ${refused ?? "it fits"}`);
  runs.push({ companies: n, debts: m, ...used, signatures: r.authEntries, payments: built.transfers.length, percent_of_transaction_bytes: +((100 * r.envelopeBytes) / limits.transaction_bytes!).toFixed(1), fits_testnet: !refused, over, refused, local_tx: s.tx.hash }); console.log(JSON.stringify(runs.at(-1)));
}));
runs.sort((a, b) => a.companies - b.companies || a.debts - b.debts);
if (!only.length) {
  writeFileSync(`${ROOT}benchmarks/settlement-size.json`, `${JSON.stringify({ what: "One Standard settlement, settled for real on a local Stellar network with raised limits. fits_testnet says whether the same settlement also succeeded on a local network with all of Testnet's limits. Every debt is cleared in full and every company signs. The size also depends a little on who pays whom; here nearly every company pays something.", measured_at: new Date().toISOString(), contract_wasm_sha256: createHash("sha256").update(readFileSync(`${ROOT}target/wasm32v1-none/release/clearing.wasm`)).digest("hex"), testnet_limits: limits, runs }, null, 2)}\n`);
  console.log("Written to benchmarks/settlement-size.json");
}
}
main().catch((e) => { console.error(e); process.exit(1); });
