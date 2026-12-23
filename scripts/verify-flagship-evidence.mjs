// Keep the public proof page, genuine-wallet acceptance record and complete
// proof bundle tied to one exact Testnet batch. No network calls or writes by
// default; --write-web-summary regenerates the page summary from the bundle.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => JSON.parse(readFileSync(resolve(root, p), "utf8"));
const bundlePath = "evidence/testnet/prod-final-flagship-bundle.json";
const acceptancePath = "evidence/testnet/prod-final-acceptance.json";
const publicPath = "apps/web/public/evidence/testnet-latest.json";
const b = read(bundlePath);
const a = read(acceptancePath);
const previous = read(publicPath);

const fail = (name) => { throw new Error(`Primary flagship evidence mismatch: ${name}`); };
const same = (name, ...values) => { if (values.some((value) => value !== values[0])) fail(name); };
const f = a.flagship;
const r = b.receipt;
const p = b.plan;
const s = b.snapshot;
const result = b.result;
const tx = b.tx_evidence;

same("transaction hash", b.tx_hash, tx.tx_hash, f.settlement_tx);
same("transaction status", tx.status, "SUCCESS");
same("batch id", p.batch_id, r.batch_id, f.batch_id);
same("ledger", tx.ledger, r.ledger, f.ledger);
same("snapshot hash", p.snapshot_hash, result.snapshot_hash, r.snapshot_hash);
same("certificate hash", p.cert_hash, result.certificate_hash, r.cert_hash);
same("transfer hash", p.expected_transfers_hash, result.transfers_hash, r.transfers_hash);
same("contract", b.contract_id, s.contract_id);
same("token", b.token, s.token_id);
same("chain-reported result", result.status, "OPTIMAL");
same("genuine wallet approval count", f.auth_entry_signatures, p.participants.length);
if (!tx.envelope_xdr || !tx.result_xdr || !tx.result_meta_xdr || !tx.contract_events_xdr) fail("transaction evidence is incomplete");

const summary = {
  network: b.network,
  passphrase: s.network,
  captured_at: a.date_utc,
  source_file: bundlePath,
  authorization_evidence_file: acceptancePath,
  proof_bundle_url: "https://raw.githubusercontent.com/ometere123/clearing-protocol/main/evidence/testnet/prod-final-flagship-bundle.json",
  contract_id: b.contract_id,
  settlement_token_contract: b.token,
  settlement_asset_note: "Circle-issued Testnet USDC: a test asset with no monetary value.",
  asset_label: "USDC (Circle Testnet)",
  wasm_sha256: b.contract_wasm_sha256,
  deploy_tx: previous.deploy_tx,
  deploy_ledger: previous.deploy_ledger,
  batch_id: p.batch_id,
  settle_tx: b.tx_hash,
  settle_ledger: r.ledger,
  chain_status: tx.status,
  gross_discharge_base_units: r.gross_discharge,
  cash_moved_base_units: r.cash_moved,
  decimals: 7,
  snapshot_hash: p.snapshot_hash,
  certificate_hash: p.cert_hash,
  signer_count: f.auth_entry_signatures,
  parties: s.parties.map((party) => party.address),
};

if (process.argv.includes("--write-web-summary")) {
  writeFileSync(resolve(root, publicPath), JSON.stringify(summary, null, 2) + "\n");
} else {
  const existing = read(publicPath);
  if (JSON.stringify(existing) !== JSON.stringify(summary)) fail("public proof-page summary differs from its source bundle");
}

console.log(JSON.stringify({
  status: "CONSISTENT",
  batch_id: p.batch_id,
  transaction: b.tx_hash,
  ledger: r.ledger,
  signers: f.auth_entry_signatures,
  proof_bundle: bundlePath,
  result: "OPTIMAL",
}, null, 2));
