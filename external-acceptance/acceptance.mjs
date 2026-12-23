// Independent developer acceptance test. Run after `npm install` in this directory.
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { loadBundledSolver, verifyResult, ClearingClient } from "@clearing-stellar/sdk";
const API = process.env.CLEARING_API ?? "https://the-clearing-protocol.vercel.app";
const step = (n, m) => console.log(`\n[${n}] ${m}`);
let failed = 0; const check = (c, m) => { console.log(c ? "  ok  " : "  FAIL", m); if (!c) failed++; };

step(1, "load snapshot"); const snapshot = JSON.parse(readFileSync("flagship-snapshot.json", "utf8"));
step(2, "run the optimizer (bundled WASM)"); const result = loadBundledSolver()(snapshot);
check(result.status === "OPTIMAL" && result.D === "2100000000" && result.cash_moved === "200000000", `status=${result.status} discharged=${result.D} cash=${result.cash_moved} (7-decimal units: 210 / 20)`);
step(3, "independently verify the certificate"); check(verifyResult(snapshot, result).verified === true, "certificate verifies");
const bad = structuredClone(result); bad.D = "2200000000"; check(verifyResult(snapshot, bad).verified === false, "tampered result is rejected");
step(4, "alternative constraints: Clearing Frontier on the flagship snapshot");
const party = snapshot.parties[0].address;
const fr = await fetch(`${API}/v1/frontier`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ snapshot, party, caps: ["0", "200000000", "400000000"] }) });
check(fr.ok, `POST /v1/frontier -> ${fr.status} (party ${String(party).slice(0, 8)}…)`);
const client = new ClearingClient({ baseUrl: API });
step(5, "read an existing Testnet settlement receipt (first batch_settled event of the configured contract)");
let after = "", settled = null;
for (let i = 0; i < 10 && !settled; i++) { const page = (await (await fetch(`${API}/v1/events?limit=200&after=${after}`)).json()).events; if (!page.length) break; settled = page.find((e) => e.topic === "batch_settled"); after = page.at(-1).id; }
check(!!settled, "found a batch_settled event");
const receipt = settled ? await client.receipt(settled.payload.batch_id).catch((e) => ({ error: String(e) })) : { error: "none" };
check(!receipt.error, `GET /v1/receipts/${String(settled?.payload.batch_id).slice(0, 12)}…`);
step(6, "inspect the transaction evidence"); const bundle = JSON.parse(readFileSync("bundle-flagship-clrusd.json", "utf8"));
const tx = await client.transaction(settled?.tx_hash ?? bundle.tx_hash).catch((e) => ({ error: String(e) })); check(!tx.error, `GET /v1/transactions/${String(settled?.tx_hash).slice(0, 12)}…`);
step(7, "CLI: verify the flagship proof bundle (its own evidence deployment) against Stellar Testnet RPC");
try { const out = execFileSync("npx", ["clearing", "verify-bundle", "bundle-flagship-clrusd.json", "--online"], { encoding: "utf8", shell: process.platform === "win32" }); check(/EXECUTION_VERIFIED/.test(out), "EXECUTION_VERIFIED"); }
catch (e) { check(false, `CLI exit ${e.status}: ${String(e.stdout).slice(0, 200)}`); }
console.log(failed ? `\n${failed} check(s) FAILED` : "\nALL CHECKS PASSED"); process.exit(failed ? 1 : 0);
