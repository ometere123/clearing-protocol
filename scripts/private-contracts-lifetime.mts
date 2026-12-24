// How long Stellar Testnet keeps the five private contracts before it archives them.
//   pnpm exec tsx scripts/private-contracts-lifetime.mts            read only; exits 1 below 14 days
//   pnpm exec tsx scripts/private-contracts-lifetime.mts --extend   a throwaway account prepays storage to 60 days. Code and state stay the same.
import { readFileSync } from "node:fs";
import { Contract, Keypair, Operation, SorobanDataBuilder, TransactionBuilder, rpc, xdr } from "@stellar/stellar-sdk";

const DAY = 17_280, WANT = 60 * DAY; const net = "Test SDF Network ; September 2015"; const server = new rpc.Server("https://soroban-testnet.stellar.org");
const d = JSON.parse(readFileSync(new URL("../deployments/private-round-testnet.json", import.meta.url), "utf8"));
const keys = ["verifier", "inventory", "gate", "test_token", "statement"].flatMap((name) => [
  { what: `${name} instance`, key: new Contract(d[name].contract_id).getFootprint() },
  { what: `${name} code`, key: xdr.LedgerKey.contractCode(new xdr.LedgerKeyContractCode({ hash: Buffer.from(d[name].wasm_sha256, "hex") })) },
]);
async function report() {
  const now = (await server.getHealth()).latestLedger;
  const rows = await Promise.all(keys.map(async ({ what, key }) => { const e = (await server.getLedgerEntries(key)).entries[0]; const left = e?.liveUntilLedgerSeq ? e.liveUntilLedgerSeq - now : 0; return { what, key, left, live_until_ledger: e?.liveUntilLedgerSeq ?? null, days: Number((left / DAY).toFixed(1)) }; }));
  console.table(rows.map(({ key, left, ...r }) => r)); return rows;
}
let rows = await report();
if (process.argv.includes("--extend")) {
  const due = rows.filter((r) => r.left < WANT - DAY).map((r) => r.key); if (!due.length) { console.log("nothing to extend"); process.exit(0); }
  const k = Keypair.random(); const r = await fetch(`https://friendbot.stellar.org/?addr=${k.publicKey()}`); if (!r.ok) throw new Error(`the faucet answered ${r.status}`);
  const tx = new TransactionBuilder(await server.getAccount(k.publicKey()), { fee: "1000000", networkPassphrase: net }).setTimeout(120).setSorobanData(new SorobanDataBuilder().setReadOnly(due).build()).addOperation(Operation.extendFootprintTtl({ extendTo: WANT })).build();
  const ready = await server.prepareTransaction(tx); ready.sign(k); const sent = await server.sendTransaction(ready); const done = await server.pollTransaction(sent.hash, { attempts: 40 });
  console.log(`${done.status} https://stellar.expert/explorer/testnet/tx/${sent.hash}`); if (done.status !== "SUCCESS") process.exit(1); rows = await report();
}
if (rows.some((r) => r.days < 14)) { console.error("FAIL: less than 14 days left. Run this again with --extend."); process.exit(1); }
