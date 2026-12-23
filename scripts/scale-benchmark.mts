// How far the optimizer goes on one machine: 50, 500, 2,000 and 5,000 companies, four debts per company.
// Every result is checked by the separate TypeScript checker, which must also refuse a changed copy of it.
//   pnpm bench:scale              all sizes, writes benchmarks/scale.json
//   pnpm bench:scale 50 500       chosen sizes, writes nothing
import { execSync, spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { cpus, totalmem, release } from "node:os";
import { Rng, SAMPLE_NETWORK } from "@clearing/fixtures";
import { verifyResult } from "@clearing-stellar/verifier";
import type { Snapshot } from "@clearing-stellar/schema";

const ROOT = new URL("../", import.meta.url).pathname; const BIN = `${ROOT}target/release/clearing-solve`;
const ALL = [50, 500, 2000, 5000]; const only = process.argv.slice(2).map(Number).filter((n) => ALL.includes(n)); const SIZES = only.length ? only : ALL;
const SEEDS = 3; const DEBTS_PER_COMPANY = 4;

/** Random debts of 100 to 1,000,000, priorities 1 to 12. One company in three can pay only half of what it owes net; one in ten insists on receiving something.
 *  Every debt may be paid in part. With more than eight all-or-nothing debts the optimizer does not prove its answer, so such networks are not measured here. */
function network(seed: number, n: number, everyPayerLimited = false): Snapshot {
  const r = new Rng(seed); const names = Array.from({ length: n }, (_, i) => `P${String(i).padStart(5, "0")}`); const pays = new Array<bigint>(n).fill(0n), gets = new Array<bigint>(n).fill(0n);
  const edges = Array.from({ length: n * DEBTS_PER_COMPANY }, (_, i) => {
    const d = r.range(0, n - 1); let c = r.range(0, n - 1); if (c === d) c = (c + 1) % n; const amount = BigInt(r.range(100, 1_000_000)); pays[d]! += amount; gets[c]! += amount;
    return { id: `e${String(i).padStart(6, "0")}`, debtor: names[d]!, creditor: names[c]!, amount: String(amount), version: 1, weight: r.range(1, 12), partial_allowed: true };
  });
  const parties = names.map((address, i) => {
    const net = pays[i]! - gets[i]!; const cap = net > 0n ? (everyPayerLimited || r.chance(33) ? net / 2n : net) : 0n; const floor = net < 0n && r.chance(10) ? -net / 10n : 0n;
    return { address, balance: String(cap), reserve: "0", max_debit: String(cap), min_receipt: String(floor), policy_version: 1 };
  });
  return { network: SAMPLE_NETWORK, contract_id: "SAMPLE", token_id: "SAMPLE", ledger: 1, objective_version: 1, parties, edges } as Snapshot;
}
/** Runs the solver as its own process. Peak memory is the kernel's own high-water mark (VmHWM), read every 5 ms. A run too short for five readings reports no memory. */
function solve(input: string): Promise<{ out: string; ms: number; mb: number | null }> {
  return new Promise((ok, fail) => {
    const t = performance.now(); const p = spawn(BIN); let out = "", err = "", kb = 0, looks = 0;
    const look = () => { try { kb = Math.max(kb, Number(/VmHWM:\s+(\d+)/.exec(readFileSync(`/proc/${p.pid}/status`, "utf8"))?.[1] ?? 0)); looks++; } catch { /* it has ended, or this is not Linux */ } }; const timer = setInterval(look, 5); look();
    p.stdout.on("data", (x) => { look(); out += x; }); p.stderr.on("data", (x) => (err += x)); p.on("error", fail);
    p.on("close", (code) => { clearInterval(timer); if (code !== 0) fail(new Error(err.slice(0, 300) || `solver exit ${code}`)); else ok({ out, ms: performance.now() - t, mb: looks >= 5 ? kb / 1024 : null }); });
    p.stdin.end(input);
  });
}
if (!existsSync(BIN)) execSync("cargo build --release --locked -p clearing-optimizer", { cwd: ROOT, stdio: "inherit" });
const rows: any[] = [];
/** The same sizes, and once more the largest with every paying company limited to half, which is harder. */
const CASES = [...SIZES.map((n) => ({ n, limited: false })), ...(only.length ? [] : [{ n: Math.max(...SIZES), limited: true }])];
for (const { n, limited } of CASES) for (let k = 0; k < SEEDS; k++) {
  const seed = n * 1000 + k; const snap = network(seed, n, limited); const { out, ms, mb } = await solve(JSON.stringify(snap)); const result = JSON.parse(out);
  const t = performance.now(); const verdict = verifyResult(snap, result); const checkMs = performance.now() - t;
  if (result.status !== "OPTIMAL" || !verdict.verified) { console.error(`FAIL ${n} companies, seed ${seed}: ${result.status}, ${JSON.stringify(verdict).slice(0, 300)}`); process.exit(1); }
  const changed = structuredClone(result); const at = changed.discharge.findIndex((x: any) => BigInt(x.amount) > 0n); changed.discharge[at].amount = String(BigInt(changed.discharge[at].amount) - 1n);
  if (verifyResult(snap, changed).verified) { console.error(`FAIL: the checker accepted a changed result (${n}, seed ${seed})`); process.exit(1); }
  const owed = snap.edges.reduce((s, e) => s + BigInt(e.amount), 0n);
  const row = { companies: n, every_payer_limited: limited, debts: snap.edges.length, seed, solve_seconds: +(ms / 1000).toFixed(3), peak_memory_mb: mb && +mb.toFixed(1), check_seconds: +(checkMs / 1000).toFixed(3), cleared_percent: +(Number((BigInt(result.D) * 100000n) / owed) / 1000).toFixed(1), result_mb: +(out.length / 1e6).toFixed(2), independently_verified: true };
  rows.push(row); console.log(JSON.stringify(row));
}
const middle = ({ n, limited }: { n: number; limited: boolean }, f: (r: any) => number) => rows.filter((r) => r.companies === n && r.every_payer_limited === limited).map(f).sort((a, b) => a - b)[SEEDS >> 1]!;
const summary = CASES.map((c) => ({ companies: c.n, every_payer_limited: c.limited, debts: c.n * DEBTS_PER_COMPANY, networks: SEEDS, solve_seconds_median: middle(c, (r) => r.solve_seconds), solve_seconds_max: Math.max(...rows.filter((r) => r.companies === c.n && r.every_payer_limited === c.limited).map((r) => r.solve_seconds)), check_seconds_median: middle(c, (r) => r.check_seconds), peak_memory_mb_max: Math.max(...rows.filter((r) => r.companies === c.n && r.every_payer_limited === c.limited).map((r) => r.peak_memory_mb ?? 0)) || null }));
console.table(summary);
if (!only.length) {
  const machine = { cpu: cpus()[0]!.model, cores_available: cpus().length, cores_used_by_solver: 1, memory_gb: Math.round(totalmem() / 2 ** 30), os: `${process.platform} ${release()}`, node: process.version, rustc: execSync("rustc --version", { cwd: ROOT }).toString().trim() };
  writeFileSync(`${ROOT}benchmarks/scale.json`, JSON.stringify({ what: "Synthetic networks solved by the native optimizer and checked by the separate TypeScript checker. Time includes starting the process and reading and writing JSON. These are not real companies.", ran_at: new Date().toISOString(), commit: execSync("git rev-parse HEAD", { cwd: ROOT }).toString().trim(), machine, summary, runs: rows }, null, 2) + "\n");
  console.log("ALL VERIFIED. Written to benchmarks/scale.json");
}
